// 🔥 面试考点: 会话列表管理

import { useMemo } from 'react';
import { useConversationStore } from '@/stores/conversationStore';
import { useMessageStore } from '@/stores/messageStore';

/**
 * 会话列表Hook
 *
 * 面试考点:
 * - 如何计算派生状态？（useMemo）
 * - 如何处理复杂的数据聚合？
 * - 如何优化排序性能？
 *
 * @example
 * ```tsx
 * function ConversationList() {
 *   const { conversations, unreadCount } = useConversations();
 *
 *   return (
 *     <div>
 *       {conversations.map(conv => (
 *         <ConversationItem key={conv.id} conversation={conv} />
 *       ))}
 *     </div>
 *   );
 * }
 * ```
 */
export function useConversations() {
  const conversations = useConversationStore((state) => state.conversations);
  const getMessagesByConversation = useMessageStore((state) => state.getMessagesByConversation);

  /**
   * 🔥 面试重点: 计算每个会话的最新消息和未读数
   */
  const conversationsWithMessages = useMemo(() => {
    return conversations
      .map((conv) => {
        // 获取该会话的所有消息
        const convMessages = getMessagesByConversation(conv.id);

        // 最新消息
        const lastMessage = convMessages[convMessages.length - 1];

        // 未读数
        const unreadCount = convMessages.filter((msg) => !msg.isRead).length;

        return {
          ...conv,
          lastMessage,
          unreadCount,
          lastMessageTime: lastMessage?.timestamp || conv.updatedAt,
        };
      })
      // 按最新消息时间排序
      .sort((a, b) => b.lastMessageTime - a.lastMessageTime);
  }, [conversations, getMessagesByConversation]);

  // 总未读数
  const totalUnreadCount = useMemo(() => {
    return conversationsWithMessages.reduce((sum, conv) => sum + conv.unreadCount, 0);
  }, [conversationsWithMessages]);

  // 按类型分组
  const groupedConversations = useMemo(() => {
    const groups = {
      single: conversationsWithMessages.filter((conv) => conv.type === 'single'),
      group: conversationsWithMessages.filter((conv) => conv.type === 'group'),
    };

    return groups;
  }, [conversationsWithMessages]);

  // 置顶会话
  const pinnedConversations = useMemo(() => {
    return conversationsWithMessages.filter((conv) => conv.isPinned);
  }, [conversationsWithMessages]);

  // 普通会话
  const normalConversations = useMemo(() => {
    return conversationsWithMessages.filter((conv) => !conv.isPinned);
  }, [conversationsWithMessages]);

  return {
    conversations: conversationsWithMessages,
    totalUnreadCount,
    groupedConversations,
    pinnedConversations,
    normalConversations,
  };
}

/**
 * 单个会话Hook
 */
export function useConversation(conversationId: string) {
  const conversations = useConversationStore((state) => state.conversations);
  const getMessagesByConversation = useMessageStore((state) => state.getMessagesByConversation);

  const conversation = useMemo(() => {
    const conv = conversations.find((c) => c.id === conversationId);
    if (!conv) return null;

    // 获取该会话的消息
    const convMessages = getMessagesByConversation(conversationId);

    const lastMessage = convMessages[convMessages.length - 1];
    const unreadCount = convMessages.filter((msg) => !msg.isRead).length;

    return {
      ...conv,
      lastMessage,
      unreadCount,
    };
  }, [conversations, getMessagesByConversation, conversationId]);

  return conversation;
}
