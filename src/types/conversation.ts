import type { Message } from './message';

export interface Conversation {
  id: string;
  type: ConversationType;
  participantIds: string[];
  lastMessage?: Message;
  unreadCount: number;
  timestamp: number;
  isPinned: boolean;
  isMuted: boolean;

  // 群聊特有字段
  name?: string;
  avatar?: string;
}

export enum ConversationType {
  PRIVATE = 'private',    // 私聊
  GROUP = 'group',        // 群聊
}
