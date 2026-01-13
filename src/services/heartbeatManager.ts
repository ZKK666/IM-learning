// 🔥 面试高频: 心跳机制设计

import type { HeartbeatConfig } from '@/types/connection';
import { HEARTBEAT_CONFIG } from '@/constants/config';
import { SOCKET_EVENTS } from '@/constants/events';
import type { Socket } from 'socket.io-client';

/**
 * 心跳管理器
 *
 * 职责:
 * 1. 定时发送ping保持连接活跃
 * 2. 检测pong超时判断连接断开
 * 3. 后台模式降低心跳频率
 *
 * 面试考点:
 * - 为什么需要心跳？（TCP保活时间太长，无法及时发现断连）
 * - 如何设计心跳参数？（30s ping + 10s timeout + 允许2次丢失）
 * - 如何防止心跳风暴？（后台模式降低频率）
 */
class HeartbeatManager {
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private pongTimer: ReturnType<typeof setTimeout> | null = null;
  private missedPongs = 0;
  private config: HeartbeatConfig;
  private lastPongTime = 0;
  private socket: Socket | null = null;
  private onTimeoutCallback: (() => void) | null = null;

  constructor(config: HeartbeatConfig = HEARTBEAT_CONFIG) {
    this.config = config;
  }

  /**
   * 🔥 面试重点: 心跳机制启动
   *
   * 工作流程:
   * 1. 每30秒发送ping
   * 2. 启动10秒超时检测
   * 3. 收到pong清除超时，重置计数器
   * 4. 超时累计2次触发重连
   */
  start(socket: Socket, onTimeout: () => void): void {
    this.socket = socket;
    this.onTimeoutCallback = onTimeout;
    this.missedPongs = 0;
    this.lastPongTime = Date.now();

    console.log('🏓 心跳启动');

    // 监听pong响应
    this.socket.on(SOCKET_EVENTS.PONG, (data: { timestamp?: number }) => {
      this.handlePong(data);
    });

    // 启动ping定时器
    this.pingTimer = setInterval(() => {
      this.sendPing();
    }, this.config.interval);

    // 立即发送一次ping
    this.sendPing();
  }

  /**
   * 发送ping
   */
  private sendPing(): void {
    if (!this.socket) return;

    const pingTime = Date.now();

    // 发送ping
    this.socket.emit(SOCKET_EVENTS.PING, { timestamp: pingTime });

    // 设置pong超时检测
    this.pongTimer = setTimeout(() => {
      this.handlePongTimeout();
    }, this.config.timeout);
  }

  /**
   * 处理pong响应
   */
  private handlePong(data: { timestamp?: number }): void {
    this.lastPongTime = Date.now();
    this.missedPongs = 0; // 重置计数器

    // 清除超时定时器
    if (this.pongTimer) {
      clearTimeout(this.pongTimer);
      this.pongTimer = null;
    }

    // 计算延迟
    if (data.timestamp) {
      const latency = Date.now() - data.timestamp;
      console.log(`🏓 Pong收到，延迟: ${latency}ms`);

      // 如果延迟过高，发出警告
      if (latency > 5000) {
        console.warn(`⚠️ 网络延迟过高: ${latency}ms`);
      }
    }
  }

  /**
   * 🔥 面试重点: Pong超时处理
   */
  private handlePongTimeout(): void {
    this.missedPongs++;

    console.warn(
      `⚠️ 心跳超时 (${this.missedPongs}/${this.config.maxMissed})`
    );

    // 连续超时达到阈值，触发重连
    if (this.missedPongs >= this.config.maxMissed) {
      console.error('❌ 连续心跳超时，触发重连');
      this.stop();

      if (this.onTimeoutCallback) {
        this.onTimeoutCallback();
      }
    }
  }

  /**
   * 停止心跳
   */
  stop(): void {
    console.log('🏓 心跳停止');

    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }

    if (this.pongTimer) {
      clearTimeout(this.pongTimer);
      this.pongTimer = null;
    }

    this.missedPongs = 0;

    if (this.socket) {
      this.socket.off(SOCKET_EVENTS.PONG);
    }
  }

  /**
   * 🔥 面试考点: 页面进入后台时降低心跳频率
   *
   * 为什么？
   * - 节省资源
   * - 避免浏览器限制后台定时器
   */
  slowDown(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
    }

    console.log('🏓 心跳降低频率（后台模式）');

    // 降低到每60秒一次
    this.pingTimer = setInterval(() => {
      if (!this.socket) return;

      const pingTime = Date.now();
      this.socket.emit(SOCKET_EVENTS.PING, { timestamp: pingTime });

      // 后台模式也需要检测pong超时
      this.pongTimer = setTimeout(() => {
        this.missedPongs++;
        console.warn(
          `⚠️ 后台心跳超时 (${this.missedPongs}/${this.config.maxMissed})`
        );

        if (this.missedPongs >= this.config.maxMissed) {
          console.error('❌ 后台模式下连续心跳超时，触发重连');
          this.stop();

          if (this.onTimeoutCallback) {
            this.onTimeoutCallback();
          }
        }
      }, this.config.timeout);
    }, 60000);
  }

  /**
   * 页面恢复时恢复正常频率
   */
  resume(): void {
    console.log('🏓 心跳恢复正常频率');
    this.stop();

    if (this.socket && this.onTimeoutCallback) {
      this.start(this.socket, this.onTimeoutCallback);
    }
  }

  /**
   * 获取心跳状态
   */
  getStatus() {
    return {
      isRunning: this.pingTimer !== null,
      missedPongs: this.missedPongs,
      lastPongTime: this.lastPongTime,
      timeSinceLastPong: Date.now() - this.lastPongTime,
    };
  }
}

export { HeartbeatManager };
