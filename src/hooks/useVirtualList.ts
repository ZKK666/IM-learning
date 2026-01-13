// 🔥 面试高频: 虚拟滚动实现

import { useState, useEffect, useCallback, useRef, useMemo } from 'react';

/**
 * 虚拟列表配置
 */
interface VirtualListOptions {
  /** 列表总长度 */
  itemCount: number;
  /** 每项高度（固定高度） */
  itemHeight: number;
  /** 容器高度 */
  containerHeight: number;
  /** 预渲染的项数（上下各多渲染几项，避免快速滚动时白屏） */
  overscan?: number;
}

/**
 * 虚拟列表Hook
 *
 * 面试考点:
 * - 长列表性能优化方案？（虚拟滚动）
 * - 虚拟滚动原理？（只渲染可见区域 + overscan）
 * - 如何计算可见区域？（scrollTop / itemHeight）
 * - 如何处理动态高度？（需要维护高度缓存）
 *
 * 实现原理:
 * 1. 容器使用相对定位，设置固定高度和overflow: auto
 * 2. 内部创建一个高度为 totalHeight = itemCount * itemHeight 的占位元素
 * 3. 根据 scrollTop 计算可见区域的起始和结束索引
 * 4. 只渲染可见区域的元素 + overscan
 * 5. 使用 transform: translateY() 定位每个元素
 *
 * @example
 * ```tsx
 * function MessageList({ messages }) {
 *   const { virtualItems, totalHeight, scrollToIndex } = useVirtualList({
 *     itemCount: messages.length,
 *     itemHeight: 80,
 *     containerHeight: 600,
 *     overscan: 5,
 *   });
 *
 *   return (
 *     <div style={{ height: 600, overflow: 'auto' }} onScroll={handleScroll}>
 *       <div style={{ height: totalHeight, position: 'relative' }}>
 *         {virtualItems.map(({ index, style }) => (
 *           <div key={index} style={style}>
 *             {messages[index].content}
 *           </div>
 *         ))}
 *       </div>
 *     </div>
 *   );
 * }
 * ```
 */
export function useVirtualList(options: VirtualListOptions) {
  const { itemCount, itemHeight, containerHeight, overscan = 3 } = options;

  const [scrollTop, setScrollTop] = useState(0);
  const containerRef = useRef<HTMLElement | null>(null);

  // 🔥 计算总高度
  const totalHeight = useMemo(() => {
    return itemCount * itemHeight;
  }, [itemCount, itemHeight]);

  // 🔥 计算可见区域
  const { startIndex, endIndex } = useMemo(() => {
    const visibleStartIndex = Math.floor(scrollTop / itemHeight);
    const visibleEndIndex = Math.ceil((scrollTop + containerHeight) / itemHeight);

    // 加上overscan（预渲染）
    const start = Math.max(0, visibleStartIndex - overscan);
    const end = Math.min(itemCount - 1, visibleEndIndex + overscan);

    return {
      startIndex: start,
      endIndex: end,
    };
  }, [scrollTop, itemHeight, containerHeight, itemCount, overscan]);

  // 🔥 生成虚拟项
  const virtualItems = useMemo(() => {
    const items = [];

    for (let index = startIndex; index <= endIndex; index++) {
      items.push({
        index,
        offsetTop: index * itemHeight,
        style: {
          position: 'absolute' as const,
          top: 0,
          left: 0,
          width: '100%',
          height: itemHeight,
          transform: `translateY(${index * itemHeight}px)`,
        },
      });
    }

    return items;
  }, [startIndex, endIndex, itemHeight]);

  // 滚动事件处理
  const handleScroll = useCallback((e: React.UIEvent<HTMLElement>) => {
    const scrollTop = e.currentTarget.scrollTop;
    setScrollTop(scrollTop);
  }, []);

  // 滚动到指定索引
  const scrollToIndex = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth') => {
      if (!containerRef.current) return;

      const offsetTop = index * itemHeight;
      containerRef.current.scrollTo({
        top: offsetTop,
        behavior,
      });
    },
    [itemHeight]
  );

  // 滚动到底部
  const scrollToBottom = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      scrollToIndex(itemCount - 1, behavior);
    },
    [scrollToIndex, itemCount]
  );

  // 滚动到顶部
  const scrollToTop = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      scrollToIndex(0, behavior);
    },
    [scrollToIndex]
  );

  return {
    // 渲染数据
    virtualItems,
    totalHeight,

    // 滚动控制
    handleScroll,
    scrollToIndex,
    scrollToBottom,
    scrollToTop,

    // 容器引用
    containerRef,

    // 调试信息
    debug: {
      scrollTop,
      startIndex,
      endIndex,
      visibleCount: endIndex - startIndex + 1,
      totalCount: itemCount,
    },
  };
}

/**
 * 🔥 面试扩展: 动态高度虚拟列表Hook
 *
 * 与固定高度的区别:
 * - 需要维护每项的实际高度缓存
 * - 需要测量每项的高度
 * - 计算offsetTop时需要累加前面所有项的高度
 *
 * 实现难点:
 * - 初始渲染时不知道高度，需要先用预估高度
 * - 测量完成后更新缓存
 * - 滚动位置可能需要调整（避免跳动）
 */
export function useDynamicVirtualList(options: {
  itemCount: number;
  estimatedItemHeight: number;
  containerHeight: number;
  overscan?: number;
}) {
  const { itemCount, estimatedItemHeight, containerHeight, overscan = 3 } = options;

  const [scrollTop, setScrollTop] = useState(0);
  const heightCache = useRef<Map<number, number>>(new Map());
  const containerRef = useRef<HTMLElement | null>(null);

  // 获取项的高度（有缓存则用缓存，否则用预估）
  const getItemHeight = useCallback(
    (index: number) => {
      return heightCache.current.get(index) || estimatedItemHeight;
    },
    [estimatedItemHeight]
  );

  // 设置项的高度
  const setItemHeight = useCallback((index: number, height: number) => {
    heightCache.current.set(index, height);
  }, []);

  // 计算总高度
  const totalHeight = useMemo(() => {
    let height = 0;
    for (let i = 0; i < itemCount; i++) {
      height += getItemHeight(i);
    }
    return height;
  }, [itemCount, getItemHeight]);

  // 根据scrollTop查找startIndex（二分查找）
  const findStartIndex = useCallback(
    (scrollTop: number) => {
      let offset = 0;
      for (let i = 0; i < itemCount; i++) {
        const height = getItemHeight(i);
        if (offset + height > scrollTop) {
          return i;
        }
        offset += height;
      }
      return itemCount - 1;
    },
    [itemCount, getItemHeight]
  );

  // 计算可见区域
  const { startIndex, endIndex } = useMemo(() => {
    const start = Math.max(0, findStartIndex(scrollTop) - overscan);

    let offset = 0;
    for (let i = 0; i < start; i++) {
      offset += getItemHeight(i);
    }

    let end = start;
    while (end < itemCount && offset < scrollTop + containerHeight + overscan * estimatedItemHeight) {
      offset += getItemHeight(end);
      end++;
    }

    return {
      startIndex: start,
      endIndex: Math.min(itemCount - 1, end),
    };
  }, [scrollTop, containerHeight, itemCount, overscan, estimatedItemHeight, findStartIndex, getItemHeight]);

  // 生成虚拟项
  const virtualItems = useMemo(() => {
    const items = [];
    let offsetTop = 0;

    // 计算startIndex之前的总高度
    for (let i = 0; i < startIndex; i++) {
      offsetTop += getItemHeight(i);
    }

    // 生成可见项
    for (let index = startIndex; index <= endIndex; index++) {
      const height = getItemHeight(index);

      items.push({
        index,
        offsetTop,
        height,
        style: {
          position: 'absolute' as const,
          top: 0,
          left: 0,
          width: '100%',
          height,
          transform: `translateY(${offsetTop}px)`,
        },
      });

      offsetTop += height;
    }

    return items;
  }, [startIndex, endIndex, getItemHeight]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const scrollToIndex = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth') => {
      if (!containerRef.current) return;

      let offsetTop = 0;
      for (let i = 0; i < index; i++) {
        offsetTop += getItemHeight(i);
      }

      containerRef.current.scrollTo({
        top: offsetTop,
        behavior,
      });
    },
    [getItemHeight]
  );

  return {
    virtualItems,
    totalHeight,
    handleScroll,
    scrollToIndex,
    containerRef,
    setItemHeight, // 暴露给外部，让外部可以更新高度缓存
  };
}
