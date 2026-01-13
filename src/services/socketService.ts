// 🔥 面试高频: WebSocket连接管理与集成

import { io, Socket } from 'socket.io-client';
import type { Message, MessageAck } from '@/types/message';
import { MessageStatus } from '@/types/message';
import { ConnectionState } from '@/types/connection';
import { SOCKET_CONFIG } from '@/constants/config';
import { SOCKET_EVENTS } from '@/constants/events';

import { connectionStateMachine } from './connectionStateMachine';
import { messageDeduplicator } from './messageDeduplicator';
import { messageOrderManager } from './messageOrderManager';
import { authManager } from './authManager';
import { tabCoordinator } from './tabCoordinator';
import { messageQueue } from './messageQueue';
import { HeartbeatManager } from './heartbeatManager';
import { ReconnectionManager } from './reconnectionManager';
import { NetworkMonitor } from './networkMonitor';

import { useConnectionStore } from '@/stores/connectionStore';
import { useMessageStore } from '@/stores/messageStore';

/**
 * WebSocket服务管理器
 *
 * 职责:
 * 1. Socket.io客户端生命周期管理
 * 2. 集成所有子管理器（心跳、重连、网络监听、消息队列等）
 * 3. 处理所有Socket事件
 * 4. 多标签页协调（只有Leader建立连接）
 *
 * 面试考点:
 * - 如何设计一个健壮的WebSocket连接？
 * - 多模块如何协作？（观察者模式、依赖注入）
 * - 错误边界处理
 */
class SocketService {
  private socket: Socket | null = null;
  private heartbeatManager: HeartbeatManager;
  private reconnectionManager: ReconnectionManager;
  private networkMonitor: NetworkMonitor;
  private isInitialized = false;

  constructor() {
    this.heartbeatManager = new HeartbeatManager();
    this.reconnectionManager = new ReconnectionManager();
    this.networkMonitor = new NetworkMonitor();

    // 监听Leader变化
    tabCoordinator.on('leader_change', ({ isLeader }) => {
      if (isLeader) {
        console.log('👑 成为Leader，建立Socket连接');
        this.connect();
      } else {
        console.log('👥 成为Follower，断开Socket连接');
        this.disconnect();
      }
    });
  }

  /**
   * 🔥 面试重点: 初始化连接
   */
  async init(): Promise<void> {
    if (this.isInitialized) {
      console.warn('⚠️ SocketService已初始化');
      return;
    }

    console.log('🚀 SocketService初始化');

    // 只有Leader才建立连接
    if (tabCoordinator.getIsLeader()) {
      await this.connect();
    } else {
      console.log('👥 当前是Follower，等待成为Leader');
    }

    this.isInitialized = true;
  }

  /**
   * 🔥 面试重点: 建立连接
   */
  async connect(): Promise<void> {
    // 检查是否已连接
    if (this.socket && this.socket.connected) {
      console.warn('⚠️ Socket已连接');
      return;
    }

    // 状态转换为连接中
    if (!connectionStateMachine.transition(ConnectionState.CONNECTING)) {
      throw new Error('状态转换失败');
    }

    try {
      // 获取有效的Token（开发环境使用mock token）
      let token: string;
      try {
        token = await authManager.getValidToken();
      } catch (error) {
        console.warn('⚠️ 未登录，使用mock token用于开发');
        token = 'mock-token-for-development';
      }

      // 创建Socket实例
      this.socket = io(SOCKET_CONFIG.URL, {
        auth: { token },
        reconnection: false, // 🔥 禁用Socket.io自带重连（使用自定义重连逻辑）
        transports: ['websocket', 'polling'],
        timeout: SOCKET_CONFIG.TIMEOUT,
      });

      // 设置Socket到各个管理器
      messageQueue.setSocket(this.socket);

      // 注册事件监听
      this.registerEventListeners();

      // 等待连接建立
      await this.waitForConnection();

      console.log('✅ Socket连接成功');

      // 连接成功后的处理
      this.handleConnected();
    } catch (error) {
      console.error('❌ Socket连接失败:', error);
      this.handleConnectionError(error);
      throw error;
    }
  }

  /**
   * 等待连接建立
   */
  private waitForConnection(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.socket) {
        reject(new Error('Socket未初始化'));
        return;
      }

      let settled = false;

      const onConnect = () => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve();
      };

      const onError = (error: Error) => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(error);
      };

      const onTimeout = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('连接超时'));
      };

      const cleanup = () => {
        this.socket?.off('connect', onConnect);
        this.socket?.off('connect_error', onError);
        clearTimeout(timer);
      };

      this.socket.once('connect', onConnect);
      this.socket.once('connect_error', onError);

      const timer = setTimeout(onTimeout, SOCKET_CONFIG.TIMEOUT);
    });
  }

  /**
   * 🔥 面试重点: 注册所有Socket事件监听
   */
  private registerEventListeners(): void {
    if (!this.socket) return;

    // 1. 连接事件
    this.socket.on('connect', () => {
      console.log('🔗 Socket已连接');
    });

    this.socket.on('disconnect', (reason: string) => {
      console.log(`🔌 Socket断开: ${reason}`);
      this.handleDisconnect(reason);
    });

    this.socket.on('connect_error', (error: Error) => {
      console.error('❌ 连接错误:', error);
      this.handleConnectionError(error);
    });

    // 2. 认证事件
    this.socket.on(SOCKET_EVENTS.AUTH_SUCCESS, (data) => {
      console.log('✅ 认证成功:', data);
    });

    this.socket.on(SOCKET_EVENTS.AUTH_FAILED, (error) => {
      console.error('❌ 认证失败:', error);
      this.handleAuthError(error);
    });

    // 3. 消息事件
    this.socket.on(SOCKET_EVENTS.RECEIVE_MESSAGE, (message: Message) => {
      this.handleReceiveMessage(message);
    });

    this.socket.on(SOCKET_EVENTS.MESSAGE_ACK, (ack: MessageAck) => {
      // messageQueue会处理ACK
      console.log('✅ 收到消息ACK:', ack.messageId);
    });

    // 4. 用户状态事件
    this.socket.on(SOCKET_EVENTS.USER_ONLINE, (data) => {
      console.log('👤 用户上线:', data);
    });

    this.socket.on(SOCKET_EVENTS.USER_OFFLINE, (data) => {
      console.log('👤 用户离线:', data);
    });

    // 5. 错误事件
    this.socket.on('error', (error: Error) => {
      console.error('❌ Socket错误:', error);
    });
  }

  /**
   * 连接成功处理
   */
  private handleConnected(): void {
    if (!this.socket) return;

    // 更新状态
    connectionStateMachine.transition(ConnectionState.CONNECTED);
    useConnectionStore.getState().setConnected(true);
    useConnectionStore.getState().setError(null);

    // 启动心跳
    this.heartbeatManager.start(this.socket, () => {
      console.warn('⚠️ 心跳超时，触发重连');
      this.handleHeartbeatTimeout();
    });

    // 启动网络监听
    this.networkMonitor.start(this.socket, {
      onOnline: () => {
        console.log('✅ 网络恢复，检查连接状态');
        this.checkAndReconnect();
      },
      onOffline: () => {
        console.log('❌ 网络断开');
        useConnectionStore.getState().setConnected(false);
      },
      onVisibilityChange: (hidden: boolean) => {
        if (hidden) {
          // 页面进入后台，降低心跳频率
          this.heartbeatManager.slowDown();
        } else {
          // 页面回到前台，恢复心跳
          this.heartbeatManager.resume();
          this.checkAndReconnect();
        }
      },
      onNetworkChange: (type: string) => {
        console.log(`📡 网络切换到: ${type}`);
        // 网络类型切换，主动重连
        this.reconnect();
      },
      onConnectionLost: () => {
        console.error('❌ 连接检测失败，触发重连');
        this.reconnect();
      },
    });

    // 处理未发送的消息
    messageQueue.process();

    console.log('✅ 连接完全就绪');
  }

  /**
   * 🔥 面试重点: 处理接收到的消息
   */
  private handleReceiveMessage(message: Message): void {
    console.log('📨 收到消息:', message.id);

    // 1. 去重检查
    if (messageDeduplicator.isDuplicate(message.serverId || message.id)) {
      console.log('⚠️ 重复消息，忽略:', message.id);
      return;
    }

    // 2. 标记已接收
    messageDeduplicator.markAsReceived(message.serverId || message.id);

    // 3. 添加到Store（会自动排序）
    useMessageStore.getState().addMessage(message);

    // 4. 发送已读回执（如果需要）
    if (this.socket && message.conversationId) {
      this.socket.emit(SOCKET_EVENTS.MESSAGE_READ, {
        messageId: message.serverId || message.id,
        conversationId: message.conversationId,
      });
    }

    console.log('✅ 消息处理完成:', message.id);
  }

  /**
   * 🔥 面试重点: 发送消息
   */
  sendMessage(message: Message): void {
    console.log('📤 发送消息:', message.id);

    // 设置消息状态为发送中
    message.status = MessageStatus.SENDING;
    message.retryCount = 0;

    // 添加到Store（立即显示）
    useMessageStore.getState().addMessage(message);

    // 加入发送队列
    messageQueue.enqueue(message);
  }

  /**
   * 🔥 面试考点: 断开处理
   */
  private handleDisconnect(reason: string): void {
    console.log('🔌 处理断开:', reason);

    // 停止心跳
    this.heartbeatManager.stop();

    // 更新状态
    useConnectionStore.getState().setConnected(false);

    // 判断是否需要重连
    if (
      reason === 'io server disconnect' ||
      reason === 'io client disconnect'
    ) {
      // 主动断开，不重连
      console.log('✋ 主动断开，不重连');
      connectionStateMachine.transition(ConnectionState.DISCONNECTED);
    } else {
      // 意外断开，触发重连
      console.log('🔄 意外断开，触发重连');
      this.reconnect();
    }
  }

  /**
   * 连接错误处理
   */
  private handleConnectionError(error: any): void {
    console.error('❌ 连接错误:', error);

    useConnectionStore.getState().setError(error);
    useConnectionStore.getState().setConnected(false);

    // 触发重连
    this.reconnect();
  }

  /**
   * 认证错误处理
   */
  private handleAuthError(error: any): void {
    console.error('❌ 认证错误:', error);

    // 如果是Token过期，尝试刷新
    if (error.code === 'TOKEN_EXPIRED') {
      console.log('🔄 Token过期，尝试刷新');
      authManager
        .refreshAccessToken()
        .then(() => {
          console.log('✅ Token刷新成功，重新连接');
          this.reconnect();
        })
        .catch((refreshError) => {
          console.error('❌ Token刷新失败:', refreshError);
          // 需要重新登录
          useConnectionStore.getState().setError(new Error('需要重新登录'));
          connectionStateMachine.transition(ConnectionState.FAILED);
        });
    } else {
      // 其他认证错误
      useConnectionStore.getState().setError(error);
      connectionStateMachine.transition(ConnectionState.FAILED);
    }
  }

  /**
   * 心跳超时处理
   */
  private handleHeartbeatTimeout(): void {
    console.warn('⚠️ 心跳超时');

    // 断开当前连接
    if (this.socket) {
      this.socket.disconnect();
    }

    // 触发重连
    this.reconnect();
  }

  /**
   * 🔥 面试重点: 重连逻辑
   */
  private async reconnect(): Promise<void> {
    console.log('🔄 开始重连');

    // 清理当前连接
    this.cleanup();

    // 使用重连管理器
    await this.reconnectionManager.start(
      () => this.connect(),
      {
        onAttempt: (attempt) => {
          console.log(`🔄 第${attempt}次重连尝试`);
        },
        onSuccess: () => {
          console.log('✅ 重连成功');
          this.reconnectionManager.reset();
        },
        onFailed: () => {
          console.error('❌ 重连失败');
          useConnectionStore
            .getState()
            .setError(new Error('达到最大重连次数'));
        },
      }
    );
  }

  /**
   * 检查并重连（用于网络恢复、页面回到前台等场景）
   */
  private checkAndReconnect(): void {
    if (!this.socket || !this.socket.connected) {
      console.log('🔍 检测到断开，尝试重连');
      this.reconnect();
    }
  }

  /**
   * 清理资源
   */
  private cleanup(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    this.heartbeatManager.stop();
  }

  /**
   * 🔥 断开连接（主动）
   */
  disconnect(): void {
    console.log('✋ 主动断开连接');

    // 停止心跳
    this.heartbeatManager.stop();

    // 停止网络监听
    this.networkMonitor.stop();

    // 取消重连
    this.reconnectionManager.cancel();

    // 清理Socket
    this.cleanup();

    // 更新状态
    connectionStateMachine.transition(ConnectionState.DISCONNECTED);
    useConnectionStore.getState().setConnected(false);
  }

  /**
   * 获取连接状态
   */
  getStatus() {
    return {
      connected: this.socket?.connected || false,
      socketId: this.socket?.id,
      isLeader: tabCoordinator.getIsLeader(),
      heartbeat: this.heartbeatManager.getStatus(),
      reconnection: this.reconnectionManager.getStatus(),
      messageQueue: messageQueue.getStatus(),
    };
  }

  /**
   * 手动重试失败的消息
   */
  retryMessage(messageId: string): void {
    messageQueue.retry(messageId);
  }
}

// 单例模式
export const socketService = new SocketService();
