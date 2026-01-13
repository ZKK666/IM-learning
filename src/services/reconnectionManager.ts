// 🔥 面试高频: 指数退避重连策略

import type { ReconnectionConfig } from '@/types/connection';
import { RECONNECTION_CONFIG } from '@/constants/config';
import { ConnectionState } from '@/types/connection';
import { connectionStateMachine } from './connectionStateMachine';
import { useConnectionStore } from '@/stores/connectionStore';
import { sleep } from '@/utils/time';

/**
 * 重连管理器
 *
 * 职责:
 * 1. 指数退避重连算法
 * 2. 重连次数限制
 * 3. 重连后状态恢复
 *
 * 面试考点:
 * - 为什么需要指数退避？（避免服务器压力、防止雪崩）
 * - 重连策略设计？（延迟时间、最大次数、状态恢复）
 * - 如何避免消息重复发送？（查询消息状态）
 */
class ReconnectionManager {
  private attempts = 0;
  private config: ReconnectionConfig;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isReconnecting = false;

  // 回调函数
  private onReconnectAttempt: ((attempt: number) => void) | null = null;
  private onReconnectSuccess: (() => void) | null = null;
  private onReconnectFailed: (() => void) | null = null;
  private connectFunction: (() => Promise<void>) | null = null;

  constructor(config: ReconnectionConfig = RECONNECTION_CONFIG) {
    this.config = config;
  }

  /**
   * 🔥 面试重点: 指数退避算法
   *
   * 公式: delay = min(2^n * initialDelay, maxDelay)
   *
   * 为什么？
   * - 初期快速重试（用户体验）
   * - 后期降低频率（服务器压力）
   * - 设置上限（避免无限等待）
   */
  async start(
    connectFn: () => Promise<void>,
    callbacks?: {
      onAttempt?: (attempt: number) => void;
      onSuccess?: () => void;
      onFailed?: () => void;
    }
  ): Promise<void> {
    if (this.isReconnecting) {
      console.log('⏸️ 重连已在进行中');
      return;
    }

    this.connectFunction = connectFn;
    this.onReconnectAttempt = callbacks?.onAttempt || null;
    this.onReconnectSuccess = callbacks?.onSuccess || null;
    this.onReconnectFailed = callbacks?.onFailed || null;

    this.isReconnecting = true;
    await this.reconnect();
  }

  /**
   * 执行重连
   */
  private async reconnect(): Promise<void> {
    if (this.attempts >= this.config.maxAttempts) {
      console.error('❌ 达到最大重连次数，停止重连');
      this.handleReconnectFailed();
      return;
    }

    // 更新状态为重连中
    if (!connectionStateMachine.transition(ConnectionState.RECONNECTING)) {
      console.error('❌ 状态转换失败，停止重连');
      this.handleReconnectFailed();
      return;
    }

    this.attempts++;

    // 🔥 指数退避延迟计算
    const delay = Math.min(
      Math.pow(this.config.backoffMultiplier, this.attempts - 1) *
        this.config.initialDelay,
      this.config.maxDelay
    );

    console.log(
      `🔄 第${this.attempts}次重连，延迟${delay}ms (${(delay / 1000).toFixed(1)}s)`
    );

    // 更新Store
    useConnectionStore.getState().setReconnectAttempts(this.attempts);

    // 通知回调
    if (this.onReconnectAttempt) {
      this.onReconnectAttempt(this.attempts);
    }

    // 等待延迟
    await sleep(delay);

    try {
      // 尝试连接
      if (this.connectFunction) {
        await this.connectFunction();
      }

      // 连接成功
      console.log('✅ 重连成功');
      this.handleReconnectSuccess();
    } catch (error) {
      console.error(`❌ 第${this.attempts}次重连失败:`, error);

      // 继续重连
      if (this.isReconnecting) {
        this.reconnectTimer = setTimeout(() => {
          this.reconnect();
        }, 0);
      }
    }
  }

  /**
   * 重连成功处理
   */
  private handleReconnectSuccess(): void {
    this.reset();

    if (this.onReconnectSuccess) {
      this.onReconnectSuccess();
    }
  }

  /**
   * 重连失败处理
   */
  private handleReconnectFailed(): void {
    this.isReconnecting = false;

    connectionStateMachine.transition(ConnectionState.FAILED);
    useConnectionStore.getState().setError(new Error('重连失败'));

    if (this.onReconnectFailed) {
      this.onReconnectFailed();
    }
  }

  /**
   * 取消重连
   */
  cancel(): void {
    console.log('⏹️ 取消重连');

    this.isReconnecting = false;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.attempts = 0;
    useConnectionStore.getState().setReconnectAttempts(0);
  }

  /**
   * 重置状态
   */
  reset(): void {
    this.attempts = 0;
    this.isReconnecting = false;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    useConnectionStore.getState().setReconnectAttempts(0);
  }

  /**
   * 获取重连状态
   */
  getStatus() {
    return {
      isReconnecting: this.isReconnecting,
      attempts: this.attempts,
      maxAttempts: this.config.maxAttempts,
    };
  }
}

export { ReconnectionManager };
