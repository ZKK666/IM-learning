// 🔥 面试高频: 消息去重策略

import { LRUCache } from 'lru-cache';
import { CACHE_CONFIG } from '@/constants/config';

/**
 * 消息去重器
 *
 * 职责:
 * 1. 防止重复消息显示
 * 2. 使用LRU Cache优化内存
 *
 * 面试考点:
 * - 为什么需要去重？（网络重传、重连恢复）
 * - 为什么用LRU？（限制内存，淘汰旧数据）
 * - 双重ID机制？（客户端ID + 服务端ID）
 */
class MessageDeduplicator {
  private cache: LRUCache<string, boolean>;

  constructor() {
    this.cache = new LRUCache<string, boolean>({
      max: CACHE_CONFIG.MAX_SIZE,      // 最多10000条
      ttl: CACHE_CONFIG.MAX_AGE,       // 1小时过期
    });
  }

  /**
   * 检查消息是否重复
   * @param messageId 客户端ID 或 服务端ID
   */
  isDuplicate(messageId: string): boolean {
    return this.cache.has(messageId);
  }

  /**
   * 标记消息为已接收
   */
  markAsReceived(messageId: string): void {
    this.cache.set(messageId, true);
  }

  /**
   * 批量标记
   */
  markBatchAsReceived(messageIds: string[]): void {
    messageIds.forEach(id => this.cache.set(id, true));
  }

  /**
   * 清空缓存
   */
  clear(): void {
    this.cache.clear();
  }

  /**
   * 获取缓存统计
   */
  getStats() {
    return {
      size: this.cache.size,
      max: this.cache.max,
    };
  }
}

// 单例模式
export const messageDeduplicator = new MessageDeduplicator();
