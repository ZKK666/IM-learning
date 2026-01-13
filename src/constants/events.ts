// Socket.io 事件名称
export const SOCKET_EVENTS = {
  // 连接事件
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  CONNECT_ERROR: 'connect_error',

  // 心跳事件
  PING: 'ping',
  PONG: 'pong',

  // 消息事件
  SEND_MESSAGE: 'send_message',
  RECEIVE_MESSAGE: 'receive_message',
  MESSAGE_ACK: 'message_ack',
  QUERY_MESSAGE_STATUS: 'query_message_status',
  REQUEST_MISSING_MESSAGES: 'request_missing_messages',

  // 离线消息
  QUERY_OFFLINE_COUNT: 'query_offline_count',
  FETCH_OFFLINE_MESSAGES: 'fetch_offline_messages',
  FETCH_RECENT_MESSAGES: 'fetch_recent_messages',

  // 已读回执
  MESSAGES_READ_BATCH: 'messages_read_batch',

  // 输入状态
  TYPING_START: 'typing_start',
  TYPING_STOP: 'typing_stop',
};

// BroadcastChannel 消息类型
export const BROADCAST_MESSAGE_TYPES = {
  NEW_MESSAGE: 'NEW_MESSAGE',
  MESSAGE_STATUS_UPDATE: 'MESSAGE_STATUS_UPDATE',
  CONNECTION_STATE: 'CONNECTION_STATE',
  UNREAD_UPDATE: 'UNREAD_UPDATE',
  LEADER_ELECTED: 'LEADER_ELECTED',
};
