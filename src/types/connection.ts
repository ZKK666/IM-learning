// 🔥 面试高频: 连接状态枚举
export enum ConnectionState {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  RECONNECTING = 'reconnecting',
  FAILED = 'failed',
}

// 允许的状态转换（有限状态机）
export const ALLOWED_TRANSITIONS: Record<ConnectionState, ConnectionState[]> = {
  [ConnectionState.DISCONNECTED]: [ConnectionState.CONNECTING],
  [ConnectionState.CONNECTING]: [ConnectionState.CONNECTED, ConnectionState.FAILED, ConnectionState.DISCONNECTED],
  [ConnectionState.CONNECTED]: [ConnectionState.DISCONNECTED, ConnectionState.RECONNECTING],
  [ConnectionState.RECONNECTING]: [ConnectionState.CONNECTED, ConnectionState.FAILED, ConnectionState.DISCONNECTED],
  [ConnectionState.FAILED]: [ConnectionState.DISCONNECTED, ConnectionState.RECONNECTING],
};

// 心跳配置
export interface HeartbeatConfig {
  interval: number;     // ping间隔（ms）
  timeout: number;      // pong超时（ms）
  maxMissed: number;    // 最大允许错过次数
}

// 重连配置
export interface ReconnectionConfig {
  maxAttempts: number;
  initialDelay: number;
  maxDelay: number;
  backoffMultiplier: number;
}
