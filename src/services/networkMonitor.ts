// 🔥 面试考点: 网络状态监听

import type { Socket } from 'socket.io-client';

/**
 * 网络监听器
 *
 * 职责:
 * 1. 监听在线/离线事件
 * 2. 监听页面可见性变化
 * 3. 监听网络类型切换（WiFi ↔ 4G）
 * 4. 定期检测连接可用性
 *
 * 面试考点:
 * - 如何检测网络断开？（online/offline + Navigator.connection + ping测试）
 * - 网络类型切换如何处理？（主动断开重连）
 * - 页面后台如何优化？（降低心跳频率）
 */
class NetworkMonitor {
  private socket: Socket | null = null;
  private lastNetworkType: string | null = null;
  private lastPongTime = Date.now();
  private connectionCheckTimer: ReturnType<typeof setInterval> | null = null;

  // 回调函数
  private onOnline: (() => void) | null = null;
  private onOffline: (() => void) | null = null;
  private onVisibilityChange: ((hidden: boolean) => void) | null = null;
  private onNetworkChange: ((type: string) => void) | null = null;
  private onConnectionLost: (() => void) | null = null;

  /**
   * 启动网络监听
   */
  start(
    socket: Socket,
    callbacks: {
      onOnline?: () => void;
      onOffline?: () => void;
      onVisibilityChange?: (hidden: boolean) => void;
      onNetworkChange?: (type: string) => void;
      onConnectionLost?: () => void;
    }
  ): void {
    this.socket = socket;
    this.onOnline = callbacks.onOnline || null;
    this.onOffline = callbacks.onOffline || null;
    this.onVisibilityChange = callbacks.onVisibilityChange || null;
    this.onNetworkChange = callbacks.onNetworkChange || null;
    this.onConnectionLost = callbacks.onConnectionLost || null;

    console.log('📡 网络监听器启动');

    // 1. 监听在线/离线事件
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);

    // 2. 监听页面可见性变化
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    // 3. 🔥 监听网络类型变化（WiFi ↔ 4G）
    this.setupNetworkTypeListener();

    // 4. 🔥 定期检测连接可用性（防止"假连接"）
    this.startConnectionCheck();
  }

  /**
   * 停止网络监听
   */
  stop(): void {
    console.log('📡 网络监听器停止');

    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    if (this.connectionCheckTimer) {
      clearInterval(this.connectionCheckTimer);
      this.connectionCheckTimer = null;
    }
  }

  /**
   * 🔥 面试重点: 监听网络类型变化
   *
   * 为什么需要？
   * - WiFi切换到4G时，底层TCP连接可能已断开
   * - 需要主动断开并重连
   */
  private setupNetworkTypeListener(): void {
    // 检查浏览器支持
    if (!('connection' in navigator)) {
      console.warn('⚠️ 浏览器不支持 Navigator.connection API');
      return;
    }

    const connection =
      (navigator as any).connection ||
      (navigator as any).mozConnection ||
      (navigator as any).webkitConnection;

    if (!connection) return;

    // 记录初始网络类型
    this.lastNetworkType = connection.effectiveType;

    console.log(`📡 当前网络类型: ${this.lastNetworkType}`);

    // 监听变化
    connection.addEventListener('change', () => {
      const { effectiveType, downlink, rtt } = connection;

      console.log('📡 网络变化:', {
        type: effectiveType,
        downlink: `${downlink} Mbps`,
        rtt: `${rtt} ms`,
      });

      // 检测到网络类型切换
      if (this.lastNetworkType && this.lastNetworkType !== effectiveType) {
        console.warn(
          `⚠️ 网络切换: ${this.lastNetworkType} → ${effectiveType}`
        );

        this.lastNetworkType = effectiveType;

        // 通知回调
        if (this.onNetworkChange) {
          this.onNetworkChange(effectiveType);
        }
      } else {
        this.lastNetworkType = effectiveType;
      }
    });
  }

  /**
   * 🔥 面试重点: 定期检测连接可用性
   *
   * 为什么需要？
   * - Socket.io可能显示连接，但实际无法通信（"假连接"）
   * - 通过定期ping测试真实连接状态
   */
  private startConnectionCheck(): void {
    this.connectionCheckTimer = setInterval(() => {
      if (!this.socket || !this.socket.connected) return;

      const pingTime = Date.now();
      let responded = false;
      let timeoutId: ReturnType<typeof setTimeout> | null = null;

      // 发送ping并监听响应
      this.socket.emit('ping', { timestamp: pingTime }, () => {
        responded = true;
        const latency = Date.now() - pingTime;
        this.lastPongTime = Date.now();

        // 收到响应后清除超时检测
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }

        if (latency > 5000) {
          console.warn(`⚠️ 网络延迟过高: ${latency}ms`);
        }
      });

      // 设置超时检测（3秒后检查是否收到响应）
      timeoutId = setTimeout(() => {
        if (!responded) {
          console.error('❌ 连接检测失败（无响应），连接可能已断开');

          if (this.onConnectionLost) {
            this.onConnectionLost();
          }
        }
      }, 3000);
    }, 15000); // 每15秒检测一次
  }

  /**
   * 处理在线事件
   */
  private handleOnline = (): void => {
    console.log('✅ 网络已恢复');

    if (this.onOnline) {
      this.onOnline();
    }
  };

  /**
   * 处理离线事件
   */
  private handleOffline = (): void => {
    console.log('❌ 网络已断开');

    if (this.onOffline) {
      this.onOffline();
    }
  };

  /**
   * 🔥 面试考点: 页面可见性变化处理
   *
   * 为什么重要？
   * - 后台时降低心跳频率节省资源
   * - 前台时恢复心跳并检查连接
   */
  private handleVisibilityChange = (): void => {
    const hidden = document.hidden;

    if (hidden) {
      console.log('📱 页面进入后台');
    } else {
      console.log('📱 页面回到前台');
    }

    if (this.onVisibilityChange) {
      this.onVisibilityChange(hidden);
    }
  };

  /**
   * 获取网络状态
   */
  getNetworkInfo() {
    if (!('connection' in navigator)) {
      return null;
    }

    const connection =
      (navigator as any).connection ||
      (navigator as any).mozConnection ||
      (navigator as any).webkitConnection;

    if (!connection) return null;

    return {
      type: connection.effectiveType,
      downlink: connection.downlink,
      rtt: connection.rtt,
      saveData: connection.saveData,
    };
  }
}

export { NetworkMonitor };
