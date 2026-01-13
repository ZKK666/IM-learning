// 🔥 面试考点: 自定义Hook - 消息管理

import { useMemo } from 'react';
import { useMessageStore } from '@/stores/messageStore';
import type { Message } from '@/types/message';

/**
 * 消息列表Hook
 *
 * 面试考点:
 * - 如何优化列表性能？（useMemo）
 * - 如何处理分页加载？
 * - 如何实现消息过滤和搜索？
 *
 * @param conversationId - 会话ID
 * @param options - 配置选项
 *
 * @example
 * ```tsx
 * function ChatWindow({ conversationId }) {
 *   const { messages, hasMore, loadMore } = useMessages(conversationId);
 *
 *   return (
 *     <MessageList
 *       messages={messages}
 *       onLoadMore={loadMore}
 *       hasMore={hasMore}
 *     />
 *   );
 * }
 * ```
 */
export function useMessages(
  conversationId: string,
  options?: {
    limit?: number;
    searchText?: string;
  }
) {
  const { limit = 50, searchText } = options || {};

  const getMessagesByConversation = useMessageStore((state) => state.getMessagesByConversation);
  const allMessages = getMessagesByConversation(conversationId);

  // 🔥 面试重点: 使用useMemo优化性能，避免每次渲染都重新过滤
  const messages = useMemo(() => {
    let filtered = allMessages;

    // 搜索过滤
    if (searchText) {
      const searchLower = searchText.toLowerCase();
      filtered = filtered.filter(
        (msg) =>
          msg.content?.toLowerCase().includes(searchLower) ||
          msg.senderName?.toLowerCase().includes(searchLower)
      );
    }

    // 限制数量（只显示最新的N条）
    return filtered.slice(-limit);
  }, [allMessages, searchText, limit]);

  // 是否还有更多消息
  const hasMore = useMemo(() => {
    return allMessages.length > messages.length;
  }, [allMessages.length, messages.length]);

  // 加载更多消息
  const loadMore = async () => {
    if (!hasMore) return;
    // TODO: 实现加载更多逻辑
    console.log('加载更多消息');
  };

  // 统计信息
  const stats = useMemo(
    () => ({
      total: messages.length,
      unread: messages.filter((msg) => !msg.isRead).length,
      failed: messages.filter((msg) => msg.status === 'failed').length,
    }),
    [messages]
  );

  return {
    messages,
    hasMore,
    loadMore,
    stats,
  };
}

/**
 * 单条消息Hook
 *
 * @param messageId - 消息ID
 */
export function useMessage(messageId: string) {
  const allMessagesMap = useMessageStore((state) => state.messages);

  const message = useMemo(() => {
    // 遍历所有会话的消息
    for (const conversationId in allMessagesMap) {
      const messages = allMessagesMap[conversationId];
      const found = messages.find(
        (msg) => msg.id === messageId || msg.serverId === messageId
      );
      if (found) return found;
    }
    return undefined;
  }, [allMessagesMap, messageId]);

  return message;
}
