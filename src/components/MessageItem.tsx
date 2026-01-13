// 🔥 面试考点: 消息组件设计

import React from 'react';
import type { Message } from '@/types/message';
import { MessageType, MessageStatus } from '@/types/message';
import { formatTimestamp } from '@/utils/time';
import { formatBytes } from '@/utils/format';

interface MessageItemProps {
  message: Message;
  isMine: boolean;
  onRetry?: (messageId: string) => void;
}

/**
 * 单条消息组件
 *
 * 面试考点:
 * - 如何处理不同消息类型？（文本、图片、文件等）
 * - 如何展示消息状态？（发送中、已发送、失败）
 * - 如何优化长列表性能？（React.memo、key优化）
 */
export const MessageItem: React.FC<MessageItemProps> = React.memo(
  ({ message, isMine, onRetry }) => {
    const {
      content,
      type,
      status,
      timestamp,
      senderName,
      senderAvatar,
      fileUrl,
      fileName,
      fileSize,
      width,
      height,
    } = message;

    // 渲染消息内容
    const renderContent = () => {
      switch (type) {
        case MessageType.TEXT:
          return (
            <div className="px-3 py-2 rounded-lg bg-white break-words max-w-md">
              {content}
            </div>
          );

        case MessageType.IMAGE:
          return (
            <div className="rounded-lg overflow-hidden max-w-sm">
              <img
                src={fileUrl}
                alt={fileName}
                className="w-full h-auto"
                style={{ maxWidth: width, maxHeight: height }}
              />
            </div>
          );

        case MessageType.FILE:
          return (
            <a
              href={fileUrl}
              download={fileName}
              className="flex items-center gap-3 px-4 py-3 bg-white rounded-lg hover:bg-gray-50 transition-colors max-w-sm"
            >
              <div className="flex-shrink-0 w-10 h-10 bg-blue-100 rounded flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-blue-600"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-sm truncate">{fileName}</div>
                <div className="text-xs text-gray-500">
                  {fileSize ? formatBytes(fileSize) : ''}
                </div>
              </div>
            </a>
          );

        case MessageType.AUDIO:
          return (
            <div className="bg-white rounded-lg p-3 max-w-xs">
              <audio src={fileUrl} controls className="w-full" />
            </div>
          );

        case MessageType.VIDEO:
          return (
            <div className="rounded-lg overflow-hidden max-w-md">
              <video
                src={fileUrl}
                controls
                className="w-full h-auto"
                style={{ maxWidth: width, maxHeight: height }}
              />
            </div>
          );

        default:
          return (
            <div className="px-3 py-2 rounded-lg bg-gray-100 text-gray-500">
              [不支持的消息类型]
            </div>
          );
      }
    };

    // 渲染消息状态
    const renderStatus = () => {
      if (!isMine) return null;

      switch (status) {
        case MessageStatus.SENDING:
          return (
            <div className="flex items-center gap-1 text-xs text-gray-400">
              <div className="w-3 h-3 border-2 border-gray-300 border-t-transparent rounded-full animate-spin" />
              <span>发送中</span>
            </div>
          );

        case MessageStatus.SENT:
          return (
            <div className="text-xs text-gray-400">
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
          );

        case MessageStatus.FAILED:
          return (
            <button
              onClick={() => onRetry?.(message.id)}
              className="flex items-center gap-1 text-xs text-red-500 hover:text-red-700"
              title="点击重试"
            >
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                  clipRule="evenodd"
                />
              </svg>
              <span>失败</span>
            </button>
          );

        default:
          return null;
      }
    };

    // 我的消息和别人的消息布局不同
    if (isMine) {
      return (
        <div className="flex justify-end gap-2 mb-4">
          <div className="flex flex-col items-end gap-1">
            {renderContent()}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">
                {formatTimestamp(timestamp)}
              </span>
              {renderStatus()}
            </div>
          </div>
          {senderAvatar && (
            <img
              src={senderAvatar}
              alt={senderName}
              className="w-10 h-10 rounded-full flex-shrink-0"
            />
          )}
        </div>
      );
    }

    return (
      <div className="flex gap-2 mb-4">
        {senderAvatar && (
          <img
            src={senderAvatar}
            alt={senderName}
            className="w-10 h-10 rounded-full flex-shrink-0"
          />
        )}
        <div className="flex flex-col gap-1">
          <div className="text-xs text-gray-500">{senderName}</div>
          {renderContent()}
          <span className="text-xs text-gray-400">
            {formatTimestamp(timestamp)}
          </span>
        </div>
      </div>
    );
  }
);

MessageItem.displayName = 'MessageItem';
