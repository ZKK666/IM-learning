// 🔥 面试考点: 配置参数的设计依据

// Socket.io 连接配置
export const SOCKET_CONFIG = {
  URL: import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001',
  TRANSPORTS: ['websocket'] as const,
  RECONNECTION: false,  // 手动控制重连
  TIMEOUT: 10000,       // 连接超时10秒
};

// 🔥 心跳配置（面试必问）
// 为什么这样设计？
// - 30s间隔: 平衡性能与实时性
// - 10s超时: 网络抖动容忍度
// - 允许2次丢失: 避免误判（总共60s容错）
export const HEARTBEAT_CONFIG = {
  INTERVAL: 30000,      // 每30秒发送一次ping
  TIMEOUT: 10000,       // 10秒内必须收到pong
  MAX_MISSED: 2,        // 允许连续错过2次
};

// 🔥 重连配置（指数退避算法）
export const RECONNECTION_CONFIG = {
  MAX_ATTEMPTS: 10,
  INITIAL_DELAY: 1000,
  MAX_DELAY: 30000,
  BACKOFF_MULTIPLIER: 2,
};

// 消息队列配置
export const MESSAGE_QUEUE_CONFIG = {
  MAX_RETRY: 3,
  ACK_TIMEOUT: 10000,
  RETRY_DELAY_BASE: 1000,
};

// 离线消息同步配置
export const OFFLINE_SYNC_CONFIG = {
  BATCH_SIZE: 100,
  MAX_MESSAGES: 5000,
  TIMEOUT: 30000,
};

// 文件上传配置
export const FILE_UPLOAD_CONFIG = {
  CHUNK_SIZE: 1024 * 1024,  // 1MB
  MAX_FILE_SIZE: 100 * 1024 * 1024,  // 100MB
  SUPPORTED_TYPES: [
    'image/jpeg',
    'image/png',
    'image/gif',
    'application/pdf',
  ],
};

// 多标签页协调配置
export const TAB_COORDINATOR_CONFIG = {
  LEADER_KEY: 'im_leader_tab',
  LOCK_NAME: 'im_leader_lock',
  HEARTBEAT_INTERVAL: 5000,
  LEADER_TIMEOUT: 10000,
};

// LRU Cache配置（消息去重）
export const CACHE_CONFIG = {
  MAX_SIZE: 10000,
  MAX_AGE: 3600000,  // 1小时
};

// 已读回执配置
export const READ_RECEIPT_CONFIG = {
  DEBOUNCE_DELAY: 500,  // 500ms防抖
};

// LocalStorage keys
export const STORAGE_KEYS = {
  SEND_QUEUE: 'im_send_queue',
  PENDING_QUEUE: 'im_pending_queue',
  ACCESS_TOKEN: 'im_access_token',
  REFRESH_TOKEN: 'im_refresh_token',
  TOKEN_EXPIRE_TIME: 'im_token_expire_time',
  LAST_SYNC_TIME: 'im_last_sync_time',
};
