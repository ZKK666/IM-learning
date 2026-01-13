// 🔥 面试高频: 消息队列与持久化

import type { Message, MessageAck } from '@/types/message';
import { MessageStatus } from '@/types/message';
import { MESSAGE_QUEUE_CONFIG, STORAGE_KEYS } from '@/constants/config';
import { SOCKET_EVENTS } from '@/constants/events';
import { useMessageStore } from '@/stores/messageStore';
import type { Socket } from 'socket.io-client';
import { sleep } from '@/utils/time';

/**
 * 消息队列管理器
 *
 * 职责:
 * 1. 消息发送队列管理
 * 2. ACK确认与超时重试
 * 3. 队列持久化（防止页面刷新丢失）
 * 4. 重连后状态恢复
 *
 * 面试考点:
 * - 如何保证消息不丢失？（队列持久化 + ACK + 重试）
 * - 消息发送失败如何处理？（重试3次 + 标记失败）
 * - 重连后如何避免重复发送？（查询消息状态）
 */
class MessageQueue {
  private readonly QUEUE_STORAGE_KEY = STORAGE_KEYS.SEND_QUEUE;
  private readonly PENDING_STORAGE_KEY = STORAGE_KEYS.PENDING_QUEUE;

  private sendQueue: Message[] = [];
  private pendingQueue: Map<string, Message> = new Map();
  private failedQueue: Message[] = [];
  private ackTimeouts: Map<string, ReturnType<typeof setTimeout>> = new Map();

  private socket: Socket | null = null;
  private isProcessing = false;

  constructor() {
    // 🔥 启动时恢复队列
    this.restoreQueues();

    // 🔥 定期持久化队列（每5秒）
    setInterval(() => this.persistQueues(), 5000);

    // 🔥 页面关闭时立即持久化
    window.addEventListener('beforeunload', () => this.persistQueues());
  }

  /**
   * 设置Socket实例
   */
  setSocket(socket: Socket): void {
    this.socket = socket;

    // 监听ACK响应
    this.socket.on(SOCKET_EVENTS.MESSAGE_ACK, (ack: MessageAck) => {
      this.handleAck(ack);
    });
  }

  /**
   * 🔥 面试重点: 添加消息到发送队列
   */
  enqueue(message: Message): void {
    this.sendQueue.push(message);
    this.persistQueues(); // 立即持久化
    this.process();
  }

  /**
   * 🔥 面试重点: 处理发送队列
   */
  async process(): Promise<void> {
    if (!this.socket || !this.socket.connected) {
      console.log('⏸️ Socket未连接，等待连接');
      return;
    }

    if (this.isProcessing) {
      return;
    }

    this.isProcessing = true;

    while (this.sendQueue.length > 0) {
      const message = this.sendQueue.shift()!;

      try {
        await this.sendMessage(message);

        // 加入待确认队列
        this.pendingQueue.set(message.id, message);
        this.persistQueues();

        // 🔥 设置ACK超时（10秒）
        this.setAckTimeout(message.id);
      } catch (error) {
        console.error('❌ 发送消息失败:', error);
        this.handleSendFailed(message, error);
      }
    }

    this.isProcessing = false;
  }

  /**
   * 发送消息到服务器
   */
  private async sendMessage(message: Message): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error('Socket未初始化'));
        return;
      }

      this.socket.emit(
        SOCKET_EVENTS.SEND_MESSAGE,
        message,
        (response: { success: boolean; error?: string }) => {
          if (response.success) {
            resolve();
          } else {
            reject(new Error(response.error || '发送失败'));
          }
        }
      );
    });
  }

  /**
   * 🔥 面试重点: 处理ACK确认
   */
  private handleAck(ack: MessageAck): void {
    const message = this.pendingQueue.get(ack.messageId);

    if (!message) {
      console.warn(`⚠️ 收到未知消息的ACK: ${ack.messageId}`);
      return;
    }

    console.log(`✅ 消息ACK确认: ${ack.messageId} -> ${ack.serverId}`);

    // 更新消息信息
    message.serverId = ack.serverId;
    message.timestamp = ack.timestamp;
    message.sequence = ack.sequence;
    message.status = MessageStatus.SENT;

    // 从待确认队列移除
    this.pendingQueue.delete(ack.messageId);
    this.clearAckTimeout(ack.messageId);
    this.persistQueues();

    // 更新Store
    useMessageStore.getState().updateMessage(ack.messageId, {
      serverId: ack.serverId,
      timestamp: ack.timestamp,
      sequence: ack.sequence,
      status: MessageStatus.SENT,
    });
  }

  /**
   * 🔥 面试考点: ACK超时处理
   */
  private setAckTimeout(messageId: string): void {
    const timer = setTimeout(() => {
      console.warn(`⏰ 消息ACK超时: ${messageId}`);

      const message = this.pendingQueue.get(messageId);
      if (message) {
        this.pendingQueue.delete(messageId);
        this.handleSendFailed(message, new Error('ACK timeout'));
      }
    }, MESSAGE_QUEUE_CONFIG.ACK_TIMEOUT);

    this.ackTimeouts.set(messageId, timer);
  }

  private clearAckTimeout(messageId: string): void {
    const timer = this.ackTimeouts.get(messageId);
    if (timer) {
      clearTimeout(timer);
      this.ackTimeouts.delete(messageId);
    }
  }

  /**
   * 🔥 面试重点: 发送失败处理（重试策略）
   */
  private async handleSendFailed(message: Message, error: any): Promise<void> {
    message.retryCount++;

    if (message.retryCount < MESSAGE_QUEUE_CONFIG.MAX_RETRY) {
      // 🔥 指数退避重试
      const retryDelay =
        Math.pow(2, message.retryCount) * MESSAGE_QUEUE_CONFIG.RETRY_DELAY_BASE;

      console.log(
        `🔄 消息将在${retryDelay}ms后重试 (${message.retryCount}/${MESSAGE_QUEUE_CONFIG.MAX_RETRY})`
      );

      await sleep(retryDelay);

      // 重新加入队列头部（优先发送）
      this.sendQueue.unshift(message);
      this.persistQueues();
      this.process();
    } else {
      // 🔥 失败: 标记为失败状态
      console.error(`❌ 消息发送失败 (已重试${MESSAGE_QUEUE_CONFIG.MAX_RETRY}次): ${message.id}`);

      message.status = MessageStatus.FAILED;
      this.failedQueue.push(message);
      this.persistQueues();

      // 更新Store
      useMessageStore.getState().updateMessage(message.id, {
        status: MessageStatus.FAILED,
        retryCount: message.retryCount,
      });
    }
  }

  /**
   * 🔥 手动重试失败的消息
   */
  retry(messageId: string): void {
    const index = this.failedQueue.findIndex((m) => m.id === messageId);

    if (index !== -1) {
      const message = this.failedQueue.splice(index, 1)[0];
      message.retryCount = 0;
      message.status = MessageStatus.SENDING;

      console.log(`🔄 手动重试消息: ${messageId}`);

      this.enqueue(message);
    }
  }

  /**
   * 🔥 面试重点: 持久化队列到LocalStorage
   *
   * 为什么需要？
   * - 防止页面刷新导致消息丢失
   * - 保证消息最终一致性
   */
  private persistQueues(): void {
    try {
      // 保存sendQueue
      localStorage.setItem(
        this.QUEUE_STORAGE_KEY,
        JSON.stringify({
          sendQueue: this.sendQueue,
          failedQueue: this.failedQueue,
          timestamp: Date.now(),
        })
      );

      // 保存pendingQueue
      localStorage.setItem(
        this.PENDING_STORAGE_KEY,
        JSON.stringify({
          pendingQueue: Array.from(this.pendingQueue.values()),
          timestamp: Date.now(),
        })
      );
    } catch (error) {
      console.error('❌ 队列持久化失败:', error);
    }
  }

  /**
   * 🔥 面试重点: 启动时恢复队列
   */
  private restoreQueues(): void {
    try {
      // 恢复sendQueue
      const sendQueueData = localStorage.getItem(this.QUEUE_STORAGE_KEY);
      if (sendQueueData) {
        const { sendQueue, failedQueue, timestamp } = JSON.parse(sendQueueData);

        // 检查数据是否过期（超过1小时视为过期）
        if (Date.now() - timestamp < 3600000) {
          this.sendQueue = sendQueue || [];
          this.failedQueue = failedQueue || [];
          console.log(
            `✅ 恢复发送队列: ${this.sendQueue.length}条待发送, ${this.failedQueue.length}条失败`
          );
        } else {
          console.log('⚠️ 队列数据已过期，清空');
          localStorage.removeItem(this.QUEUE_STORAGE_KEY);
        }
      }

      // 恢复pendingQueue
      const pendingQueueData = localStorage.getItem(this.PENDING_STORAGE_KEY);
      if (pendingQueueData) {
        const { pendingQueue, timestamp } = JSON.parse(pendingQueueData);

        if (Date.now() - timestamp < 3600000) {
          // 待确认的消息重新加入sendQueue（重连后会查询状态）
          const messages: Message[] = pendingQueue || [];
          messages.forEach((msg: Message) => {
            msg.status = MessageStatus.SENDING;
            msg.isRetransmit = true;
            this.sendQueue.push(msg);
          });

          console.log(`✅ 恢复待确认队列: ${messages.length}条`);

          // 清空pendingQueue缓存
          localStorage.removeItem(this.PENDING_STORAGE_KEY);
        }
      }
    } catch (error) {
      console.error('❌ 队列恢复失败:', error);
      localStorage.removeItem(this.QUEUE_STORAGE_KEY);
      localStorage.removeItem(this.PENDING_STORAGE_KEY);
    }
  }

  /**
   * 获取队列状态
   */
  getStatus() {
    return {
      sendQueue: this.sendQueue.length,
      pendingQueue: this.pendingQueue.size,
      failedQueue: this.failedQueue.length,
    };
  }

  /**
   * 清空所有队列
   */
  clear(): void {
    this.sendQueue = [];
    this.pendingQueue.clear();
    this.failedQueue = [];
    this.ackTimeouts.forEach((timer) => clearTimeout(timer));
    this.ackTimeouts.clear();

    localStorage.removeItem(this.QUEUE_STORAGE_KEY);
    localStorage.removeItem(this.PENDING_STORAGE_KEY);
  }
}

// 单例模式
export const messageQueue = new MessageQueue();
