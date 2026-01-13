// 🔥 面试高频: 有限状态机（FSM）实现

import { ConnectionState, ALLOWED_TRANSITIONS } from '@/types/connection';

/**
 * 连接状态机
 *
 * 职责:
 * 1. 管理连接状态转换
 * 2. 防止非法状态转换
 * 3. 提供状态查询接口
 *
 * 面试考点:
 * - 状态机设计模式
 * - 状态转换规则
 * - 如何防止状态混乱
 */
class ConnectionStateMachine {
  private currentState: ConnectionState = ConnectionState.DISCONNECTED;
  private listeners: Array<(state: ConnectionState) => void> = [];

  /**
   * 状态转换
   * @returns 是否转换成功
   */
  transition(newState: ConnectionState): boolean {
    const allowedStates = ALLOWED_TRANSITIONS[this.currentState];

    if (!allowedStates.includes(newState)) {
      console.error(
        `❌ 非法状态转换: ${this.currentState} -> ${newState}`,
        '允许的转换:', allowedStates
      );
      return false;
    }

    console.log(`✅ 状态转换: ${this.currentState} -> ${newState}`);

    const oldState = this.currentState;
    this.currentState = newState;

    // 通知监听器
    this.notifyListeners(newState, oldState);

    return true;
  }

  /**
   * 获取当前状态
   */
  getState(): ConnectionState {
    return this.currentState;
  }

  /**
   * 检查是否处于某个状态
   */
  is(state: ConnectionState): boolean {
    return this.currentState === state;
  }

  /**
   * 检查是否可以转换到某个状态
   */
  canTransitionTo(state: ConnectionState): boolean {
    return ALLOWED_TRANSITIONS[this.currentState].includes(state);
  }

  /**
   * 添加状态变化监听器
   */
  onStateChange(listener: (newState: ConnectionState, oldState?: ConnectionState) => void) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  /**
   * 通知所有监听器
   */
  private notifyListeners(newState: ConnectionState, oldState?: ConnectionState) {
    this.listeners.forEach(listener => {
      try {
        listener(newState, oldState);
      } catch (error) {
        console.error('状态监听器执行失败:', error);
      }
    });
  }

  /**
   * 重置到初始状态
   */
  reset() {
    console.log('🔄 状态机重置');
    this.currentState = ConnectionState.DISCONNECTED;
    this.notifyListeners(ConnectionState.DISCONNECTED);
  }
}

// 单例模式
export const connectionStateMachine = new ConnectionStateMachine();
