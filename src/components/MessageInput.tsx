// 🔥 面试考点: 消息输入组件

import React, { useState, useRef, KeyboardEvent } from 'react';

interface MessageInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * 消息输入框组件
 *
 * 面试考点:
 * - 如何处理键盘事件？（Enter发送、Shift+Enter换行）
 * - 如何优化输入体验？（自动聚焦、禁用状态）
 * - 如何实现emoji选择器？（扩展功能）
 */
export const MessageInput: React.FC<MessageInputProps> = ({
  onSend,
  disabled = false,
  placeholder = '输入消息...',
}) => {
  const [text, setText] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // 🔥 面试重点: 处理Enter键发送
  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    // Enter键发送（Shift+Enter换行）
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // 发送消息
  const handleSend = () => {
    const trimmed = text.trim();

    if (!trimmed || disabled) {
      return;
    }

    onSend(trimmed);
    setText('');

    // 重新聚焦输入框
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 0);
  };

  // 自动调整textarea高度
  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const target = e.target;
    setText(target.value);

    // 自动调整高度（最多5行）
    target.style.height = 'auto';
    const maxHeight = 120; // 5行约120px
    const newHeight = Math.min(target.scrollHeight, maxHeight);
    target.style.height = `${newHeight}px`;
  };

  return (
    <div className="flex items-end gap-2 p-4 bg-white border-t">
      {/* 工具栏（可选） */}
      <div className="flex gap-1">
        <button
          className="p-2 text-gray-400 hover:text-gray-600 rounded transition-colors"
          title="Emoji"
          disabled={disabled}
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
            />
          </svg>
        </button>

        <button
          className="p-2 text-gray-400 hover:text-gray-600 rounded transition-colors"
          title="上传图片"
          disabled={disabled}
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
            />
          </svg>
        </button>

        <button
          className="p-2 text-gray-400 hover:text-gray-600 rounded transition-colors"
          title="上传文件"
          disabled={disabled}
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
            />
          </svg>
        </button>
      </div>

      {/* 输入框 */}
      <textarea
        ref={textareaRef}
        value={text}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        rows={1}
        className="flex-1 resize-none outline-none px-3 py-2 border rounded-lg focus:border-blue-500 transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed"
        style={{
          minHeight: '40px',
          maxHeight: '120px',
        }}
      />

      {/* 发送按钮 */}
      <button
        onClick={handleSend}
        disabled={disabled || !text.trim()}
        className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed h-10"
      >
        发送
      </button>
    </div>
  );
};

/**
 * 🔥 扩展: 带文件上传的输入框
 */
export const AdvancedMessageInput: React.FC<
  MessageInputProps & {
    onFileSelect?: (file: File) => void;
  }
> = ({ onSend, onFileSelect, disabled = false, placeholder = '输入消息...' }) => {
  const [text, setText] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;

    onSend(trimmed);
    setText('');
    setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const handleInput = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const target = e.target;
    setText(target.value);
    target.style.height = 'auto';
    target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
  };

  const handleFileClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onFileSelect) {
      onFileSelect(file);
    }
    // 清空input，允许重复选择同一文件
    e.target.value = '';
  };

  return (
    <div className="flex items-end gap-2 p-4 bg-white border-t">
      <div className="flex gap-1">
        {/* 文件上传按钮 */}
        <button
          onClick={handleFileClick}
          className="p-2 text-gray-400 hover:text-gray-600 rounded transition-colors"
          title="上传文件"
          disabled={disabled}
        >
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
            />
          </svg>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          onChange={handleFileChange}
          className="hidden"
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.zip,.rar"
        />
      </div>

      <textarea
        ref={textareaRef}
        value={text}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        disabled={disabled}
        rows={1}
        className="flex-1 resize-none outline-none px-3 py-2 border rounded-lg focus:border-blue-500 transition-colors disabled:bg-gray-100 disabled:cursor-not-allowed"
        style={{ minHeight: '40px', maxHeight: '120px' }}
      />

      <button
        onClick={handleSend}
        disabled={disabled || !text.trim()}
        className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed h-10"
      >
        发送
      </button>
    </div>
  );
};
