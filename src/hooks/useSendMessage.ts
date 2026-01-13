// 🔥 面试考点: 自定义Hook - 发送消息

import { useCallback, useState } from 'react';
import type { Message } from '@/types/message';
import { MessageType, MessageStatus } from '@/types/message';
import { socketService } from '@/services/socketService';
import { generateUUID } from '@/utils/uuid';

/**
 * 发送消息Hook
 *
 * 面试考点:
 * - 如何优化函数引用？（useCallback）
 * - 如何处理异步状态？
 * - 如何实现乐观更新？
 *
 * @example
 * ```tsx
 * function MessageInput({ conversationId }) {
 *   const { sendMessage, sending } = useSendMessage(conversationId);
 *
 *   const handleSend = async (text: string) => {
 *     await sendMessage({ type: 'text', content: text });
 *   };
 *
 *   return <input disabled={sending} onSubmit={handleSend} />;
 * }
 * ```
 */
export function useSendMessage(conversationId: string) {
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  /**
   * 🔥 面试重点: 使用useCallback缓存函数，避免子组件不必要的重渲染
   */
  const sendMessage = useCallback(
    async (params: {
      type: MessageType;
      content?: string;
      fileUrl?: string;
      fileName?: string;
      fileSize?: number;
      duration?: number;
      width?: number;
      height?: number;
    }) => {
      setSending(true);
      setError(null);

      try {
        // 构造消息对象
        const message: Message = {
          id: generateUUID(),
          conversationId,
          senderId: 'current-user-id', // TODO: 从userStore获取
          senderName: 'Current User', // TODO: 从userStore获取
          senderAvatar: '', // TODO: 从userStore获取
          type: params.type,
          content: params.content,
          fileUrl: params.fileUrl,
          fileName: params.fileName,
          fileSize: params.fileSize,
          duration: params.duration,
          width: params.width,
          height: params.height,
          status: MessageStatus.SENDING,
          timestamp: Date.now(),
          localTimestamp: Date.now(),
          retryCount: 0,
          isRead: false,
        };

        // 🔥 乐观更新: 先显示消息，再发送
        socketService.sendMessage(message);

        console.log('✅ 消息已加入发送队列:', message.id);
      } catch (err) {
        console.error('❌ 发送消息失败:', err);
        setError(err as Error);
        throw err;
      } finally {
        setSending(false);
      }
    },
    [conversationId]
  );

  /**
   * 重试失败的消息
   */
  const retryMessage = useCallback((messageId: string) => {
    socketService.retryMessage(messageId);
  }, []);

  return {
    sendMessage,
    retryMessage,
    sending,
    error,
  };
}

/**
 * 发送文本消息Hook（简化版）
 */
export function useSendTextMessage(conversationId: string) {
  const { sendMessage, sending, error } = useSendMessage(conversationId);

  const sendText = useCallback(
    async (text: string) => {
      if (!text.trim()) {
        throw new Error('消息内容不能为空');
      }

      return sendMessage({
        type: MessageType.TEXT,
        content: text.trim(),
      });
    },
    [sendMessage]
  );

  return {
    sendText,
    sending,
    error,
  };
}

/**
 * 发送图片消息Hook
 */
export function useSendImageMessage(conversationId: string) {
  const { sendMessage, sending, error } = useSendMessage(conversationId);

  const sendImage = useCallback(
    async (params: {
      fileUrl: string;
      fileName: string;
      fileSize: number;
      width: number;
      height: number;
    }) => {
      return sendMessage({
        type: MessageType.IMAGE,
        ...params,
      });
    },
    [sendMessage]
  );

  return {
    sendImage,
    sending,
    error,
  };
}

/**
 * 发送文件消息Hook
 */
export function useSendFileMessage(conversationId: string) {
  const { sendMessage, sending, error } = useSendMessage(conversationId);

  const sendFile = useCallback(
    async (params: {
      fileUrl: string;
      fileName: string;
      fileSize: number;
    }) => {
      return sendMessage({
        type: MessageType.FILE,
        ...params,
      });
    },
    [sendMessage]
  );

  return {
    sendFile,
    sending,
    error,
  };
}
