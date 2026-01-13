// 🔥 面试高频: Zustand状态管理 + 持久化

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { ConnectionState } from '@/types/connection';

interface ConnectionStore {
  // State
  state: ConnectionState;
  isConnected: boolean;
  reconnectAttempts: number;
  lastConnectedTime: number | null;
  error: Error | null;
  latency: number | null;

  // Actions
  setConnectionState: (state: ConnectionState) => void;
  setConnected: (connected: boolean) => void;
  setReconnectAttempts: (attempts: number) => void;
  setError: (error: Error | null) => void;
  setLatency: (latency: number) => void;
  reset: () => void;
}

export const useConnectionStore = create<ConnectionStore>()(
  persist(
    (set) => ({
      // Initial state
      state: ConnectionState.DISCONNECTED,
      isConnected: false,
      reconnectAttempts: 0,
      lastConnectedTime: null,
      error: null,
      latency: null,

      // Actions
      setConnectionState: (state) =>
        set({
          state,
          isConnected: state === ConnectionState.CONNECTED,
          lastConnectedTime: state === ConnectionState.CONNECTED ? Date.now() : undefined,
        }),

      setConnected: (connected) =>
        set({
          isConnected: connected,
          lastConnectedTime: connected ? Date.now() : undefined,
        }),

      setReconnectAttempts: (attempts) => set({ reconnectAttempts: attempts }),

      setError: (error) => set({ error }),

      setLatency: (latency) => set({ latency }),

      reset: () =>
        set({
          state: ConnectionState.DISCONNECTED,
          isConnected: false,
          reconnectAttempts: 0,
          lastConnectedTime: null,
          error: null,
          latency: null,
        }),
    }),
    {
      name: 'connection-storage',
      storage: createJSONStorage(() => localStorage),
      // 只持久化lastConnectedTime
      partialize: (state) => ({
        lastConnectedTime: state.lastConnectedTime,
      }),
    }
  )
);
