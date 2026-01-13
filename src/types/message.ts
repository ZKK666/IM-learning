// 🔥 面试高频: 消息类型与状态定义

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
  DELIVERED = 'delivered',   // 已送达
  READ = 'read',            // 已读
  FAILED = 'failed',        // 发送失败
}

// 基础消息接口
export interface BaseMessage {
  // 客户端字段
  id: string;                    // 客户端UUID（去重）
  localTimestamp: number;        // 本地时间戳
  retryCount: number;            // 重试次数
  isRetransmit?: boolean;        // 是否为重传

  // 服务器字段（发送成功后填充）
  serverId?: string;             // 服务器ID（去重）
  timestamp?: number;            // 服务器时间戳
  sequence?: number;             // 🔥 服务器单调递增序列号（排序）

  // 业务字段
  conversationId: string;
  senderId: string;
  receiverId: string;
  type: MessageType;
  status: MessageStatus;
}

// 文本消息
export interface TextMessage extends BaseMessage {
  type: MessageType.TEXT;
  content: string;
}

// 图片消息
export interface ImageMessage extends BaseMessage {
  type: MessageType.IMAGE;
  url: string;
  thumbnail?: string;
  width?: number;
  height?: number;
  size: number;
}

// 文件消息
export interface FileMessage extends BaseMessage {
  type: MessageType.FILE;
  url: string;
  filename: string;
  size: number;
  mimeType: string;
  uploadProgress?: number;
}

// 联合类型
export type Message = TextMessage | ImageMessage | FileMessage;

// 消息ACK响应
export interface MessageAck {
  messageId: string;     // 客户端ID
  serverId: string;      // 服务器ID
  timestamp: number;     // 服务器时间戳
  sequence: number;      // 序列号
  success: boolean;
  error?: string;
}
