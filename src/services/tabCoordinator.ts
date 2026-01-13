// 🔥 面试高频: 多标签页Leader选举（Web Locks API）

import { TAB_COORDINATOR_CONFIG, SOCKET_CONFIG } from '@/constants/config';
import { BROADCAST_MESSAGE_TYPES } from '@/constants/events';
import { generateShortId } from '@/utils/uuid';

/**
 * 多标签页协调器
 *
 * 职责:
 * 1. Leader选举（Web Locks API）
 * 2. 标签页间消息同步（BroadcastChannel）
 * 3. Leader失效检测与重新选举
 *
 * 面试考点:
 * - 多标签页通信方案对比
 * - 分布式锁实现
 * - 竞态条件处理
 * - 降级方案设计
 */
class TabCoordinator {
  private readonly LEADER_KEY = TAB_COORDINATOR_CONFIG.LEADER_KEY;
  private readonly LOCK_NAME = TAB_COORDINATOR_CONFIG.LOCK_NAME;
  private readonly HEARTBEAT_INTERVAL = TAB_COORDINATOR_CONFIG.HEARTBEAT_INTERVAL;
  private readonly LEADER_TIMEOUT = TAB_COORDINATOR_CONFIG.LEADER_TIMEOUT;

  private tabId: string;
  private isLeader = false;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private monitorTimer: ReturnType<typeof setInterval> | null = null;
  private broadcastChannel: BroadcastChannel | null = null;
  private listeners: Map<string, Set<(data: any) => void>> = new Map();

  constructor() {
    this.tabId = generateShortId();

    // 检查浏览器支持
    if (typeof BroadcastChannel !== 'undefined') {
      this.broadcastChannel = new BroadcastChannel('im_sync_channel');
      this.setupBroadcastListener();
    } else {
      console.warn('⚠️ 浏览器不支持BroadcastChannel，将使用降级方案');
    }

    // 尝试成为Leader
    this.tryBecomeLeader();

    // 页面关闭时清理
    window.addEventListener('beforeunload', () => this.cleanup());
  }

  /**
   * 🔥 面试重点: 使用Web Locks API防止竞态条件
   */
  private async tryBecomeLeader(): Promise<void> {
    // 检查浏览器是否支持Web Locks API
    if (!('locks' in navigator)) {
      console.warn('⚠️ 浏览器不支持Web Locks API，使用降级方案');
      this.tryBecomeLeaderFallback();
      return;
    }

    try {
      // 尝试获取分布式锁（非阻塞）
      await navigator.locks.request(
        this.LOCK_NAME,
        { mode: 'exclusive', ifAvailable: true },
        async (lock) => {
          if (!lock) {
            // 锁已被占用，成为Follower
            console.log('👥 其他标签页持有锁，成为Follower');
            this.becomeFollower();
            return;
          }

          // 🔥 成功获取锁，成为Leader
          console.log(`👑 成功获取Leader锁 (${this.tabId})`);
          this.becomeLeader();

          // 保持锁直到页面关闭
          return new Promise<void>(() => {
            // 此Promise永不resolve，锁会一直持有直到标签页关闭
            window.addEventListener('beforeunload', () => {
              console.log('👑 Leader标签页关闭，释放锁');
            });
          });
        }
      );
    } catch (error) {
      console.error('❌ Leader选举失败:', error);
      this.becomeFollower();
    }
  }

  /**
   * 降级方案: 使用localStorage + 心跳检测
   * ⚠️ 注意: 存在轻微竞态风险
   */
  private tryBecomeLeaderFallback(): void {
    const leaderData = localStorage.getItem(this.LEADER_KEY);
    const now = Date.now();

    if (!leaderData) {
      this.becomeLeader();
      return;
    }

    try {
      const { tabId, timestamp } = JSON.parse(leaderData);

      if (now - timestamp > this.LEADER_TIMEOUT) {
        console.log('🔍 检测到失效的Leader，接管');
        this.becomeLeader();
      } else if (tabId === this.tabId) {
        this.becomeLeader();
      } else {
        this.becomeFollower();
      }
    } catch (error) {
      console.error('解析Leader数据失败:', error);
      this.becomeLeader();
    }
  }

  /**
   * 成为Leader
   */
  private becomeLeader(): void {
    if (this.isLeader) return;

    this.isLeader = true;
    console.log(`👑 当前标签页成为Leader (${this.tabId})`);

    // 更新Leader心跳
    this.updateLeaderHeartbeat();

    // 启动心跳定时器
    this.startLeaderHeartbeat();

    // 通知其他标签页
    this.broadcast({
      type: BROADCAST_MESSAGE_TYPES.LEADER_ELECTED,
      data: { tabId: this.tabId },
    });

    // 触发Leader变化事件
    this.notifyListeners('leader_change', { isLeader: true, tabId: this.tabId });
  }

  /**
   * 成为Follower
   */
  private becomeFollower(): void {
    const wasLeader = this.isLeader;
    this.isLeader = false;

    console.log(`👥 当前标签页成为Follower (${this.tabId})`);

    if (wasLeader) {
      // 从Leader降级为Follower
      this.stopLeaderHeartbeat();
    } else {
      // 首次加入，初始化Follower监听
      console.log('👂 Follower初始化: 开始监听Leader广播');
    }

    // 监听Leader变化（降级方案需要）
    if (!('locks' in navigator)) {
      this.startFollowerMonitor();
    }

    // 触发Leader变化事件
    this.notifyListeners('leader_change', { isLeader: false, tabId: this.tabId });
  }

  /**
   * Leader心跳更新
   */
  private startLeaderHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      if (this.isLeader) {
        this.updateLeaderHeartbeat();
      }
    }, this.HEARTBEAT_INTERVAL);
  }

  private stopLeaderHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private updateLeaderHeartbeat(): void {
    localStorage.setItem(
      this.LEADER_KEY,
      JSON.stringify({
        tabId: this.tabId,
        timestamp: Date.now(),
      })
    );
  }

  /**
   * Follower定期检查Leader是否存活
   */
  private startFollowerMonitor(): void {
    if (this.monitorTimer) return;

    this.monitorTimer = setInterval(() => {
      if (!this.isLeader) {
        this.tryBecomeLeaderFallback();
      }
    }, 3000);
  }

  /**
   * 监听其他标签页的广播消息
   */
  private setupBroadcastListener(): void {
    if (!this.broadcastChannel) return;

    this.broadcastChannel.onmessage = (event) => {
      const { type, data } = event.data;

      // 通知订阅者
      this.notifyListeners(type, data);

      // Follower收到Leader广播的消息，同步到本地
      if (!this.isLeader) {
        this.handleBroadcastMessage(type, data);
      }
    };
  }

  /**
   * 处理广播消息（由各个模块订阅）
   */
  private handleBroadcastMessage(type: string, data: any): void {
    // 不在这里直接操作Store，而是通过事件通知各个模块
    console.log(`📨 收到广播: ${type}`, data);
  }

  /**
   * Leader广播消息给其他标签页
   */
  broadcast(message: { type: string; data?: any }): void {
    if (!this.broadcastChannel) {
      console.warn('⚠️ BroadcastChannel不可用');
      return;
    }

    if (!this.isLeader) {
      console.warn('⚠️ 只有Leader可以广播消息');
      return;
    }

    try {
      this.broadcastChannel.postMessage(message);
    } catch (error) {
      console.error('❌ 广播消息失败:', error);
    }
  }

  /**
   * 订阅广播消息
   */
  on(type: string, listener: (data: any) => void): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }

    this.listeners.get(type)!.add(listener);

    // 返回取消订阅函数
    return () => {
      const listeners = this.listeners.get(type);
      if (listeners) {
        listeners.delete(listener);
      }
    };
  }

  /**
   * 通知所有订阅者
   */
  private notifyListeners(type: string, data: any): void {
    const listeners = this.listeners.get(type);
    if (!listeners) return;

    listeners.forEach((listener) => {
      try {
        listener(data);
      } catch (error) {
        console.error(`❌ 监听器执行失败 (${type}):`, error);
      }
    });
  }

  /**
   * 页面关闭时清理
   */
  private cleanup(): void {
    if (this.isLeader) {
      console.log('👑 Leader标签页关闭，清理状态');
      localStorage.removeItem(this.LEADER_KEY);
    }

    this.stopLeaderHeartbeat();

    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
      this.monitorTimer = null;
    }

    if (this.broadcastChannel) {
      this.broadcastChannel.close();
    }

    this.listeners.clear();
  }

  /**
   * 公共方法
   */
  getIsLeader(): boolean {
    return this.isLeader;
  }

  getTabId(): string {
    return this.tabId;
  }
}

// 单例模式
export const tabCoordinator = new TabCoordinator();
