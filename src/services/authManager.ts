// 🔥 面试高频: Token管理与自动刷新

import type { TokenData } from '@/types/user';
import { STORAGE_KEYS } from '@/constants/config';

/**
 * 认证管理器
 *
 * 职责:
 * 1. Token存储与恢复
 * 2. AccessToken自动刷新
 * 3. RefreshToken机制
 *
 * 面试考点:
 * - AccessToken vs RefreshToken
 * - 为什么需要两个Token？（安全性 vs 用户体验）
 * - Token过期如何处理？（自动刷新 vs 跳转登录）
 * - LocalStorage vs Cookie？（生产环境应用HttpOnly Cookie）
 */
class AuthManager {
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private tokenExpireTime: number | null = null;
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    // 从localStorage恢复Token
    this.restoreTokens();

    // 启动定时检查
    this.startTokenCheckTimer();
  }

  /**
   * 🔥 获取有效Token（自动刷新）
   *
   * 面试考点: 如何保证Token始终有效？
   * 答: 提前5分钟刷新，使用RefreshToken
   */
  async getValidToken(): Promise<string> {
    if (!this.accessToken) {
      throw new Error('未登录');
    }

    // 如果Token即将过期（提前5分钟刷新）
    if (this.tokenExpireTime && Date.now() > this.tokenExpireTime - 300000) {
      console.log('🔄 Token即将过期，自动刷新');
      await this.refreshAccessToken();
    }

    return this.accessToken;
  }

  /**
   * 设置Token（登录后调用）
   */
  setTokens(tokenData: TokenData): void {
    this.accessToken = tokenData.accessToken;
    this.refreshToken = tokenData.refreshToken;
    this.tokenExpireTime = Date.now() + tokenData.expiresIn * 1000;

    // 持久化到localStorage
    this.persistTokens();

    console.log(
      `✅ Token已设置，过期时间: ${new Date(this.tokenExpireTime).toLocaleString()}`
    );
  }

  /**
   * 🔥 刷新AccessToken
   *
   * 面试考点: RefreshToken流程
   * 1. 使用RefreshToken请求新的AccessToken
   * 2. 成功: 更新Token
   * 3. 失败: 清除Token，跳转登录
   */
  async refreshAccessToken(): Promise<void> {
    if (!this.refreshToken) {
      throw new Error('缺少RefreshToken');
    }

    try {
      // 调用刷新接口（实际项目中应该是真实的API）
      const response = await fetch('/api/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: this.refreshToken }),
      });

      if (!response.ok) {
        throw new Error('Token刷新失败');
      }

      const tokenData: TokenData = await response.json();

      // 更新Token
      this.setTokens(tokenData);

      console.log('✅ Token刷新成功');
    } catch (error) {
      console.error('❌ Token刷新失败:', error);

      // 刷新失败，清除认证信息并跳转登录页
      this.handleAuthFailed();
    }
  }

  /**
   * 认证失败处理
   */
  private handleAuthFailed(): void {
    console.error('❌ 认证失败，清除Token并跳转登录');

    // 清除Token
    this.clearTokens();

    // 跳转登录页（实际项目中应使用路由导航）
    // window.location.href = '/login';
  }

  /**
   * 清除Token（登出时调用）
   */
  clearTokens(): void {
    this.accessToken = null;
    this.refreshToken = null;
    this.tokenExpireTime = null;

    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.TOKEN_EXPIRE_TIME);

    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
    }

    console.log('✅ Token已清除');
  }

  /**
   * 持久化Token
   */
  private persistTokens(): void {
    if (!this.accessToken || !this.refreshToken || !this.tokenExpireTime) return;

    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, this.accessToken);
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, this.refreshToken);
    localStorage.setItem(STORAGE_KEYS.TOKEN_EXPIRE_TIME, this.tokenExpireTime.toString());
  }

  /**
   * 🔥 恢复Token（修复版）
   *
   * 面试考点: Token过期如何处理？
   * 答: 先尝试用RefreshToken刷新，失败后再清除
   */
  private restoreTokens(): void {
    const accessToken = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    const refreshToken = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    const expireTime = localStorage.getItem(STORAGE_KEYS.TOKEN_EXPIRE_TIME);

    if (accessToken && refreshToken && expireTime) {
      this.accessToken = accessToken;
      this.refreshToken = refreshToken;
      this.tokenExpireTime = parseInt(expireTime, 10);

      // AccessToken已过期，尝试刷新
      if (Date.now() > this.tokenExpireTime) {
        console.log('⚠️ AccessToken已过期，尝试使用RefreshToken刷新');

        this.refreshAccessToken()
          .then(() => {
            console.log('✅ Token自动刷新成功');
          })
          .catch(error => {
            console.error('❌ Token自动刷新失败，需要重新登录', error);
            this.clearTokens();
          });
      } else {
        console.log('✅ Token已恢复');
      }
    }
  }

  /**
   * 定时检查Token（每分钟检查一次）
   */
  private startTokenCheckTimer(): void {
    this.refreshTimer = setInterval(() => {
      if (this.tokenExpireTime && Date.now() > this.tokenExpireTime - 300000) {
        console.log('⏰ Token即将过期，主动刷新');
        this.refreshAccessToken().catch(err => {
          console.error('定时刷新Token失败:', err);
        });
      }
    }, 60000);
  }

  /**
   * 公共方法
   */
  getAccessToken(): string | null {
    return this.accessToken;
  }

  isAuthenticated(): boolean {
    return (
      this.accessToken !== null &&
      this.tokenExpireTime !== null &&
      Date.now() < this.tokenExpireTime
    );
  }
}

// 单例模式
export const authManager = new AuthManager();
