// 🔥 面试考点: 消息Store设计

import { create } from 'zustand';
import type { Message } from '@/types/message';
import { messageOrderManager } from '@/services/messageOrderManager';

interface MessageStore {
  // State
  messages: Record<string, Message[]>; // key: conversationId

  // Actions
  addMessage: (message: Message) => void;
  updateMessage: (messageId: string, updates: Partial<Message>) => void;
  deleteMessage: (conversationId: string, messageId: string) => void;
  setMessages: (conversationId: string, messages: Message[]) => void;
  clearMessages: (conversationId: string) => void;

  // Selectors
  getMessagesByConversation: (conversationId: string) => Message[];
}

export const useMessageStore = create<MessageStore>((set, get) => ({
  messages: {},

  addMessage: (message) =>
    set((state) => {
      const conversationId = message.conversationId;
      if (!conversationId) {
        console.error('❌ 消息缺少conversationId');
        return state;
      }

      const conversationMessages = state.messages[conversationId] || [];

      // 防止重复添加
      if (conversationMessages.some((m) => m.id === message.id)) {
        return state;
      }

      // 使用messageOrderManager插入到正确位置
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
          [conversationId]: conversationMessages.filter((m) => m.id !== messageId),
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
