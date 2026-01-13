// 🔥 面试考点: 自定义Hook - 连接状态管理

import { useEffect } from 'react';
import { useConnectionStore } from '@/stores/connectionStore';
import { socketService } from '@/services/socketService';

/**
 * 连接状态Hook
 *
 * 面试考点:
 * - 如何封装业务逻辑到自定义Hook？
 * - 如何处理副作用清理？
 * - 如何优化重渲染？
 *
 * @example
 * ```tsx
 * function App() {
 *   const { connected, error, reconnectAttempts, connect, disconnect } = useConnection();
 *
 *   return (
 *     <div>
 *       {connected ? '已连接' : '未连接'}
 *       {error && <div>错误: {error.message}</div>}
 *     </div>
 *   );
 * }
 * ```
 */
export function useConnection() {
  const {
    connected,
    state,
    error,
    reconnectAttempts,
    latency,
  } = useConnectionStore();

  useEffect(() => {
    // 组件挂载时初始化连接
    socketService.init();

    // 组件卸载时不需要断开连接（因为可能有其他组件在使用）
    // 连接由SocketService自己管理生命周期
  }, []);

  // 手动连接
  const connect = async () => {
    try {
      await socketService.connect();
    } catch (error) {
      console.error('连接失败:', error);
    }
  };

  // 手动断开
  const disconnect = () => {
    socketService.disconnect();
  };

  // 获取详细状态
  const getStatus = () => {
    return socketService.getStatus();
  };

  return {
    // 状态
    connected,
    state,
    error,
    reconnectAttempts,
    latency,

    // 操作
    connect,
    disconnect,
    getStatus,

    // 派生状态
    isConnecting: state === 'connecting',
    isReconnecting: state === 'reconnecting',
    isFailed: state === 'failed',
  };
}
