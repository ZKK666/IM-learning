// 🔥 面试高频: 虚拟滚动消息列表

import React, { useEffect, useRef } from 'react';
import type { Message } from '@/types/message';
import { MessageItem } from './MessageItem';
import { useVirtualList } from '@/hooks';

interface MessageListProps {
  messages: Message[];
  currentUserId: string;
  containerHeight: number;
  onRetry?: (messageId: string) => void;
  onLoadMore?: () => void;
  hasMore?: boolean;
}

/**
 * 消息列表组件（虚拟滚动版本）
 *
 * 面试考点:
 * - 长列表性能优化？（虚拟滚动）
 * - 如何保持滚动位置？（新消息自动滚动到底部）
 * - 如何实现下拉加载更多？（滚动到顶部触发）
 */
export const MessageList: React.FC<MessageListProps> = ({
  messages,
  currentUserId,
  containerHeight,
  onRetry,
  onLoadMore,
  hasMore = false,
}) => {
  const prevMessageCountRef = useRef(messages.length);
  const isUserScrollingRef = useRef(false);
  const scrollTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  // 🔥 使用虚拟滚动Hook
  const {
    virtualItems,
    totalHeight,
    handleScroll: handleVirtualScroll,
    scrollToBottom,
    containerRef,
    debug,
  } = useVirtualList({
    itemCount: messages.length,
    itemHeight: 80, // 预估每条消息高度80px
    containerHeight,
    overscan: 5, // 上下各预渲染5条
  });

  // 🔥 面试重点: 新消息自动滚动到底部
  useEffect(() => {
    const prevCount = prevMessageCountRef.current;
    const currentCount = messages.length;

    // 有新消息
    if (currentCount > prevCount) {
      const lastMessage = messages[currentCount - 1];

      // 如果是自己发送的消息，或者用户没有手动滚动，自动滚动到底部
      if (
        lastMessage.senderId === currentUserId ||
        !isUserScrollingRef.current
      ) {
        setTimeout(() => {
          scrollToBottom('smooth');
        }, 100);
      }
    }

    prevMessageCountRef.current = currentCount;
  }, [messages, currentUserId, scrollToBottom]);

  // 首次加载自动滚动到底部
  useEffect(() => {
    if (messages.length > 0) {
      scrollToBottom('auto');
    }
  }, []); // 只在首次加载时执行

  // 滚动事件处理
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    // 调用虚拟滚动的处理函数
    handleVirtualScroll(e);

    const target = e.currentTarget;
    const scrollTop = target.scrollTop;

    // 🔥 检测用户是否手动滚动（未到底部）
    const isAtBottom =
      target.scrollHeight - scrollTop - target.clientHeight < 100;
    isUserScrollingRef.current = !isAtBottom;

    // 防抖处理
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }

    scrollTimeoutRef.current = setTimeout(() => {
      // 滚动到顶部，触发加载更多
      if (scrollTop < 100 && hasMore && onLoadMore) {
        console.log('📥 触发加载更多');
        onLoadMore();
      }
    }, 200);
  };

  return (
    <div
      ref={containerRef as React.RefObject<HTMLDivElement>}
      className="relative overflow-y-auto bg-gray-50"
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      {/* 加载更多提示 */}
      {hasMore && (
        <div className="text-center py-2 text-sm text-gray-500">
          向上滚动加载更多...
        </div>
      )}

      {/* 虚拟滚动容器 */}
      <div
        className="relative"
        style={{
          height: totalHeight,
          minHeight: '100%',
        }}
      >
        {virtualItems.map(({ index, style }) => {
          const message = messages[index];
          const isMine = message.senderId === currentUserId;

          return (
            <div key={message.serverId || message.id} style={style}>
              <MessageItem
                message={message}
                isMine={isMine}
                onRetry={onRetry}
              />
            </div>
          );
        })}
      </div>

      {/* 调试信息（开发环境） */}
      {process.env.NODE_ENV === 'development' && (
        <div className="fixed bottom-4 right-4 bg-black bg-opacity-75 text-white text-xs p-2 rounded">
          <div>总数: {debug.totalCount}</div>
          <div>可见: {debug.visibleCount}</div>
          <div>
            范围: {debug.startIndex} - {debug.endIndex}
          </div>
          <div>滚动: {debug.scrollTop}px</div>
        </div>
      )}
    </div>
  );
};

/**
 * 简单版消息列表（不使用虚拟滚动）
 *
 * 适用场景: 消息数量少于100条
 */
export const SimpleMessageList: React.FC<MessageListProps> = ({
  messages,
  currentUserId,
  containerHeight,
  onRetry,
  onLoadMore,
  hasMore = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef(messages.length);

  // 新消息自动滚动到底部
  useEffect(() => {
    if (messages.length > prevMessageCountRef.current) {
      if (containerRef.current) {
        containerRef.current.scrollTop = containerRef.current.scrollHeight;
      }
    }
    prevMessageCountRef.current = messages.length;
  }, [messages]);

  // 滚动事件处理
  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const scrollTop = target.scrollTop;

    // 滚动到顶部，触发加载更多
    if (scrollTop < 50 && hasMore && onLoadMore) {
      onLoadMore();
    }
  };

  return (
    <div
      ref={containerRef}
      className="overflow-y-auto bg-gray-50 p-4"
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      {hasMore && (
        <div className="text-center py-2 text-sm text-gray-500">
          向上滚动加载更多...
        </div>
      )}

      {messages.map((message) => {
        const isMine = message.senderId === currentUserId;
        return (
          <MessageItem
            key={message.serverId || message.id}
            message={message}
            isMine={isMine}
            onRetry={onRetry}
          />
        );
      })}
    </div>
  );
};
