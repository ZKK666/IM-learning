// 🔥 面试考点: 连接状态组件

import React from 'react';
import { useConnection } from '@/hooks';

/**
 * 连接状态指示器
 *
 * 面试考点:
 * - 如何展示实时连接状态？
 * - 如何处理重连逻辑？
 * - 如何优化用户体验？（状态提示、操作按钮）
 */
export const ConnectionStatus: React.FC = () => {
  const {
    connected,
    state,
    error,
    reconnectAttempts,
    isConnecting,
    isReconnecting,
    connect,
  } = useConnection();

  // 根据状态显示不同的UI
  if (connected) {
    return (
      <div className="flex items-center gap-2 px-4 py-2 bg-green-50 text-green-700 text-sm">
        <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
        <span>已连接</span>
      </div>
    );
  }

  if (isConnecting) {
    return (
      <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 text-sm">
        <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />
        <span>连接中...</span>
      </div>
    );
  }

  if (isReconnecting) {
    return (
      <div className="flex items-center gap-2 px-4 py-2 bg-yellow-50 text-yellow-700 text-sm">
        <div className="w-2 h-2 bg-yellow-500 rounded-full animate-pulse" />
        <span>重连中 ({reconnectAttempts}/5)</span>
      </div>
    );
  }

  // 断开连接或失败
  return (
    <div className="flex items-center justify-between gap-2 px-4 py-2 bg-red-50 text-red-700 text-sm">
      <div className="flex items-center gap-2">
        <div className="w-2 h-2 bg-red-500 rounded-full" />
        <span>{error ? `连接失败: ${error.message}` : '未连接'}</span>
      </div>
      <button
        onClick={() => connect()}
        className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
      >
        重新连接
      </button>
    </div>
  );
};
