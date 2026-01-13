# IM 通讯系统技术设计方案 (v3.0 - 面试准备版)

> **项目定位**: 面试准备项目，重点展示前端IM系统的**核心技术点**和**高频面试问题**的解决方案
> **更新日志**: v3.0 已修复技术评审中发现的20个问题，强化面试常考技术点

## 1. 项目概述

### 1.1 目标
构建一个前端视角的即时通讯（IM）系统Demo，**重点展示以下面试高频考点**：
- 🔥 WebSocket连接稳定性管理（心跳、重连、状态机）
- 🔥 消息可靠性保证（去重、排序、队列、持久化）
- 🔥 多标签页协调（Leader选举、BroadcastChannel）
- 🔥 大数据量性能优化（虚拟滚动、LRU Cache、分批加载）
- 🔥 前端安全（Token管理、XSS防护）

### 1.2 技术栈
- **前端框架**: React 18
- **状态管理**: Zustand (with persist middleware)
- **类型系统**: TypeScript 5.0+
- **实时通信**: Socket.io Client 4.x
- **UI组件**: Tailwind CSS 3.x
- **数据持久化**: IndexedDB (localforage)
- **虚拟滚动**: react-window
- **Mock数据**: Socket.io Server (开发环境)

### 1.3 核心特性（⭐标注为面试高频考点）

#### 连接管理
- ⭐ 指数退避重连策略（算法实现）
- ⭐ 心跳检测与超时恢复（防网络抖动）
- ⭐ 有限状态机（FSM）管理连接状态

#### 消息可靠性
- ⭐ 消息队列与自动重试（持久化到LocalStorage）
- ⭐ 消息去重（客户端ID + 服务端ID双重机制）
- ⭐ 消息排序（服务端sequence解决时钟不同步）
- ⭐ 离线消息增量同步（分批加载 + 进度显示）

#### 性能优化
- ⭐ 多标签页Leader选举（Web Locks API防竞态）
- ⭐ 虚拟滚动（react-window处理万级消息）
- ⭐ LRU Cache（消息去重内存优化）

#### 高级特性
- Token自动刷新（RefreshToken机制）
- 文件断点续传（分片上传 + hash去重）
- 已读回执批量发送（防抖优化）

#### 浏览器兼容性
- 支持Chrome 90+, Edge 90+, Safari 15+, Firefox 88+
- 降级方案：BroadcastChannel → SharedWorker → LocalStorage polling

---

## 2. 系统架构设计

### 2.1 整体架构

```
┌─────────────────────────────────────────────────────────────┐
│                    Browser Client (多标签页)                  │
├─────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │
│  │ UI Component │  │ React Hooks  │  │   Zustand    │      │
│  │    Layer     │◄─┤    Layer     │◄─┤  (Persist)   │      │
│  └──────────────┘  └──────────────┘  └──────┬───────┘      │
│                                              │               │
│  ┌──────────────────────────────────────────▼───────────┐  │
│  │           Service Layer (业务逻辑层)                   │  │
│  ├──────────┬─────────┬────────┬──────────┬─────────────┤  │
│  │ MessageSvc│ConnectionSvc│AuthSvc│FileSvc│ReadReceipt │  │
│  └─────┬────┴─────┬───┴────┬───┴─────┬────┴─────┬───────┘  │
│        │          │        │         │          │           │
│  ┌─────▼──────────▼────────▼─────────▼──────────▼───────┐  │
│  │         Transport Layer (传输层)                      │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │  │
│  │  │ TabCoordinator│  │   Socket.io  │  │  Message   │ │  │
│  │  │ (Leader选举) │  │   Manager    │  │   Queue    │ │  │
│  │  └──────────────┘  └──────────────┘  └────────────┘ │  │
│  │  ┌──────────────┐  ┌──────────────┐  ┌────────────┐ │  │
│  │  │   Heartbeat  │  │ Reconnection │  │  Network   │ │  │
│  │  │   Manager    │  │   Manager    │  │  Monitor   │ │  │
│  │  └──────────────┘  └──────────────┘  └────────────┘ │  │
│  └───────────────────────────┬─────────────────────────┘  │
│                              │                             │
│  ┌───────────────────────────▼─────────────────────────┐  │
│  │         Storage Layer (持久化层)                      │  │
│  │  ┌──────────────┐  ┌────────────┐  ┌──────────────┐ │  │
│  │  │  IndexedDB   │  │LocalStorage│  │ Memory Cache │ │  │
│  │  │ (Messages)   │  │(Queue/Auth)│  │   (LRU)      │ │  │
│  │  └──────────────┘  └────────────┘  └──────────────┘ │  │
│  └───────────────────────────────────────────────────────┘│
└─────────────────────────┬───────────────────────────────────┘
                          │ WebSocket (Socket.io)
                          │ (仅Leader标签页建立连接)
┌─────────────────────────▼───────────────────────────────────┐
│                    Mock Server (开发环境)                    │
│  ┌──────────────┐  ┌────────────┐  ┌──────────────┐        │
│  │  Socket.io   │  │   Mock     │  │   Message    │        │
│  │   Server     │◄─┤   Data     │  │  Simulator   │        │
│  └──────────────┘  └────────────┘  └──────────────┘        │
└─────────────────────────────────────────────────────────────┘
```

---

## 3. 连接稳定性设计 ⭐

### 3.1 连接状态机

```typescript
enum ConnectionState {
  DISCONNECTED = 'disconnected',    // 断开连接
  CONNECTING = 'connecting',        // 连接中
  CONNECTED = 'connected',          // 已连接
  RECONNECTING = 'reconnecting',    // 重连中
  FAILED = 'failed',                // 连接失败
}

// 允许的状态转换 (防止状态混乱)
const ALLOWED_TRANSITIONS: Record<ConnectionState, ConnectionState[]> = {
  [ConnectionState.DISCONNECTED]: [ConnectionState.CONNECTING],
  [ConnectionState.CONNECTING]: [ConnectionState.CONNECTED, ConnectionState.FAILED, ConnectionState.DISCONNECTED],
  [ConnectionState.CONNECTED]: [ConnectionState.DISCONNECTED, ConnectionState.RECONNECTING],
  [ConnectionState.RECONNECTING]: [ConnectionState.CONNECTED, ConnectionState.FAILED, ConnectionState.DISCONNECTED],
  [ConnectionState.FAILED]: [ConnectionState.DISCONNECTED, ConnectionState.RECONNECTING],
};

class ConnectionStateMachine {
  private currentState = ConnectionState.DISCONNECTED;

  transition(newState: ConnectionState): boolean {
    const allowedStates = ALLOWED_TRANSITIONS[this.currentState];

    if (!allowedStates.includes(newState)) {
      console.error(`❌ 非法状态转换: ${this.currentState} -> ${newState}`);
      return false;
    }

    console.log(`✅ 状态转换: ${this.currentState} -> ${newState}`);
    this.currentState = newState;
    useConnectionStore.getState().setConnectionState(newState);
    return true;
  }

  getState(): ConnectionState {
    return this.currentState;
  }
}
```

### 3.2 心跳机制 (修复后)

**配置** (已修正):
```typescript
interface HeartbeatConfig {
  interval: 30000;      // 每30秒发送一次ping
  timeout: 10000;       // 10秒内必须收到pong (从发送ping时计算)
  maxMissed: 2;         // 允许连续错过2次心跳 (共60秒) 才判断断线
}
```

**实现**:
```typescript
class HeartbeatManager {
  private pingTimer: NodeJS.Timeout | null = null;
  private pongTimer: NodeJS.Timeout | null = null;
  private missedPongs = 0;
  private config: HeartbeatConfig;
  private lastPongTime = 0;

  constructor(private socketService: SocketService, config: HeartbeatConfig) {
    this.config = config;
  }

  start() {
    console.log('🏓 心跳启动');
    this.missedPongs = 0;

    this.pingTimer = setInterval(() => {
      const pingTime = Date.now();

      // 发送ping
      this.socketService.emit('ping', { timestamp: pingTime });

      // 设置pong超时检测
      this.pongTimer = setTimeout(() => {
        this.missedPongs++;
        console.warn(`⚠️ 心跳超时 (${this.missedPongs}/${this.config.maxMissed})`);

        if (this.missedPongs >= this.config.maxMissed) {
          console.error('❌ 连续心跳超时，触发重连');
          this.onTimeout();
        }
      }, this.config.timeout); // 10秒超时

    }, this.config.interval); // 每30秒发送
  }

  onPong(serverTimestamp?: number) {
    this.lastPongTime = Date.now();
    this.missedPongs = 0; // 重置计数器

    // 清除超时定时器
    if (this.pongTimer) {
      clearTimeout(this.pongTimer);
      this.pongTimer = null;
    }

    // 计算延迟 (可选)
    if (serverTimestamp) {
      const latency = Date.now() - serverTimestamp;
      console.log(`🏓 Pong收到，延迟: ${latency}ms`);
    }
  }

  stop() {
    console.log('🏓 心跳停止');
    if (this.pingTimer) clearInterval(this.pingTimer);
    if (this.pongTimer) clearTimeout(this.pongTimer);
    this.missedPongs = 0;
  }

  private onTimeout() {
    this.stop();
    // 触发重连
    this.socketService.handleHeartbeatTimeout();
  }

  // 页面进入后台时降低心跳频率
  slowDown() {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      // 降低到每60秒一次
      this.pingTimer = setInterval(() => {
        const pingTime = Date.now();
        this.socketService.emit('ping', { timestamp: pingTime });

        // 🔥 修复: 后台模式下也需要检测pong超时
        this.pongTimer = setTimeout(() => {
          this.missedPongs++;
          console.warn(`⚠️ 后台心跳超时 (${this.missedPongs}/${this.config.maxMissed})`);

          if (this.missedPongs >= this.config.maxMissed) {
            console.error('❌ 后台模式下连续心跳超时，触发重连');
            this.onTimeout();
          }
        }, this.config.timeout);
      }, 60000);
    }
  }

  // 页面恢复时恢复正常频率
  resume() {
    this.stop();
    this.start();
  }
}
```

### 3.3 重连策略

**指数退避算法** + **状态查询机制**:

```typescript
class ReconnectionManager {
  private attempts = 0;
  private maxAttempts = 10;
  private reconnectTimer: NodeJS.Timeout | null = null;

  async reconnect() {
    if (this.attempts >= this.maxAttempts) {
      console.error('❌ 达到最大重连次数，停止重连');
      this.onReconnectFailed();
      return;
    }

    // 指数退避延迟
    const delay = Math.min(
      Math.pow(2, this.attempts) * 1000,
      30000 // 最大30秒
    );

    this.attempts++;
    useConnectionStore.getState().setReconnectAttempts(this.attempts);

    console.log(`🔄 第${this.attempts}次重连，延迟${delay}ms`);

    // 更新状态
    this.stateMachine.transition(ConnectionState.RECONNECTING);

    await this.sleep(delay);

    try {
      // 重新获取有效Token
      const token = await authManager.getValidToken();
      const userId = useUserStore.getState().currentUser?.id;

      if (!userId || !token) {
        throw new Error('认证信息缺失');
      }

      // 尝试连接
      await this.socketService.connect(userId, token);

      // 连接成功
      this.attempts = 0;
      console.log('✅ 重连成功');

      // 🔥 关键: 重连后查询待确认消息的状态
      await this.recoverPendingMessages();

      // 同步离线消息
      await this.syncOfflineMessages();

    } catch (error) {
      console.error(`❌ 第${this.attempts}次重连失败:`, error);

      // 继续重连
      this.reconnect();
    }
  }

  // 🔥 新增: 重连后恢复待确认消息
  private async recoverPendingMessages() {
    const messageQueue = this.socketService.messageQueue;
    const pendingMessageIds = Array.from(messageQueue.pendingQueue.keys());

    if (pendingMessageIds.length === 0) {
      console.log('✅ 无待确认消息');
      return;
    }

    console.log(`🔍 查询${pendingMessageIds.length}条待确认消息的状态`);

    // 向服务器查询这些消息的状态
    this.socketService.emit(
      'query_message_status',
      { messageIds: pendingMessageIds },
      (response: { statuses: Array<{ messageId: string; received: boolean; serverId?: string }> }) => {

        response.statuses.forEach(({ messageId, received, serverId }) => {
          const message = messageQueue.pendingQueue.get(messageId);

          if (!message) return;

          if (received && serverId) {
            // 服务器已收到，标记为成功
            console.log(`✅ 消息${messageId}已被服务器接收`);
            messageQueue.handleAck(messageId, serverId);
          } else {
            // 服务器未收到，重新发送
            console.log(`🔄 消息${messageId}未被接收，重新发送`);
            messageQueue.pendingQueue.delete(messageId);
            message.status = MessageStatus.SENDING;
            message.retryCount = 0;
            messageQueue.enqueue(message);
          }
        });
      }
    );
  }

  cancel() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.attempts = 0;
  }

  private onReconnectFailed() {
    this.stateMachine.transition(ConnectionState.FAILED);
    useConnectionStore.getState().setError(new Error('重连失败'));

    // 提示用户手动重试
    // UI层可以监听FAILED状态，显示"连接失败，点击重试"按钮
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
```

### 3.4 网络状态监听 (完善版)

```typescript
class NetworkMonitor {
  private lastNetworkType: string | null = null;
  private lastPongTime = Date.now();
  private connectionCheckTimer: NodeJS.Timeout | null = null;

  start() {
    // 1. 监听在线/离线事件
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);

    // 2. 监听页面可见性变化
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

    // 3. 🔥 新增: 监听网络类型变化 (WiFi ↔ 4G)
    if ('connection' in navigator) {
      const connection = (navigator as any).connection || (navigator as any).mozConnection || (navigator as any).webkitConnection;

      if (connection) {
        connection.addEventListener('change', () => {
          this.handleNetworkChange(connection);
        });

        // 记录初始网络类型
        this.lastNetworkType = connection.effectiveType;
      }
    }

    // 4. 🔥 新增: 定期检测连接可用性 (通过ping测试)
    this.startConnectionCheck();
  }

  // 🔥 面试重点: 网络连接可用性检测（防止"假连接"）
  private startConnectionCheck() {
    this.connectionCheckTimer = setInterval(() => {
      if (!this.connectionManager.isConnected()) return;

      const pingTime = Date.now();
      let timeoutId: NodeJS.Timeout | null = null;
      let responded = false;

      // 发送ping并监听响应
      this.socket.emit('ping', { timestamp: pingTime }, () => {
        responded = true;
        const latency = Date.now() - pingTime;
        this.lastPongTime = Date.now();

        // 🔥 修复: 收到响应后清除超时检测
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
          console.error('❌ 连接检测失败（无响应），主动重连');
          this.connectionManager.disconnect();
          this.connectionManager.reconnect();
        }
      }, 3000);

    }, 15000); // 每15秒检测一次
  }

  // 🔥 新增: 网络类型变化处理
  private handleNetworkChange(connection: any) {
    const { effectiveType, downlink, rtt } = connection;

    console.log('📡 网络变化:', {
      type: effectiveType,      // '4g', 'wifi', '3g', 'slow-2g'等
      downlink,                 // 下行速度 Mbps
      rtt,                      // 往返时延 ms
    });

    // 检测到网络类型切换 (如WiFi → 4G)
    if (this.lastNetworkType && this.lastNetworkType !== effectiveType) {
      console.warn(`⚠️ 网络切换: ${this.lastNetworkType} → ${effectiveType}`);

      // 主动断开并重连 (因为底层TCP连接可能已经断了)
      this.connectionManager.disconnect();

      // 延迟1秒重连，等待网络稳定
      setTimeout(() => {
        this.connectionManager.reconnect();
      }, 1000);
    }

    this.lastNetworkType = effectiveType;
  }

  private handleOnline = () => {
    console.log('✅ 网络已恢复');
    this.connectionManager.reconnect();
  };

  private handleOffline = () => {
    console.log('❌ 网络已断开');
    this.connectionManager.handleNetworkOffline();
  };

  private handleVisibilityChange = () => {
    if (document.hidden) {
      console.log('📱 页面进入后台');
      // 降低心跳频率，节省资源
      this.heartbeat.slowDown();
    } else {
      console.log('📱 页面回到前台');
      // 恢复心跳，并检查连接
      this.heartbeat.resume();
      this.connectionManager.checkConnection();
    }
  };

  stop() {
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);

    if (this.connectionCheckTimer) {
      clearInterval(this.connectionCheckTimer);
    }
  }
}
```

### 3.5 多标签页Leader选举机制 ⭐ (面试高频)

**面试考点**:
- 多标签页通信方案（BroadcastChannel vs SharedWorker vs LocalStorage）
- 分布式锁实现（Web Locks API）
- 竞态条件处理

**目的**: 多个标签页同时打开时，只有一个"Leader"标签页建立WebSocket连接，其他标签页作为"Follower"通过BroadcastChannel接收消息。

**技术选型对比**:
| 方案 | 优点 | 缺点 | 适用场景 |
|------|------|------|---------|
| Web Locks API | 原生互斥锁，无竞态 | 兼容性较差(Chrome 69+) | 现代浏览器 |
| SharedWorker | 独立线程，性能好 | 调试困难，兼容性差 | 复杂场景 |
| BroadcastChannel | API简单，兼容性好 | 需手动防竞态 | 简单通信 |
| LocalStorage + Event | 兼容性最好 | 性能差，轮询开销大 | 降级方案 |

**实现方案**: Web Locks API (优先) + BroadcastChannel (通信)

```typescript
// services/tabCoordinator.ts

class TabCoordinator {
  private readonly LEADER_KEY = 'im_leader_tab';
  private readonly LOCK_NAME = 'im_leader_lock';
  private readonly HEARTBEAT_INTERVAL = 5000;
  private readonly LEADER_TIMEOUT = 10000;

  private tabId: string;
  private isLeader = false;
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private broadcastChannel: BroadcastChannel;
  private leaderLock: any = null; // Web Locks API lock

  constructor() {
    this.tabId = this.generateTabId();
    this.broadcastChannel = new BroadcastChannel('im_sync_channel');

    // 监听其他标签页的消息
    this.setupBroadcastListener();

    // 尝试成为Leader
    this.tryBecomeLeader();

    // 定期检查Leader状态
    this.startLeaderMonitor();

    // 页面关闭时清理
    window.addEventListener('beforeunload', () => this.cleanup());
  }

  private generateTabId(): string {
    return `tab_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // 🔥 面试重点: 使用Web Locks API防止竞态条件
  private async tryBecomeLeader() {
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
          console.log('👑 成功获取Leader锁');
          this.becomeLeader();

          // 保持锁直到页面关闭
          return new Promise(() => {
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

  // 降级方案：使用localStorage + 心跳检测（存在轻微竞态风险）
  private tryBecomeLeaderFallback() {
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

  private becomeLeader() {
    if (this.isLeader) return;

    this.isLeader = true;
    console.log(`👑 当前标签页成为Leader (${this.tabId})`);

    // 更新Leader心跳
    this.updateLeaderHeartbeat();

    // 启动心跳定时器
    this.startLeaderHeartbeat();

    // 🔥 只有Leader才建立WebSocket连接
    const userId = useUserStore.getState().currentUser?.id;
    const token = authManager.getAccessToken();

    if (userId && token) {
      socketService.connect(userId, token);
    }

    // 通知其他标签页
    this.broadcast({ type: 'LEADER_ELECTED', tabId: this.tabId });
  }

  private becomeFollower() {
    // 🔥 修复: 无论之前是否为Leader，都执行Follower初始化
    const wasLeader = this.isLeader;
    this.isLeader = false;

    console.log(`👥 当前标签页成为Follower (${this.tabId})`);

    if (wasLeader) {
      // 从Leader降级为Follower
      this.stopLeaderHeartbeat();
      socketService.disconnect();
    } else {
      // 首次加入，初始化Follower监听
      console.log('👂 Follower初始化: 开始监听Leader广播');
    }

    // 监听Leader变化（降级方案需要）
    if (!('locks' in navigator)) {
      this.startFollowerMonitor();
    }
  }

  // Follower定期检查Leader是否存活（仅降级方案使用）
  private startFollowerMonitor() {
    setInterval(() => {
      if (!this.isLeader) {
        this.tryBecomeLeaderFallback();
      }
    }, 3000);
  }

  // Leader心跳更新
  private startLeaderHeartbeat() {
    this.heartbeatTimer = setInterval(() => {
      if (this.isLeader) {
        this.updateLeaderHeartbeat();
      }
    }, this.HEARTBEAT_INTERVAL);
  }

  private stopLeaderHeartbeat() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private updateLeaderHeartbeat() {
    localStorage.setItem(
      this.LEADER_KEY,
      JSON.stringify({
        tabId: this.tabId,
        timestamp: Date.now(),
      })
    );
  }

  // 监听Leader变化
  private startLeaderMonitor() {
    // 监听localStorage变化
    window.addEventListener('storage', (e) => {
      if (e.key === this.LEADER_KEY) {
        const wasLeader = this.isLeader;
        this.tryBecomeLeader();

        if (wasLeader && !this.isLeader) {
          console.log('⬇️ 从Leader降级为Follower');
        } else if (!wasLeader && this.isLeader) {
          console.log('⬆️ 从Follower升级为Leader');
        }
      }
    });

    // 定期检查Leader是否存活
    this.monitorTimer = setInterval(() => {
      if (!this.isLeader) {
        this.tryBecomeLeader();
      }
    }, 3000);
  }

  // 监听其他标签页的广播消息
  private setupBroadcastListener() {
    this.broadcastChannel.onmessage = (event) => {
      const { type, data } = event.data;

      // Follower收到Leader广播的消息，同步到本地Store
      if (!this.isLeader) {
        switch (type) {
          case 'NEW_MESSAGE':
            useMessageStore.getState().addMessage(data.conversationId, data.message);
            break;

          case 'MESSAGE_STATUS_UPDATE':
            useMessageStore.getState().updateMessage(data.messageId, data.updates);
            break;

          case 'CONNECTION_STATE':
            useConnectionStore.getState().setConnectionState(data.state);
            break;

          case 'UNREAD_UPDATE':
            useConversationStore.getState().updateConversation(data.conversationId, {
              unreadCount: data.unreadCount,
            });
            break;
        }
      }
    };
  }

  // Leader广播消息给其他标签页
  broadcast(message: { type: string; data?: any; tabId?: string }) {
    this.broadcastChannel.postMessage(message);
  }

  // 页面关闭时清理
  private cleanup() {
    if (this.isLeader) {
      console.log('👑 Leader标签页关闭，清理状态');
      localStorage.removeItem(this.LEADER_KEY);
    }

    this.stopLeaderHeartbeat();

    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
    }

    this.broadcastChannel.close();
  }

  // 公共方法
  getIsLeader(): boolean {
    return this.isLeader;
  }
}

export const tabCoordinator = new TabCoordinator();
```

---

## 4. 消息可靠性设计 ⭐

### 4.1 消息数据结构 (完善版)

```typescript
// types/message.ts

export enum MessageType {
  TEXT = 'text',
  IMAGE = 'image',
  FILE = 'file',
  AUDIO = 'audio',
  VIDEO = 'video',
  SYSTEM = 'system',
}

export enum MessageStatus {
  SENDING = 'sending',       // 发送中
  SENT = 'sent',            // 已发送（服务器已接收）
  DELIVERED = 'delivered',   // 已送达（对方已接收）
  READ = 'read',            // 已读
  FAILED = 'failed',        // 发送失败
}

export interface BaseMessage {
  // 客户端字段
  id: string;                    // 客户端UUID (用于发送去重)
  localTimestamp: number;        // 本地发送时间戳
  retryCount: number;            // 重试次数
  isRetransmit?: boolean;        // 是否为重传消息

  // 服务器字段 (发送成功后由服务器填充)
  serverId?: string;             // 服务器生成的唯一ID (用于接收去重)
  timestamp?: number;            // 服务器时间戳 (用于显示时间)
  sequence?: number;             // 🔥 服务器单调递增序列号 (用于排序)

  // 业务字段
  conversationId: string;        // 会话ID
  senderId: string;              // 发送者ID
  receiverId: string;            // 接收者ID (私聊) 或 群组ID (群聊)
  type: MessageType;             // 消息类型
  status: MessageStatus;         // 消息状态
}

export interface TextMessage extends BaseMessage {
  type: MessageType.TEXT;
  content: string;
}

export interface ImageMessage extends BaseMessage {
  type: MessageType.IMAGE;
  url: string;
  thumbnail?: string;
  width?: number;
  height?: number;
  size: number;
}

export interface FileMessage extends BaseMessage {
  type: MessageType.FILE;
  url: string;
  filename: string;
  size: number;
  mimeType: string;
  uploadProgress?: number;  // 上传进度 0-100
}

export type Message = TextMessage | ImageMessage | FileMessage;
```

### 4.2 消息排序策略 ⭐ (面试高频: 解决时钟不同步问题)

**面试考点**:
- 分布式系统时钟不同步问题
- 逻辑时钟 vs 物理时钟
- Lamport Timestamp / Vector Clock

**问题**: 客户端时钟可能不准确（用户手动修改时间），导致消息顺序错乱

**解决方案**: 服务端单调递增序列号（sequence） + 混合排序策略

```typescript
// services/messageOrderManager.ts

class MessageOrderManager {
  /**
   * 🔥 面试重点: 消息排序的核心规则
   *
   * 场景划分:
   * 1. 已确认消息: 使用服务器sequence（绝对可靠，单调递增）
   * 2. 待发送消息: 使用localTimestamp（乐观UI显示）
   *
   * 排序策略:
   * - 所有待发送消息排在前面（按localTimestamp）
   * - 所有已确认消息排在后面（按sequence）
   * - 确保已发送成功的消息不会被未发送消息"插队"
   */
  sortMessages(messages: Message[]): Message[] {
    return messages.sort((a, b) => {
      const aHasSeq = a.sequence !== undefined;
      const bHasSeq = b.sequence !== undefined;

      // 情况1: 都有sequence，使用sequence排序
      if (aHasSeq && bHasSeq) {
        return a.sequence! - b.sequence!;
      }

      // 情况2: 都没有sequence，使用localTimestamp排序
      if (!aHasSeq && !bHasSeq) {
        return a.localTimestamp - b.localTimestamp;
      }

      // 🔥 修复: 情况3: 一个有sequence一个没有
      // 策略: 比较待发送消息的localTimestamp和已确认消息的timestamp
      // 如果待发送消息的时间更晚，则排在后面（符合用户预期）
      if (aHasSeq && !bHasSeq) {
        // a已确认，b待发送
        return (a.timestamp || a.localTimestamp) - b.localTimestamp;
      } else {
        // b已确认，a待发送
        return a.localTimestamp - (b.timestamp || b.localTimestamp);
      }
    });
  }

  /**
   * 插入消息到有序列表 (二分查找插入位置)
   */
  insertMessage(message: Message, messageList: Message[]): Message[] {
    const index = this.findInsertPosition(message, messageList);
    messageList.splice(index, 0, message);
    return messageList;
  }

  private findInsertPosition(message: Message, list: Message[]): number {
    let left = 0, right = list.length;

    while (left < right) {
      const mid = Math.floor((left + right) / 2);
      const comparison = this.compareMessages(list[mid], message);

      if (comparison < 0) {
        left = mid + 1;
      } else {
        right = mid;
      }
    }

    return left;
  }

  /**
   * 比较两条消息的顺序（与sortMessages保持一致）
   * 返回值: <0 表示a在前, >0 表示a在后, =0 表示相等
   */
  private compareMessages(a: Message, b: Message): number {
    const aHasSeq = a.sequence !== undefined;
    const bHasSeq = b.sequence !== undefined;

    if (aHasSeq && bHasSeq) {
      return a.sequence! - b.sequence!;
    }

    if (!aHasSeq && !bHasSeq) {
      return a.localTimestamp - b.localTimestamp;
    }

    // 混合比较
    if (aHasSeq && !bHasSeq) {
      return (a.timestamp || a.localTimestamp) - b.localTimestamp;
    } else {
      return a.localTimestamp - (b.timestamp || b.localTimestamp);
    }
  }

  /**
   * 🔥 检测消息缺失 (通过sequence)
   */
  detectMissingMessages(messages: Message[]): number[] {
    const missing: number[] = [];
    const messagesWithSeq = messages.filter(m => m.sequence !== undefined);

    if (messagesWithSeq.length < 2) return missing;

    // 按sequence排序
    messagesWithSeq.sort((a, b) => a.sequence! - b.sequence!);

    for (let i = 1; i < messagesWithSeq.length; i++) {
      const expectedSeq = messagesWithSeq[i - 1].sequence! + 1;
      const actualSeq = messagesWithSeq[i].sequence!;

      // 发现sequence不连续，说明有消息缺失
      if (actualSeq > expectedSeq) {
        for (let seq = expectedSeq; seq < actualSeq; seq++) {
          missing.push(seq);
        }
      }
    }

    return missing;
  }

  /**
   * 请求补发缺失的消息
   */
  requestMissingMessages(conversationId: string, missingSequences: number[]) {
    if (missingSequences.length === 0) return;

    console.warn(`⚠️ 检测到${missingSequences.length}条消息缺失，请求补发`);

    socketService.emit('request_missing_messages', {
      conversationId,
      sequences: missingSequences,
    });
  }
}

export const messageOrderManager = new MessageOrderManager();
```

### 4.3 消息队列与持久化 ⭐ (修复消息丢失问题)

```typescript
// services/messageQueue.ts

class MessageQueue {
  private readonly QUEUE_STORAGE_KEY = 'im_send_queue';
  private readonly PENDING_STORAGE_KEY = 'im_pending_queue';

  private sendQueue: Message[] = [];
  private pendingQueue: Map<string, Message> = new Map();
  private failedQueue: Message[] = [];
  private ackTimeouts: Map<string, NodeJS.Timeout> = new Map();

  constructor(private socketService: SocketService) {
    // 🔥 启动时恢复队列
    this.restoreQueues();

    // 🔥 定期持久化队列 (每5秒)
    setInterval(() => this.persistQueues(), 5000);

    // 🔥 页面关闭时立即持久化
    window.addEventListener('beforeunload', () => this.persistQueues());
  }

  // 添加消息到发送队列
  enqueue(message: Message) {
    this.sendQueue.push(message);
    this.persistQueues(); // 立即持久化
    this.process();
  }

  // 处理队列
  async process() {
    if (!this.socketService.isConnected()) {
      console.log('⏸️ 连接未建立，等待连接');
      return;
    }

    while (this.sendQueue.length > 0) {
      const message = this.sendQueue.shift()!;

      try {
        await this.sendMessage(message);

        // 加入待确认队列
        this.pendingQueue.set(message.id, message);
        this.persistQueues();

        // 设置ACK超时 (10秒)
        this.setAckTimeout(message.id, 10000);

      } catch (error) {
        console.error('❌ 发送消息失败:', error);
        this.handleSendFailed(message, error);
      }
    }
  }

  private async sendMessage(message: Message): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socketService.emit('send_message', message, (response: any) => {
        if (response.success) {
          resolve();
        } else {
          reject(response.error);
        }
      });
    });
  }

  // 处理ACK确认
  handleAck(messageId: string, serverId: string, timestamp: number, sequence: number) {
    const message = this.pendingQueue.get(messageId);

    if (!message) {
      console.warn(`⚠️ 收到未知消息的ACK: ${messageId}`);
      return;
    }

    console.log(`✅ 消息ACK确认: ${messageId} -> ${serverId}`);

    // 更新消息信息
    message.serverId = serverId;
    message.timestamp = timestamp;
    message.sequence = sequence;
    message.status = MessageStatus.SENT;

    // 从待确认队列移除
    this.pendingQueue.delete(messageId);
    this.clearAckTimeout(messageId);
    this.persistQueues();

    // 更新Store
    useMessageStore.getState().updateMessage(messageId, {
      serverId,
      timestamp,
      sequence,
      status: MessageStatus.SENT,
    });

    // 持久化到IndexedDB
    storageService.saveMessage(message);

    // 🔥 如果是Leader，广播给其他标签页
    if (tabCoordinator.getIsLeader()) {
      tabCoordinator.broadcast({
        type: 'MESSAGE_STATUS_UPDATE',
        data: { messageId, updates: { serverId, timestamp, sequence, status: MessageStatus.SENT } },
      });
    }
  }

  // ACK超时处理
  private setAckTimeout(messageId: string, timeout: number) {
    const timer = setTimeout(() => {
      console.warn(`⏰ 消息ACK超时: ${messageId}`);

      const message = this.pendingQueue.get(messageId);
      if (message) {
        this.pendingQueue.delete(messageId);
        this.handleSendFailed(message, new Error('ACK timeout'));
      }
    }, timeout);

    this.ackTimeouts.set(messageId, timer);
  }

  private clearAckTimeout(messageId: string) {
    const timer = this.ackTimeouts.get(messageId);
    if (timer) {
      clearTimeout(timer);
      this.ackTimeouts.delete(messageId);
    }
  }

  // 处理发送失败
  private handleSendFailed(message: Message, error: any) {
    message.retryCount++;

    if (message.retryCount < 3) {
      // 重试: 延迟后重新加入队列
      const retryDelay = Math.pow(2, message.retryCount) * 1000;
      console.log(`🔄 消息将在${retryDelay}ms后重试 (${message.retryCount}/3)`);

      setTimeout(() => {
        this.sendQueue.unshift(message); // 加入队列头部 (优先发送)
        this.persistQueues();
        this.process();
      }, retryDelay);

    } else {
      // 失败: 标记为失败状态
      console.error(`❌ 消息发送失败 (已重试3次): ${message.id}`);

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

  // 手动重试失败的消息
  retry(messageId: string) {
    const index = this.failedQueue.findIndex(m => m.id === messageId);

    if (index !== -1) {
      const message = this.failedQueue.splice(index, 1)[0];
      message.retryCount = 0;
      message.status = MessageStatus.SENDING;

      console.log(`🔄 手动重试消息: ${messageId}`);

      this.enqueue(message);
    }
  }

  // 🔥 持久化队列到LocalStorage
  private persistQueues() {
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

  // 🔥 启动时恢复队列
  private restoreQueues() {
    try {
      // 恢复sendQueue
      const sendQueueData = localStorage.getItem(this.QUEUE_STORAGE_KEY);
      if (sendQueueData) {
        const { sendQueue, failedQueue, timestamp } = JSON.parse(sendQueueData);

        // 检查数据是否过期 (超过1小时视为过期)
        if (Date.now() - timestamp < 3600000) {
          this.sendQueue = sendQueue || [];
          this.failedQueue = failedQueue || [];
          console.log(`✅ 恢复发送队列: ${this.sendQueue.length}条待发送, ${this.failedQueue.length}条失败`);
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
          // 待确认的消息重新加入sendQueue (重连后会查询状态)
          const messages: Message[] = pendingQueue || [];
          messages.forEach((msg: Message) => {
            msg.status = MessageStatus.SENDING;
            msg.isRetransmit = true;
            this.sendQueue.push(msg);
          });

          console.log(`✅ 恢复待确认队列: ${messages.length}条`);

          // 清空pendingQueue缓存 (重连后会重新处理)
          localStorage.removeItem(this.PENDING_STORAGE_KEY);
        }
      }

    } catch (error) {
      console.error('❌ 队列恢复失败:', error);
      localStorage.removeItem(this.QUEUE_STORAGE_KEY);
      localStorage.removeItem(this.PENDING_STORAGE_KEY);
    }
  }
}
```

### 4.4 消息去重 (优化为LRU Cache)

```typescript
// services/messageDeduplicator.ts
import LRU from 'lru-cache';

class MessageDeduplicator {
  private cache: LRU<string, boolean>;

  constructor() {
    this.cache = new LRU<string, boolean>({
      max: 10000,           // 最多缓存10000条消息ID
      maxAge: 3600000,      // 1小时后自动过期
    });
  }

  isDuplicate(messageId: string): boolean {
    return this.cache.has(messageId);
  }

  markAsReceived(messageId: string) {
    this.cache.set(messageId, true);
  }

  clear() {
    this.cache.reset();
  }
}

export const messageDeduplicator = new MessageDeduplicator();
```

### 4.5 离线消息同步 (完善版) ⭐

```typescript
// services/offlineMessageSync.ts

class OfflineMessageSync {
  private readonly BATCH_SIZE = 100;           // 每批100条
  private readonly MAX_SYNC_MESSAGES = 5000;   // 最多同步5000条
  private readonly SYNC_TIMEOUT = 30000;       // 单批超时30秒

  private isSyncing = false;
  private syncProgress = 0;

  async sync() {
    if (this.isSyncing) {
      console.log('⏸️ 同步已在进行中');
      return;
    }

    this.isSyncing = true;
    this.syncProgress = 0;

    try {
      const lastSyncTime = await this.getLastSyncTime();

      console.log(`🔄 开始同步离线消息 (lastSyncTime: ${new Date(lastSyncTime).toLocaleString()})`);

      // 1. 先查询离线消息总数
      const { total } = await this.queryOfflineCount(lastSyncTime);

      console.log(`📊 离线消息总数: ${total}条`);

      if (total === 0) {
        console.log('✅ 没有离线消息');
        this.isSyncing = false;
        return;
      }

      // 2. 根据总数决定策略
      if (total > this.MAX_SYNC_MESSAGES) {
        // 超过5000条，只同步最近的5000条，放弃旧消息
        console.warn(`⚠️ 离线消息过多(${total}条)，仅同步最近${this.MAX_SYNC_MESSAGES}条`);
        await this.syncRecentMessages(this.MAX_SYNC_MESSAGES);

        // 显示提示
        this.showNotification(
          `您有${total}条离线消息，已加载最近的${this.MAX_SYNC_MESSAGES}条`
        );

      } else {
        // 正常情况，分批同步所有消息
        await this.syncAllMessages(total, lastSyncTime);
      }

      // 3. 更新同步时间
      await this.setLastSyncTime(Date.now());

      console.log('✅ 离线消息同步完成');

    } catch (error) {
      console.error('❌ 离线消息同步失败:', error);

    } finally {
      this.isSyncing = false;
      this.syncProgress = 0;
    }
  }

  // 🔥 面试重点: Promise超时控制（避免内存泄漏）
  private queryOfflineCount(lastSyncTime: number): Promise<{ total: number }> {
    return new Promise((resolve, reject) => {
      let settled = false;

      // 设置超时定时器
      const timeoutId = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('查询超时'));
        }
      }, this.SYNC_TIMEOUT);

      socketService.emit(
        'query_offline_count',
        { lastSyncTime },
        (response: { total: number }) => {
          if (!settled) {
            settled = true;
            clearTimeout(timeoutId); // 🔥 修复: 清除超时定时器
            resolve(response);
          }
        }
      );
    });
  }

  // 分批同步所有消息
  private async syncAllMessages(total: number, lastSyncTime: number) {
    let synced = 0;
    let offset = 0;

    // 显示同步进度UI
    useUIStore.getState().setSyncProgress({ show: true, progress: 0, total });

    while (synced < total) {
      const batch = await this.fetchBatch(lastSyncTime, offset, this.BATCH_SIZE);

      if (batch.length === 0) break;

      // 批量处理消息
      await this.processBatch(batch);

      synced += batch.length;
      offset += this.BATCH_SIZE;
      this.syncProgress = (synced / total) * 100;

      // 更新进度
      useUIStore.getState().setSyncProgress({
        show: true,
        progress: this.syncProgress,
        total,
        synced,
      });

      console.log(`📥 同步进度: ${synced}/${total} (${this.syncProgress.toFixed(1)}%)`);

      // 🔥 避免阻塞UI，每批之间暂停100ms
      await this.sleep(100);
    }

    // 隐藏进度UI
    useUIStore.getState().setSyncProgress({ show: false, progress: 0, total: 0 });
  }

  // 只同步最近N条消息
  private async syncRecentMessages(limit: number) {
    const messages = await this.fetchRecentMessages(limit);
    await this.processBatch(messages);
  }

  // 拉取一批消息（带超时控制）
  private fetchBatch(
    lastSyncTime: number,
    offset: number,
    limit: number
  ): Promise<Message[]> {
    return new Promise((resolve, reject) => {
      let settled = false;

      const timeoutId = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('拉取超时'));
        }
      }, this.SYNC_TIMEOUT);

      socketService.emit(
        'fetch_offline_messages',
        { lastSyncTime, offset, limit },
        (response: { messages: Message[] }) => {
          if (!settled) {
            settled = true;
            clearTimeout(timeoutId);
            resolve(response.messages);
          }
        }
      );
    });
  }

  // 拉取最近N条消息（带超时控制）
  private fetchRecentMessages(limit: number): Promise<Message[]> {
    return new Promise((resolve, reject) => {
      let settled = false;

      const timeoutId = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('拉取超时'));
        }
      }, this.SYNC_TIMEOUT);

      socketService.emit(
        'fetch_recent_messages',
        { limit },
        (response: { messages: Message[] }) => {
          if (!settled) {
            settled = true;
            clearTimeout(timeoutId);
            resolve(response.messages);
          }
        }
      );
    });
  }

  // 处理一批消息
  private async processBatch(messages: Message[]) {
    if (messages.length === 0) return;

    // 1. 批量写入IndexedDB
    await storageService.batchSaveMessages(messages);

    // 2. 更新Store (只更新当前会话的消息到内存)
    const currentConversationId = useConversationStore.getState().currentConversationId;

    messages.forEach((msg) => {
      // 去重
      if (messageDeduplicator.isDuplicate(msg.serverId!)) {
        return;
      }
      messageDeduplicator.markAsReceived(msg.serverId!);

      // 只有当前会话的消息才加入Store
      if (msg.conversationId === currentConversationId) {
        useMessageStore.getState().addMessage(msg.conversationId, msg);
      }
    });

    // 3. 更新会话列表 (最后一条消息、未读数、时间戳)
    this.updateConversations(messages);
  }

  // 更新会话列表
  private updateConversations(messages: Message[]) {
    // 按会话分组
    const conversationMap = new Map<string, Message[]>();

    messages.forEach((msg) => {
      if (!conversationMap.has(msg.conversationId)) {
        conversationMap.set(msg.conversationId, []);
      }
      conversationMap.get(msg.conversationId)!.push(msg);
    });

    // 更新每个会话
    conversationMap.forEach((msgs, conversationId) => {
      // 按时间戳排序，获取最新一条消息
      const sortedMsgs = messageOrderManager.sortMessages(msgs);
      const lastMessage = sortedMsgs[sortedMsgs.length - 1];

      // 计算新增未读数
      const currentUserId = useUserStore.getState().currentUser?.id;
      const newUnreadCount = msgs.filter(m => m.senderId !== currentUserId).length;

      // 🔥 修复: 运算符优先级bug
      // 错误: ?.unreadCount || 0 + newUnreadCount  => ?.unreadCount || (0 + newUnreadCount)
      // 正确: (?.unreadCount || 0) + newUnreadCount
      const conversation = useConversationStore.getState().conversations.find(c => c.id === conversationId);
      const currentUnreadCount = conversation?.unreadCount || 0;

      // 更新会话
      useConversationStore.getState().updateConversation(conversationId, {
        lastMessage,
        timestamp: lastMessage.timestamp!,
        unreadCount: currentUnreadCount + newUnreadCount,
      });
    });
  }

  // 获取/设置最后同步时间
  private async getLastSyncTime(): Promise<number> {
    const time = localStorage.getItem('im_last_sync_time');
    return time ? parseInt(time, 10) : Date.now() - 7 * 24 * 3600 * 1000; // 默认7天前
  }

  private async setLastSyncTime(timestamp: number) {
    localStorage.setItem('im_last_sync_time', timestamp.toString());
  }

  private showNotification(message: string) {
    // 显示Toast通知
    useUIStore.getState().showToast({
      type: 'info',
      message,
      duration: 5000,
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export const offlineMessageSync = new OfflineMessageSync();
```

---

## 5. 认证与Token管理 ⭐ (新增)

```typescript
// services/authManager.ts

interface TokenData {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;      // 秒数，如7200 (2小时)
  tokenType: string;
}

class AuthManager {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private tokenExpireTime: number | null = null;
  private refreshTimer: NodeJS.Timeout | null = null;

  constructor() {
    // 从localStorage恢复Token
    this.restoreTokens();

    // 启动定时检查
    this.startTokenCheckTimer();
  }

  // 🔥 获取有效Token (自动刷新)
  async getValidToken(): Promise<string> {
    // 如果没有Token，抛出错误
    if (!this.accessToken) {
      throw new Error('未登录');
    }

    // 如果Token即将过期 (提前5分钟刷新)
    if (this.tokenExpireTime && Date.now() > this.tokenExpireTime - 300000) {
      console.log('🔄 Token即将过期，自动刷新');
      await this.refreshAccessToken();
    }

    return this.accessToken;
  }

  // 设置Token (登录后调用)
  setTokens(tokenData: TokenData) {
    this.accessToken = tokenData.accessToken;
    this.refreshToken = tokenData.refreshToken;
    this.tokenExpireTime = Date.now() + tokenData.expiresIn * 1000;

    // 持久化到localStorage
    this.persistTokens();

    console.log(`✅ Token已设置，过期时间: ${new Date(this.tokenExpireTime).toLocaleString()}`);

    // 更新Socket连接的Token
    if (socketService.isConnected()) {
      socketService.updateToken(this.accessToken);
    }
  }

  // 🔥 刷新AccessToken
  async refreshAccessToken(): Promise<void> {
    if (!this.refreshToken) {
      throw new Error('缺少RefreshToken');
    }

    try {
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });

      if (!response.ok) {
        throw new Error('Token刷新失败');
      }

      const tokenData: TokenData = await response.json();

      // 更新Token
      this.setTokens(tokenData);

      console.log('✅ Token刷新成功');

    } catch (error) {
      console.error('❌ Token刷新失败:', error);

      // 刷新失败，清除认证信息并跳转登录页
      this.handleAuthFailed();
    }
  }

  // 认证失败处理
  private handleAuthFailed() {
    console.error('❌ 认证失败，清除Token并跳转登录');

    // 清除Token
    this.clearTokens();

    // 断开Socket连接
    socketService.disconnect();

    // 跳转登录页
    window.location.href = '/login';
  }

  // 清除Token (登出时调用)
  clearTokens() {
    this.accessToken = null;
    this.refreshToken = null;
    this.tokenExpireTime = null;

    localStorage.removeItem('im_access_token');
    localStorage.removeItem('im_refresh_token');
    localStorage.removeItem('im_token_expire_time');

    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
    }

    console.log('✅ Token已清除');
  }

  // 持久化Token
  private persistTokens() {
    if (!this.accessToken || !this.refreshToken || !this.tokenExpireTime) return;

    localStorage.setItem('im_access_token', this.accessToken);
    localStorage.setItem('im_refresh_token', this.refreshToken);
    localStorage.setItem('im_token_expire_time', this.tokenExpireTime.toString());
  }

  // 🔥 面试重点: Token恢复与自动刷新
  private restoreTokens() {
    const accessToken = localStorage.getItem('im_access_token');
    const refreshToken = localStorage.getItem('im_refresh_token');
    const expireTime = localStorage.getItem('im_token_expire_time');

    if (accessToken && refreshToken && expireTime) {
      this.accessToken = accessToken;
      this.refreshToken = refreshToken;
      this.tokenExpireTime = parseInt(expireTime, 10);

      // 🔥 修复: AccessToken过期时应尝试刷新，而不是直接清除
      if (Date.now() > this.tokenExpireTime) {
        console.log('⚠️ AccessToken已过期，尝试使用RefreshToken刷新');

        // 异步刷新Token
        this.refreshAccessToken()
          .then(() => {
            console.log('✅ Token自动刷新成功');
          })
          .catch((error) => {
            console.error('❌ Token自动刷新失败，需要重新登录', error);
            this.clearTokens();
            // 跳转登录页
            window.location.href = '/login';
          });
      } else {
        console.log('✅ Token已恢复');
      }
    }
  }

  // 定时检查Token
  private startTokenCheckTimer() {
    // 每分钟检查一次
    this.refreshTimer = setInterval(() => {
      if (this.tokenExpireTime && Date.now() > this.tokenExpireTime - 300000) {
        console.log('⏰ Token即将过期，主动刷新');
        this.refreshAccessToken().catch(err => {
          console.error('定时刷新Token失败:', err);
        });
      }
    }, 60000);
  }

  // 公共方法
  getAccessToken(): string | null {
    return this.accessToken;
  }

  isAuthenticated(): boolean {
    return this.accessToken !== null && this.tokenExpireTime !== null && Date.now() < this.tokenExpireTime;
  }
}

export const authManager = new AuthManager();
```

---

## 6. 文件上传服务 ⭐ (新增)

```typescript
// services/fileUploadService.ts

interface UploadProgress {
  fileId: string;
  filename: string;
  progress: number;      // 0-100
  uploaded: number;      // 已上传字节数
  total: number;         // 总字节数
  speed: number;         // 上传速度 (bytes/s)
}

class FileUploadService {
  private readonly CHUNK_SIZE = 1024 * 1024; // 1MB分片
  private uploadingFiles = new Map<string, UploadProgress>();

  /**
   * 🔥 上传文件 (支持断点续传)
   */
  async uploadFile(
    file: File,
    conversationId: string,
    onProgress?: (progress: UploadProgress) => void
  ): Promise<string> {
    const fileId = this.generateFileId();

    // 计算文件hash (用于去重和断点续传)
    const fileHash = await this.calculateFileHash(file);

    console.log(`📤 开始上传文件: ${file.name} (hash: ${fileHash})`);

    // 查询已上传的分片
    const uploadedChunks = await this.queryUploadedChunks(fileHash);

    console.log(`✅ 文件已上传${uploadedChunks.length}个分片`);

    // 分片上传
    const totalChunks = Math.ceil(file.size / this.CHUNK_SIZE);
    let uploadedCount = uploadedChunks.length;

    const startTime = Date.now();

    for (let i = 0; i < totalChunks; i++) {
      // 跳过已上传的分片
      if (uploadedChunks.includes(i)) {
        continue;
      }

      const start = i * this.CHUNK_SIZE;
      const end = Math.min(start + this.CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);

      // 上传分片
      await this.uploadChunk(fileHash, i, chunk);

      uploadedCount++;

      // 计算进度
      const progress = (uploadedCount / totalChunks) * 100;
      const uploaded = uploadedCount * this.CHUNK_SIZE;
      const elapsed = (Date.now() - startTime) / 1000;
      const speed = uploaded / elapsed;

      const progressData: UploadProgress = {
        fileId,
        filename: file.name,
        progress,
        uploaded,
        total: file.size,
        speed,
      };

      this.uploadingFiles.set(fileId, progressData);

      // 回调进度
      onProgress?.(progressData);

      console.log(`📤 上传进度: ${progress.toFixed(1)}% (${this.formatBytes(uploaded)}/${this.formatBytes(file.size)}) - ${this.formatBytes(speed)}/s`);
    }

    // 合并分片
    const fileUrl = await this.mergeChunks(fileHash, file.name, file.type);

    console.log(`✅ 文件上传完成: ${fileUrl}`);

    // 清除进度
    this.uploadingFiles.delete(fileId);

    return fileUrl;
  }

  /**
   * 🔥 面试重点: 大文件hash计算优化（增量hash vs 采样hash）
   *
   * 方案对比:
   * 1. 全文件hash: 精确但慢，大文件耗时长
   * 2. 采样hash: 快速但可能冲突，适合去重和断点续传
   *
   * 采样策略: 首尾 + 中间固定位置 + 文件大小
   */
  private async calculateFileHash(file: File): Promise<string> {
    const samples: Blob[] = [];
    const CHUNK_1MB = 1024 * 1024;

    // 🔥 修复: 处理小文件情况
    if (file.size <= CHUNK_1MB * 2) {
      // 小于2MB，直接计算全文件hash
      const arrayBuffer = await file.arrayBuffer();
      const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
      return this.bufferToHex(hashBuffer);
    }

    // 采样策略:
    // 1. 首部1MB
    samples.push(file.slice(0, CHUNK_1MB));

    // 2. 尾部1MB
    samples.push(file.slice(file.size - CHUNK_1MB, file.size));

    // 3. 中间采样（每隔一定间隔取1KB，避免越界）
    const interval = Math.floor(file.size / 10);
    for (let i = 1; i < 10; i++) {
      const offset = Math.min(interval * i, file.size - 1024); // 🔥 修复: 防止越界
      const end = Math.min(offset + 1024, file.size);
      samples.push(file.slice(offset, end));
    }

    // 4. 包含文件大小和名称信息（避免不同文件hash冲突）
    const metaInfo = `${file.name}_${file.size}_${file.lastModified}`;
    samples.push(new Blob([metaInfo]));

    // 合并采样数据并计算hash
    const blob = new Blob(samples);
    const arrayBuffer = await blob.arrayBuffer();
    const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);

    return this.bufferToHex(hashBuffer);
  }

  private bufferToHex(buffer: ArrayBuffer): string {
    const hashArray = Array.from(new Uint8Array(buffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  /**
   * 查询已上传的分片
   */
  private async queryUploadedChunks(fileHash: string): Promise<number[]> {
    try {
      const response = await fetch(`/api/upload/chunks?hash=${fileHash}`);
      const { chunks } = await response.json();
      return chunks || [];
    } catch (error) {
      console.error('查询已上传分片失败:', error);
      return [];
    }
  }

  /**
   * 上传单个分片
   */
  private async uploadChunk(
    fileHash: string,
    chunkIndex: number,
    chunk: Blob
  ): Promise<void> {
    const formData = new FormData();
    formData.append('hash', fileHash);
    formData.append('index', chunkIndex.toString());
    formData.append('chunk', chunk);

    const response = await fetch('/api/upload/chunk', {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`分片${chunkIndex}上传失败`);
    }
  }

  /**
   * 合并分片
   */
  private async mergeChunks(fileHash: string, filename: string, mimeType: string): Promise<string> {
    const response = await fetch('/api/upload/merge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hash: fileHash, filename, mimeType }),
    });

    const { url } = await response.json();
    return url;
  }

  /**
   * 取消上传
   */
  cancelUpload(fileId: string) {
    this.uploadingFiles.delete(fileId);
    // TODO: 通知服务器取消上传
  }

  /**
   * 获取上传进度
   */
  getUploadProgress(fileId: string): UploadProgress | undefined {
    return this.uploadingFiles.get(fileId);
  }

  private generateFileId(): string {
    return `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private formatBytes(bytes: number): string {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
    if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  }
}

export const fileUploadService = new FileUploadService();
```

---

## 7. 已读回执管理 ⭐ (新增)

```typescript
// services/readReceiptManager.ts

class ReadReceiptManager {
  private pendingReadMessages = new Set<string>();
  private debounceTimer: NodeJS.Timeout | null = null;
  private readonly DEBOUNCE_DELAY = 500; // 500ms防抖

  /**
   * 🔥 标记消息为已读 (防抖+批量)
   */
  markAsRead(messageId: string, conversationId: string) {
    this.pendingReadMessages.add(messageId);

    // 防抖: 500ms内的已读操作合并
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.debounceTimer = setTimeout(() => {
      this.flushReadReceipts(conversationId);
    }, this.DEBOUNCE_DELAY);
  }

  /**
   * 批量发送已读回执
   */
  private flushReadReceipts(conversationId: string) {
    if (this.pendingReadMessages.size === 0) return;

    const messageIds = Array.from(this.pendingReadMessages);

    console.log(`📧 批量发送${messageIds.length}条已读回执`);

    // 🔥 发送批量已读事件
    socketService.emit('messages_read_batch', {
      conversationId,
      messageIds,
      timestamp: Date.now(),
    });

    // 更新本地状态
    messageIds.forEach(messageId => {
      useMessageStore.getState().updateMessage(messageId, {
        status: MessageStatus.READ,
      });
    });

    // 清空待发送列表
    this.pendingReadMessages.clear();
    this.debounceTimer = null;
  }

  /**
   * 立即发送已读回执 (页面失焦时调用)
   */
  flushImmediately(conversationId: string) {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }

    this.flushReadReceipts(conversationId);
  }

  /**
   * 清空待发送队列
   */
  clear() {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
    }

    this.pendingReadMessages.clear();
  }
}

export const readReceiptManager = new ReadReceiptManager();
```

---

## 8. Zustand Store 设计 (完善版)

### 8.1 Connection Store (with persist)

```typescript
// stores/connectionStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface ConnectionStore {
  // State
  state: ConnectionState;
  isConnected: boolean;
  reconnectAttempts: number;
  lastConnectedTime: number | null;
  error: Error | null;

  // Actions
  setConnectionState: (state: ConnectionState) => void;
  setReconnectAttempts: (attempts: number) => void;
  setError: (error: Error | null) => void;
  reset: () => void;
}

export const useConnectionStore = create<ConnectionStore>()(
  persist(
    (set) => ({
      state: ConnectionState.DISCONNECTED,
      isConnected: false,
      reconnectAttempts: 0,
      lastConnectedTime: null,
      error: null,

      setConnectionState: (state) =>
        set({
          state,
          isConnected: state === ConnectionState.CONNECTED,
          lastConnectedTime: state === ConnectionState.CONNECTED ? Date.now() : null,
        }),

      setReconnectAttempts: (attempts) =>
        set({ reconnectAttempts: attempts }),

      setError: (error) =>
        set({ error }),

      reset: () =>
        set({
          state: ConnectionState.DISCONNECTED,
          isConnected: false,
          reconnectAttempts: 0,
          lastConnectedTime: null,
          error: null,
        }),
    }),
    {
      name: 'connection-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        // 只持久化lastConnectedTime
        lastConnectedTime: state.lastConnectedTime,
      }),
    }
  )
);
```

### 8.2 Message Store (优化版)

```typescript
// stores/messageStore.ts
import { create } from 'zustand';

interface MessageStore {
  // State
  messages: Record<string, Message[]>; // key: conversationId

  // Actions
  addMessage: (conversationId: string, message: Message) => void;
  updateMessage: (messageId: string, updates: Partial<Message>) => void;
  deleteMessage: (conversationId: string, messageId: string) => void;
  setMessages: (conversationId: string, messages: Message[]) => void;
  clearMessages: (conversationId: string) => void;

  // Selectors
  getMessagesByConversation: (conversationId: string) => Message[];
}

export const useMessageStore = create<MessageStore>((set, get) => ({
  messages: {},

  addMessage: (conversationId, message) =>
    set((state) => {
      const conversationMessages = state.messages[conversationId] || [];

      // 防止重复添加
      if (conversationMessages.some(m => m.id === message.id)) {
        return state;
      }

      // 🔥 使用messageOrderManager插入到正确位置
      const newMessages = [...conversationMessages];
      messageOrderManager.insertMessage(message, newMessages);

      return {
        messages: {
          ...state.messages,
          [conversationId]: newMessages,
        },
      };
    }),

  updateMessage: (messageId, updates) =>
    set((state) => {
      const newMessages = { ...state.messages };

      for (const conversationId in newMessages) {
        const index = newMessages[conversationId].findIndex(
          (m) => m.id === messageId || m.serverId === messageId
        );

        if (index !== -1) {
          newMessages[conversationId][index] = {
            ...newMessages[conversationId][index],
            ...updates,
          };
          break;
        }
      }

      return { messages: newMessages };
    }),

  deleteMessage: (conversationId, messageId) =>
    set((state) => {
      const conversationMessages = state.messages[conversationId] || [];

      return {
        messages: {
          ...state.messages,
          [conversationId]: conversationMessages.filter(m => m.id !== messageId),
        },
      };
    }),

  setMessages: (conversationId, messages) =>
    set((state) => ({
      messages: {
        ...state.messages,
        [conversationId]: messageOrderManager.sortMessages(messages),
      },
    })),

  clearMessages: (conversationId) =>
    set((state) => {
      const newMessages = { ...state.messages };
      delete newMessages[conversationId];
      return { messages: newMessages };
    }),

  getMessagesByConversation: (conversationId) => {
    const state = get();
    return state.messages[conversationId] || [];
  },
}));
```

### 8.3 UI Store (新增)

```typescript
// stores/uiStore.ts
import { create } from 'zustand';

interface Toast {
  type: 'info' | 'success' | 'warning' | 'error';
  message: string;
  duration?: number;
}

interface SyncProgress {
  show: boolean;
  progress: number;
  total: number;
  synced?: number;
}

interface UIStore {
  // Toast通知
  toast: Toast | null;
  showToast: (toast: Toast) => void;
  hideToast: () => void;

  // 同步进度
  syncProgress: SyncProgress;
  setSyncProgress: (progress: SyncProgress) => void;

  // 全局Loading
  globalLoading: boolean;
  setGlobalLoading: (loading: boolean) => void;
}

export const useUIStore = create<UIStore>((set) => ({
  toast: null,
  showToast: (toast) => set({ toast }),
  hideToast: () => set({ toast: null }),

  syncProgress: { show: false, progress: 0, total: 0 },
  setSyncProgress: (syncProgress) => set({ syncProgress }),

  globalLoading: false,
  setGlobalLoading: (globalLoading) => set({ globalLoading }),
}));
```

---

## 9. React Hooks 设计

### 9.1 useMessages (完善版)

```typescript
// hooks/useMessages.ts
import { useCallback, useEffect } from 'react';

export function useMessages(conversationId: string) {
  const messages = useMessageStore((state) =>
    state.getMessagesByConversation(conversationId)
  );

  // 🔥 检测消息缺失并补发
  useEffect(() => {
    if (messages.length < 2) return;

    const missingSequences = messageOrderManager.detectMissingMessages(messages);

    if (missingSequences.length > 0) {
      messageOrderManager.requestMissingMessages(conversationId, missingSequences);
    }
  }, [messages, conversationId]);

  const sendMessage = useCallback(
    async (content: string, type: MessageType = MessageType.TEXT) => {
      const currentUser = useUserStore.getState().currentUser;

      if (!currentUser) {
        throw new Error('用户未登录');
      }

      const message: Message = {
        id: generateUUID(),
        conversationId,
        senderId: currentUser.id,
        receiverId: '', // 从会话中获取
        content,
        type,
        status: MessageStatus.SENDING,
        localTimestamp: Date.now(),
        retryCount: 0,
      };

      // 乐观更新UI
      useMessageStore.getState().addMessage(conversationId, message);

      // 发送消息 (通过MessageQueue)
      socketService.messageQueue.enqueue(message);
    },
    [conversationId]
  );

  const retryMessage = useCallback(
    (messageId: string) => {
      socketService.messageQueue.retry(messageId);
    },
    []
  );

  const loadMoreMessages = useCallback(async () => {
    if (messages.length === 0) return;

    const oldestMessage = messages[0];
    const beforeTimestamp = oldestMessage.timestamp || oldestMessage.localTimestamp;

    const olderMessages = await storageService.getMessagesByConversation(
      conversationId,
      50,
      beforeTimestamp
    );

    useMessageStore.getState().setMessages(conversationId, [
      ...olderMessages,
      ...messages,
    ]);
  }, [conversationId, messages]);

  return {
    messages,
    sendMessage,
    retryMessage,
    loadMoreMessages,
  };
}
```

### 9.2 useConnection (完善版)

```typescript
// hooks/useConnection.ts
import { useEffect, useCallback } from 'react';

export function useConnection() {
  const connectionState = useConnectionStore((state) => state.state);
  const isConnected = useConnectionStore((state) => state.isConnected);
  const error = useConnectionStore((state) => state.error);
  const reconnectAttempts = useConnectionStore((state) => state.reconnectAttempts);

  // 🔥 监听连接状态变化，显示提示
  useEffect(() => {
    switch (connectionState) {
      case ConnectionState.CONNECTED:
        useUIStore.getState().showToast({
          type: 'success',
          message: '已连接',
          duration: 2000,
        });
        break;

      case ConnectionState.RECONNECTING:
        useUIStore.getState().showToast({
          type: 'warning',
          message: `正在重连... (${reconnectAttempts}/10)`,
          duration: 3000,
        });
        break;

      case ConnectionState.FAILED:
        useUIStore.getState().showToast({
          type: 'error',
          message: '连接失败',
          duration: 5000,
        });
        break;
    }
  }, [connectionState, reconnectAttempts]);

  const connect = useCallback(async () => {
    try {
      const currentUser = useUserStore.getState().currentUser;
      const token = await authManager.getValidToken();

      if (!currentUser || !token) {
        throw new Error('认证信息缺失');
      }

      // 🔥 只有Leader标签页才建立连接
      if (!tabCoordinator.getIsLeader()) {
        console.log('👥 当前标签页是Follower，不建立连接');
        return;
      }

      await socketService.connect(currentUser.id, token);
    } catch (error) {
      console.error('连接失败:', error);
      throw error;
    }
  }, []);

  const disconnect = useCallback(() => {
    socketService.disconnect();
  }, []);

  return {
    connectionState,
    isConnected,
    error,
    reconnectAttempts,
    connect,
    disconnect,
  };
}
```

---

## 10. 项目目录结构 (完整版)

```
IM-learning/
├── public/
│   └── index.html
├── src/
│   ├── assets/
│   │   ├── images/
│   │   └── icons/
│   ├── components/
│   │   ├── common/                    # 通用组件
│   │   │   ├── Avatar/
│   │   │   ├── Button/
│   │   │   ├── Input/
│   │   │   ├── Loading/
│   │   │   ├── Toast/                 # Toast通知
│   │   │   └── ProgressBar/           # 进度条
│   │   ├── chat/                      # 聊天组件
│   │   │   ├── ChatList/
│   │   │   ├── ChatWindow/
│   │   │   ├── MessageList/           # (使用react-window)
│   │   │   ├── MessageItem/
│   │   │   ├── MessageInput/
│   │   │   ├── TypingIndicator/
│   │   │   ├── ConnectionStatus/
│   │   │   ├── SyncProgress/          # 离线消息同步进度
│   │   │   └── FileUploadProgress/    # 文件上传进度
│   │   └── layout/
│   │       ├── Header/
│   │       ├── Sidebar/
│   │       └── MainLayout/
│   ├── hooks/
│   │   ├── useConnection.ts
│   │   ├── useMessages.ts
│   │   ├── useConversations.ts
│   │   ├── useTypingIndicator.ts
│   │   ├── useOnlineStatus.ts
│   │   ├── useFileUpload.ts           # 🆕
│   │   └── useReadReceipt.ts          # 🆕
│   ├── stores/
│   │   ├── connectionStore.ts
│   │   ├── messageStore.ts
│   │   ├── conversationStore.ts
│   │   ├── userStore.ts
│   │   ├── uiStore.ts                 # 🆕
│   │   └── index.ts
│   ├── services/
│   │   ├── socketService.ts
│   │   ├── storageService.ts
│   │   ├── authManager.ts             # 🆕
│   │   ├── tabCoordinator.ts          # 🆕 多标签页协调
│   │   ├── connectionStateMachine.ts  # 🆕 连接状态机
│   │   ├── heartbeatManager.ts
│   │   ├── reconnectionManager.ts
│   │   ├── networkMonitor.ts
│   │   ├── messageQueue.ts
│   │   ├── messageOrderManager.ts     # 🆕 消息排序
│   │   ├── messageDeduplicator.ts     # 🆕 消息去重
│   │   ├── offlineMessageSync.ts      # 🆕 离线消息同步
│   │   ├── fileUploadService.ts       # 🆕 文件上传
│   │   ├── readReceiptManager.ts      # 🆕 已读回执
│   │   ├── errorHandler.ts
│   │   └── logger.ts                  # 🆕 日志系统
│   ├── types/
│   │   ├── message.ts
│   │   ├── conversation.ts
│   │   ├── user.ts
│   │   ├── connection.ts
│   │   └── auth.ts                    # 🆕
│   ├── utils/
│   │   ├── uuid.ts
│   │   ├── time.ts
│   │   ├── format.ts
│   │   ├── validator.ts
│   │   └── crypto.ts                  # 🆕 hash计算
│   ├── constants/
│   │   ├── events.ts
│   │   ├── config.ts
│   │   └── errors.ts
│   ├── mock/
│   │   ├── server.ts                  # Socket.io Mock Server
│   │   ├── handlers.ts
│   │   ├── mockData.ts
│   │   └── socketMock.ts
│   ├── pages/
│   │   ├── Login/
│   │   ├── Chat/
│   │   └── Settings/
│   ├── App.tsx
│   ├── main.tsx
│   └── vite-env.d.ts
├── tests/
│   ├── unit/
│   ├── integration/
│   └── e2e/
├── docs/
│   ├── DESIGN.md                      # 本文档
│   ├── DESIGN_REVIEW.md               # 评审报告
│   ├── API.md
│   └── DEVELOPMENT.md
├── .gitignore
├── package.json
├── tsconfig.json
├── vite.config.ts
└── README.md
```

---

## 11. 关键配置常量

```typescript
// constants/config.ts

export const SOCKET_CONFIG = {
  URL: 'http://localhost:3001',
  TRANSPORTS: ['websocket'],
  RECONNECTION: false,  // 手动控制重连
  TIMEOUT: 10000,       // 连接超时10秒
};

export const HEARTBEAT_CONFIG = {
  INTERVAL: 30000,      // 每30秒发送一次ping
  TIMEOUT: 10000,       // 10秒内必须收到pong
  MAX_MISSED: 2,        // 允许连续错过2次
};

export const RECONNECTION_CONFIG = {
  MAX_ATTEMPTS: 10,
  INITIAL_DELAY: 1000,
  MAX_DELAY: 30000,
  BACKOFF_MULTIPLIER: 2,
};

export const MESSAGE_QUEUE_CONFIG = {
  MAX_RETRY: 3,
  ACK_TIMEOUT: 10000,
  RETRY_DELAY_BASE: 1000,
};

export const OFFLINE_SYNC_CONFIG = {
  BATCH_SIZE: 100,
  MAX_MESSAGES: 5000,
  TIMEOUT: 30000,
};

export const FILE_UPLOAD_CONFIG = {
  CHUNK_SIZE: 1024 * 1024,  // 1MB
  MAX_FILE_SIZE: 100 * 1024 * 1024,  // 100MB
  SUPPORTED_TYPES: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ],
};

export const TAB_COORDINATOR_CONFIG = {
  LEADER_KEY: 'im_leader_tab',
  HEARTBEAT_INTERVAL: 5000,
  LEADER_TIMEOUT: 10000,
};
```

---

## 12. 实施路线图 (7周完整计划)

### Week 1: 基础架构 + Core Services
- [x] 初始化项目 (Vite + React + TypeScript)
- [x] 配置Tailwind CSS
- [x] 目录结构搭建
- [x] TypeScript类型定义
- [x] 实现authManager (Token管理)
- [x] 实现tabCoordinator (多标签页协调)
- [x] 实现connectionStateMachine (状态机)
- [x] 实现logger (日志系统)
- [x] Mock Server基础框架

### Week 2: 连接稳定性
- [ ] 实现SocketService
- [ ] 实现HeartbeatManager (修复后的心跳)
- [ ] 实现ReconnectionManager (with状态查询)
- [ ] 实现NetworkMonitor (完整版)
- [ ] 集成tabCoordinator到socketService
- [ ] 测试多标签页场景
- [ ] 测试网络切换场景

### Week 3: 消息可靠性
- [ ] 实现MessageQueue (with持久化)
- [ ] 实现messageOrderManager (sequence排序)
- [ ] 实现messageDeduplicator (LRU Cache)
- [ ] 实现offlineMessageSync (分批同步)
- [ ] 实现readReceiptManager (批量+防抖)
- [ ] 消息ACK机制完整实现
- [ ] 测试消息发送/接收/重试/恢复

### Week 4: 状态管理 + Hooks
- [ ] 完善所有Zustand Store
- [ ] 实现Store持久化
- [ ] 实现所有自定义Hooks
- [ ] Store与Service集成
- [ ] 单元测试: Store逻辑

### Week 5: UI组件开发
- [ ] 基础组件 (Button, Input, Avatar, Toast, ProgressBar)
- [ ] ChatList (会话列表)
- [ ] MessageList (虚拟滚动)
- [ ] MessageItem (各种消息类型)
- [ ] MessageInput
- [ ] ConnectionStatus
- [ ] SyncProgress
- [ ] FileUploadProgress

### Week 6: 高级功能
- [ ] 实现fileUploadService (断点续传)
- [ ] 图片压缩与预览
- [ ] 输入状态提示
- [ ] 在线状态管理
- [ ] 消息搜索
- [ ] 未读消息计数
- [ ] 会话置顶/免打扰

### Week 7: 测试与优化
- [ ] 单元测试覆盖率 >80%
- [ ] 集成测试 (端到端消息流程)
- [ ] 压力测试 (1000条消息、频繁重连)
- [ ] 性能优化 (虚拟滚动、React.memo)
- [ ] 错误边界
- [ ] 日志收集与上报
- [ ] 文档完善
- [ ] Demo录制

---

## 13. 测试清单

### 13.1 连接稳定性测试

- [ ] 正常连接建立
- [ ] 心跳超时触发重连
- [ ] 网络断开自动重连
- [ ] 网络切换 (WiFi ↔ 4G) 检测与重连
- [ ] 页面前后台切换
- [ ] 多标签页Leader选举
- [ ] Leader标签页关闭后Follower接管
- [ ] Token过期自动刷新
- [ ] Token刷新失败跳转登录
- [ ] 达到最大重连次数停止

### 13.2 消息可靠性测试

- [ ] 消息发送成功
- [ ] 消息发送失败自动重试
- [ ] 重试3次后标记失败
- [ ] 手动重试失败消息
- [ ] 断线期间消息入队
- [ ] 重连后自动发送队列消息
- [ ] 重连后查询待确认消息状态
- [ ] 消息去重 (接收重复消息)
- [ ] 消息顺序保证 (sequence排序)
- [ ] 消息缺失检测与补发
- [ ] 离线消息同步 (少量/大量)
- [ ] 离线消息同步进度显示
- [ ] 消息队列持久化
- [ ] 页面刷新后恢复队列

### 13.3 文件上传测试

- [ ] 小文件上传 (<1MB)
- [ ] 大文件分片上传 (>10MB)
- [ ] 上传进度显示
- [ ] 上传失败重试
- [ ] 断点续传
- [ ] 文件hash计算
- [ ] 文件去重

### 13.4 UI交互测试

- [ ] 会话列表排序
- [ ] 未读消息计数
- [ ] 输入状态提示
- [ ] 虚拟滚动性能
- [ ] 消息懒加载
- [ ] Toast通知显示
- [ ] 连接状态指示器

---

## 14. 总结与核心改进

### 14.1 本次修复的14个问题

| # | 问题 | 严重程度 | 修复方案 |
|---|------|---------|---------|
| 1 | 消息重复发送风险 | 🔴 P0 | 重连后查询消息状态，选择性重发 |
| 2 | 时钟不同步导致乱序 | 🔴 P0 | 强制使用服务器sequence排序 |
| 3 | 心跳超时配置错误 | 🔴 P0 | 修正配置和实现逻辑 |
| 4 | 大量离线消息性能问题 | 🔴 P0 | 分批同步 + 限制最大数量 + 进度显示 |
| 5 | 多标签页冲突 | 🔴 P0 | Leader选举机制 |
| 6 | 网络切换检测不到 | 🟡 P1 | 监听connection change + 定期ping测试 |
| 7 | 消息队列未持久化 | 🟡 P1 | localStorage持久化 + 页面刷新恢复 |
| 8 | Token过期处理不完整 | 🟡 P1 | 自动刷新 + 定时检查 |
| 9 | 文件上传缺乏进度 | 🟡 P1 | 分片上传 + 断点续传 + 进度回调 |
| 10 | 已读回执批量优化 | 🟡 P1 | 防抖500ms + 批量发送 |
| 11 | Zustand持久化 | 🔵 P2 | persist middleware |
| 12 | React错误边界 | 🔵 P2 | ErrorBoundary组件 |
| 13 | 输入状态防抖 | 🔵 P2 | debounce 1秒 |
| 14 | 消息去重优化 | 🔵 P2 | LRU Cache替代Set |

### 14.2 架构亮点

✅ **连接稳定性**
- 状态机管理连接状态，防止混乱
- 心跳机制 + 网络监听 + 定期ping测试
- 指数退避重连 + 重连后状态恢复
- 多标签页Leader选举，节省资源

✅ **消息可靠性**
- 服务器sequence保证绝对顺序
- 消息队列持久化，防止丢失
- 重连后智能恢复待确认消息
- 离线消息分批同步，支持大数据量
- LRU Cache去重，性能优异

✅ **用户体验**
- 乐观更新，即时反馈
- Toast通知，状态可视化
- 文件上传进度，断点续传
- 虚拟滚动，支持万级消息列表

✅ **安全性**
- Token自动刷新
- 认证失败自动跳转
- XSS防护 (DOMPurify)

✅ **可维护性**
- 清晰的分层架构
- TypeScript类型安全
- 完善的日志系统
- 丰富的单元测试

### 14.3 适用场景

本方案适用于:
- 即时通讯应用 (IM)
- 在线客服系统
- 实时协作工具
- 游戏聊天系统
- IoT设备消息推送

### 14.4 性能指标 (预期)

- 消息发送成功率: >99.9%
- 平均消息延迟: <100ms
- 重连成功率: >95%
- 消息去重准确率: 100%
- 消息顺序准确率: 100%
- 虚拟滚动FPS: >60fps (1万条消息)

---

---

## 15. 面试准备指南 🎓 (新增)

### 15.1 必须掌握的核心技术点

#### A. WebSocket 连接管理 ⭐⭐⭐
**必问指数**: ⭐⭐⭐⭐⭐

**关键点**:
1. **有限状态机（FSM）**: 5种状态 + 状态转换规则
2. **心跳机制**:
   - 为什么需要心跳？（TCP保活时间太长，无法及时发现连接断开）
   - 如何设计心跳参数？（30s ping + 10s timeout + 允许2次丢失）
   - 如何防止心跳风暴？（后台模式降低频率）
3. **重连策略**:
   - 指数退避算法：`delay = Math.min(2^n * 1000, 30000)`
   - 为什么需要最大延迟？（避免无限等待）
   - 重连时如何恢复状态？（查询待确认消息）

**面试问题**:
- Q: "WebSocket 如何知道连接已经断开？"
  - A: 三层检测：心跳超时 + online/offline事件 + 定期ping测试
- Q: "为什么不使用固定间隔重连？"
  - A: 服务器压力、避免雪崩效应
- Q: "重连成功后如何避免消息重复发送？"
  - A: 查询消息状态，服务端去重

#### B. 消息可靠性 ⭐⭐⭐
**必问指数**: ⭐⭐⭐⭐⭐

**关键点**:
1. **消息去重**: 客户端UUID + 服务端serverId
2. **消息排序**:
   - 问题：时钟不同步
   - 方案：服务端单调递增sequence（类似Lamport Clock）
3. **消息队列**: 持久化到LocalStorage，页面刷新恢复
4. **ACK机制**: 10s超时 + 最多重试3次

**面试问题**:
- Q: "如何保证消息不丢失？"
  - A: 三层保障（队列持久化 + ACK + 重连恢复）
- Q: "客户端时钟不准确怎么办？"
  - A: 使用服务端sequence排序
- Q: "如何避免消息重复？"
  - A: 双重ID去重 + LRU Cache

#### C. 多标签页协调 ⭐⭐
**必问指数**: ⭐⭐⭐⭐

**关键点**:
1. **为什么需要Leader选举？**: 节省连接 + 避免消息重复
2. **Web Locks API**: 原生分布式锁，无竞态条件
3. **降级方案**: LocalStorage + 心跳（存在轻微竞态风险）
4. **BroadcastChannel**: 标签页间通信

**面试问题**:
- Q: "多标签页通信有哪些方案？"
  - A: BroadcastChannel / SharedWorker / LocalStorage / postMessage
- Q: "如何防止多个标签页同时成为Leader？"
  - A: Web Locks API（优先）或LocalStorage + 时间戳判断
- Q: "Leader标签页关闭后怎么办？"
  - A: Locks API自动释放锁，其他标签页竞争

#### D. 性能优化 ⭐⭐
**必问指数**: ⭐⭐⭐⭐

**关键点**:
1. **虚拟滚动**: react-window，只渲染可视区域
2. **LRU Cache**: 消息去重，限制内存占用
3. **分批加载**: 离线消息每批100条
4. **按需加载**: 切换会话时才加载历史

**面试问题**:
- Q: "10万条消息如何渲染？"
  - A: 虚拟滚动 + 按需加载 + IndexedDB分页
- Q: "如何优化已读回执性能？"
  - A: 防抖500ms + 批量发送
- Q: "大文件上传如何优化？"
  - A: 分片上传 + 断点续传 + 并发控制

### 15.2 技术深度问题

#### 问题1: 分布式系统的时钟不同步问题
**背景**: IM系统中，客户端时钟可能不准确

**解决方案**:
1. **Lamport Clock**: 逻辑时钟，单调递增
2. **Vector Clock**: 多节点因果关系
3. **本项目方案**: 服务端sequence（简化版Lamport Clock）

**扩展**: NTP协议、物理时钟vs逻辑时钟

---

#### 问题2: CAP理论在IM系统中的体现
**C (Consistency)**: 强一致性 vs 最终一致性
**A (Availability)**: 离线消息同步
**P (Partition Tolerance)**: 网络分区下的处理

**本项目选择**: AP系统（可用性优先）
- 允许短暂不一致（离线期间）
- 重连后最终一致（同步离线消息）

---

#### 问题3: 前端存储方案选型
| 方案 | 容量 | 持久化 | 性能 | 适用场景 |
|------|------|--------|------|---------|
| LocalStorage | 5-10MB | 永久 | 同步 | 配置、Token |
| SessionStorage | 5-10MB | 会话 | 同步 | 临时数据 |
| IndexedDB | >50MB | 永久 | 异步 | 消息、文件 |
| Cookie | 4KB | 可设置 | 同步 | 认证 |

**本项目选择**:
- 消息内容: IndexedDB
- 消息队列: LocalStorage
- Token: LocalStorage（生产环境应用HttpOnly Cookie）

---

#### 问题4: WebSocket vs 长轮询 vs SSE
| 方案 | 双向通信 | 性能 | 兼容性 | 适用场景 |
|------|---------|------|--------|---------|
| WebSocket | ✅ | 高 | 现代浏览器 | IM、游戏 |
| 长轮询 | ✅ | 中 | 全兼容 | 降级方案 |
| SSE | ❌(单向) | 中 | 现代浏览器 | 推送通知 |

**降级策略**: WebSocket → 长轮询

---

### 15.3 编码技巧与最佳实践

#### 技巧1: Promise超时控制
```typescript
// ❌ 错误：超时定时器未清除
function query(): Promise<any> {
  return new Promise((resolve, reject) => {
    emit('query', (res) => resolve(res));
    setTimeout(() => reject('timeout'), 5000); // 即使resolve也会reject
  });
}

// ✅ 正确：使用settled标志
function query(): Promise<any> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject('timeout');
      }
    }, 5000);

    emit('query', (res) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(res);
      }
    });
  });
}
```

#### 技巧2: 运算符优先级陷阱
```typescript
// ❌ 错误
unreadCount = count || 0 + newCount; // => count || (0 + newCount)

// ✅ 正确
unreadCount = (count || 0) + newCount;
```

#### 技巧3: 状态机模式
```typescript
// 明确定义允许的状态转换
const ALLOWED_TRANSITIONS = {
  DISCONNECTED: [CONNECTING],
  CONNECTING: [CONNECTED, FAILED, DISCONNECTED],
  CONNECTED: [DISCONNECTED, RECONNECTING],
  RECONNECTING: [CONNECTED, FAILED],
  FAILED: [DISCONNECTED, RECONNECTING],
};

// 转换前校验
function transition(newState: State): boolean {
  if (!ALLOWED_TRANSITIONS[currentState].includes(newState)) {
    console.error('非法状态转换');
    return false;
  }
  currentState = newState;
  return true;
}
```

---

### 15.4 面试回答模板

#### 模板1: 技术选型类问题
**问题**: "为什么选择Zustand而不是Redux？"

**回答结构**:
1. **需求分析**: "本项目需要轻量级状态管理"
2. **方案对比**: 列出对比表格
3. **选型依据**: "Zustand API简洁 + 支持persist + TypeScript友好"
4. **trade-off**: "但Redux生态更丰富，复杂场景可能更合适"

#### 模板2: 问题解决类问题
**问题**: "消息顺序如何保证？"

**回答结构**:
1. **问题定义**: "客户端时钟不同步导致消息乱序"
2. **解决思路**: "使用服务端单调递增sequence"
3. **实现细节**: "混合排序策略：sequence > timestamp > localTimestamp"
4. **边界处理**: "待发送消息vs已确认消息的排序逻辑"

#### 模板3: 性能优化类问题
**问题**: "如何优化大量消息的渲染？"

**回答结构**:
1. **性能瓶颈**: "10万条消息全渲染会卡顿"
2. **优化方案**: "虚拟滚动 + 按需加载 + 分页"
3. **实现细节**: "react-window，可视区域+5条缓冲"
4. **效果评估**: "FPS从10提升到60"

---

### 15.5 注意事项

#### ⚠️ 面试中容易踩的坑
1. **过度设计**: 不要为了展示而堆砌技术，要能说清楚"为什么"
2. **忽略边界**: 必须考虑异常情况（网络断开、页面刷新、Token过期）
3. **缺乏权衡**: 说清楚trade-off，没有完美方案
4. **浮于表面**: 要能深入到实现细节（心跳参数如何设计）

#### ✅ 加分项
1. **系统思维**: 从多个维度分析问题（性能、可靠性、可维护性）
2. **实战经验**: 提到遇到过的坑和解决方案
3. **持续优化**: "现在的方案可以改进的地方..."
4. **代码质量**: TypeScript类型、错误处理、日志

---

**文档版本**: v3.0 (面试准备版)
**最后更新**: 2026-01-08
**作者**: Claude Code
**状态**: ✅ 已修复20个技术问题，强化面试考点
