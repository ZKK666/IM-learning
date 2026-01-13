// 🔥 面试考点: 会话状态管理

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Conversation } from '@/types/conversation';

interface ConversationState {
  conversations: Conversation[];
  currentConversationId: string | null;

  // 操作
  addConversation: (conversation: Conversation) => void;
  updateConversation: (id: string, updates: Partial<Conversation>) => void;
  deleteConversation: (id: string) => void;
  setCurrentConversation: (id: string | null) => void;
  clearConversations: () => void;
}

/**
 * 会话Store
 *
 * 面试考点:
 * - 如何管理会话列表？
 * - 如何持久化会话数据？
 * - 如何处理会话更新？
 */
export const useConversationStore = create<ConversationState>()(
  persist(
    (set) => ({
      conversations: [],
      currentConversationId: null,

      addConversation: (conversation) =>
        set((state) => {
          // 检查是否已存在
          const exists = state.conversations.some((c) => c.id === conversation.id);
          if (exists) {
            return state;
          }

          return {
            conversations: [...state.conversations, conversation],
          };
        }),

      updateConversation: (id, updates) =>
        set((state) => ({
          conversations: state.conversations.map((conv) =>
            conv.id === id
              ? { ...conv, ...updates, updatedAt: Date.now() }
              : conv
          ),
        })),

      deleteConversation: (id) =>
        set((state) => ({
          conversations: state.conversations.filter((conv) => conv.id !== id),
          currentConversationId:
            state.currentConversationId === id ? null : state.currentConversationId,
        })),

      setCurrentConversation: (id) =>
        set({ currentConversationId: id }),

      clearConversations: () =>
        set({ conversations: [], currentConversationId: null }),
    }),
    {
      name: 'conversation-storage',
    }
  )
);
