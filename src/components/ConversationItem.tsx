// 🔥 面试考点: 会话列表项组件

import React from 'react';
import type { Conversation } from '@/types/conversation';
import type { Message } from '@/types/message';
import { formatTimestamp } from '@/utils/time';
import { truncate } from '@/utils/format';

interface ConversationItemProps {
  conversation: Conversation & {
    lastMessage?: Message;
    unreadCount?: number;
  };
  isActive?: boolean;
  onClick?: () => void;
}

/**
 * 会话列表项组件
 *
 * 面试考点:
 * - 如何优化列表性能？（React.memo）
 * - 如何展示最新消息预览？
 * - 如何处理未读数badge？
 */
export const ConversationItem: React.FC<ConversationItemProps> = React.memo(
  ({ conversation, isActive = false, onClick }) => {
    const { name, avatar, type, lastMessage, unreadCount = 0, isPinned } = conversation;

    // 渲染最新消息预览
    const renderLastMessage = () => {
      if (!lastMessage) {
        return <span className="text-gray-400">暂无消息</span>;
      }

      let preview = '';

      switch (lastMessage.type) {
        case 'text':
          preview = lastMessage.content || '';
          break;
        case 'image':
          preview = '[图片]';
          break;
        case 'file':
          preview = `[文件] ${lastMessage.fileName}`;
          break;
        case 'audio':
          preview = '[语音]';
          break;
        case 'video':
          preview = '[视频]';
          break;
        default:
          preview = '[消息]';
      }

      return (
        <span className={unreadCount > 0 ? 'font-semibold' : 'text-gray-600'}>
          {truncate(preview, 30)}
        </span>
      );
    };

    return (
      <div
        onClick={onClick}
        className={`
          flex items-center gap-3 p-3 cursor-pointer transition-colors
          ${isActive ? 'bg-blue-50 border-l-4 border-blue-500' : 'hover:bg-gray-50 border-l-4 border-transparent'}
          ${isPinned ? 'bg-yellow-50' : ''}
        `}
      >
        {/* 头像 */}
        <div className="relative flex-shrink-0">
          <img
            src={avatar || '/default-avatar.png'}
            alt={name}
            className="w-12 h-12 rounded-full object-cover"
          />
          {/* 在线状态指示器（可选） */}
          <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full" />
        </div>

        {/* 内容区域 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            {/* 会话名称 */}
            <div className="flex items-center gap-1">
              <span
                className={`font-medium truncate ${unreadCount > 0 ? 'text-gray-900' : 'text-gray-700'}`}
              >
                {name}
              </span>
              {/* 群聊图标 */}
              {type === 'group' && (
                <svg
                  className="w-4 h-4 text-gray-400"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M13 6a3 3 0 11-6 0 3 3 0 016 0zM18 8a2 2 0 11-4 0 2 2 0 014 0zM14 15a4 4 0 00-8 0v3h8v-3zM6 8a2 2 0 11-4 0 2 2 0 014 0zM16 18v-3a5.972 5.972 0 00-.75-2.906A3.005 3.005 0 0119 15v3h-3zM4.75 12.094A5.973 5.973 0 004 15v3H1v-3a3 3 0 013.75-2.906z" />
                </svg>
              )}
              {/* 置顶图标 */}
              {isPinned && (
                <svg
                  className="w-4 h-4 text-yellow-500"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path d="M10 2a1 1 0 011 1v1.323l3.954 1.582 1.599-.8a1 1 0 01.894 1.79l-1.233.616 1.738 5.42a1 1 0 01-.285 1.05A3.989 3.989 0 0115 15a3.989 3.989 0 01-2.667-1.019 1 1 0 01-.285-1.05l1.715-5.349L11 6.477V16h2a1 1 0 110 2H7a1 1 0 110-2h2V6.477L6.237 7.582l1.715 5.349a1 1 0 01-.285 1.05A3.989 3.989 0 015 15a3.989 3.989 0 01-2.667-1.019 1 1 0 01-.285-1.05l1.738-5.42-1.233-.617a1 1 0 01.894-1.788l1.599.799L9 4.323V3a1 1 0 011-1z" />
                </svg>
              )}
            </div>

            {/* 时间 */}
            {lastMessage && (
              <span className="text-xs text-gray-400 flex-shrink-0">
                {formatTimestamp(lastMessage.timestamp)}
              </span>
            )}
          </div>

          {/* 最新消息预览 */}
          <div className="flex items-center justify-between">
            <div className="text-sm truncate flex-1">{renderLastMessage()}</div>

            {/* 未读数badge */}
            {unreadCount > 0 && (
              <span className="ml-2 px-2 py-0.5 bg-red-500 text-white text-xs rounded-full flex-shrink-0 min-w-[20px] text-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }
);

ConversationItem.displayName = 'ConversationItem';
