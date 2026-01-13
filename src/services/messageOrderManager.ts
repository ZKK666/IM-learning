// 🔥 面试高频: 消息排序策略（解决时钟不同步问题）

import type { Message } from '@/types/message';

/**
 * 消息排序管理器
 *
 * 职责:
 * 1. 保证消息顺序正确
 * 2. 检测消息缺失
 * 3. 二分插入优化
 *
 * 面试考点:
 * - 分布式系统时钟不同步问题
 * - Lamport Clock（逻辑时钟）
 * - 混合排序策略（sequence + timestamp + localTimestamp）
 */
class MessageOrderManager {
  /**
   * 🔥 面试重点: 消息排序的核心规则
   *
   * 场景划分:
   * 1. 已确认消息: 使用服务器sequence（绝对可靠）
   * 2. 待发送消息: 使用localTimestamp（乐观UI）
   *
   * 排序策略:
   * - 都有sequence: 按sequence排序
   * - 都没sequence: 按localTimestamp排序
   * - 混合情况: 比较时间戳（待发送 vs 已确认）
   */
  sortMessages(messages: Message[]): Message[] {
    return messages.sort((a, b) => this.compareMessages(a, b));
  }

  /**
   * 比较两条消息的顺序
   * 返回值: <0 表示a在前, >0 表示a在后, =0 表示相等
   */
  private compareMessages(a: Message, b: Message): number {
    const aHasSeq = a.sequence !== undefined;
    const bHasSeq = b.sequence !== undefined;

    // 情况1: 都有sequence，使用sequence排序
    if (aHasSeq && bHasSeq) {
      return a.sequence! - b.sequence!;
    }

    // 情况2: 都没有sequence，使用localTimestamp排序
    if (!aHasSeq && !bHasSeq) {
      return a.localTimestamp - b.localTimestamp;
    }

    // 情况3: 混合比较（一个有sequence一个没有）
    // 比较待发送消息的localTimestamp和已确认消息的timestamp
    if (aHasSeq && !bHasSeq) {
      // a已确认，b待发送
      return (a.timestamp || a.localTimestamp) - b.localTimestamp;
    } else {
      // b已确认，a待发送
      return a.localTimestamp - (b.timestamp || b.localTimestamp);
    }
  }

  /**
   * 插入消息到有序列表（二分查找插入位置）
   * 时间复杂度: O(log n) + O(n) = O(n)
   */
  insertMessage(message: Message, messageList: Message[]): Message[] {
    const index = this.findInsertPosition(message, messageList);
    messageList.splice(index, 0, message);
    return messageList;
  }

  /**
   * 二分查找插入位置
   */
  private findInsertPosition(message: Message, list: Message[]): number {
    let left = 0;
    let right = list.length;

    while (left < right) {
      const mid = Math.floor((left + right) / 2);
      const comparison = this.compareMessages(list[mid], message);

      if (comparison < 0) {
        left = mid + 1;
      } else {
        right = mid;
      }
    }

    return left;
  }

  /**
   * 🔥 检测消息缺失（通过sequence不连续）
   *
   * 面试考点: 如何发现消息丢失？
   * 答: 检测sequence是否连续
   */
  detectMissingMessages(messages: Message[]): number[] {
    const missing: number[] = [];
    const messagesWithSeq = messages.filter(m => m.sequence !== undefined);

    if (messagesWithSeq.length < 2) return missing;

    // 按sequence排序
    messagesWithSeq.sort((a, b) => a.sequence! - b.sequence!);

    for (let i = 1; i < messagesWithSeq.length; i++) {
      const expectedSeq = messagesWithSeq[i - 1].sequence! + 1;
      const actualSeq = messagesWithSeq[i].sequence!;

      // 发现sequence不连续，说明有消息缺失
      if (actualSeq > expectedSeq) {
        for (let seq = expectedSeq; seq < actualSeq; seq++) {
          missing.push(seq);
        }
      }
    }

    return missing;
  }
}

// 单例模式
export const messageOrderManager = new MessageOrderManager();
