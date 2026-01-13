# 快速开始

## 安装依赖

```bash
npm install
```

## 启动开发服务器

```bash
npm run dev
```

然后打开浏览器访问 http://localhost:5173

## 项目结构

```
src/
├── components/          # UI组件
│   ├── ConnectionStatus.tsx   # 连接状态指示器
│   ├── MessageItem.tsx        # 单条消息组件
│   ├── MessageList.tsx        # 消息列表（虚拟滚动）
│   ├── MessageInput.tsx       # 消息输入框
│   └── ConversationItem.tsx   # 会话列表项
│
├── hooks/              # 自定义Hooks
│   ├── useConnection.ts        # 连接管理
│   ├── useMessages.ts          # 消息管理
│   ├── useSendMessage.ts       # 发送消息
│   ├── useVirtualList.ts       # 虚拟滚动
│   └── useConversations.ts     # 会话管理
│
├── services/           # 核心业务逻辑
│   ├── connectionStateMachine.ts   # 状态机
│   ├── messageDeduplicator.ts      # 消息去重
│   ├── messageOrderManager.ts      # 消息排序
│   ├── authManager.ts              # Token管理
│   ├── tabCoordinator.ts           # 多标签页协调
│   ├── heartbeatManager.ts         # 心跳检测
│   ├── reconnectionManager.ts      # 重连管理
│   ├── networkMonitor.ts           # 网络监听
│   ├── messageQueue.ts             # 消息队列
│   └── socketService.ts            # WebSocket服务
│
├── stores/             # 状态管理
│   ├── connectionStore.ts      # 连接状态
│   ├── messageStore.ts         # 消息状态
│   └── conversationStore.ts    # 会话状态
│
├── types/              # TypeScript类型定义
├── constants/          # 常量配置
└── utils/              # 工具函数
```

## 核心功能演示

### 1. 多标签页Leader选举

打开多个标签页，观察控制台输出：

```
👑 当前标签页成为Leader (abc123)
```

只有Leader标签页会建立WebSocket连接。关闭Leader标签页后，其他Follower会自动成为新Leader。

### 2. 连接状态管理

查看页面顶部的连接状态指示器：
- 🟢 绿色 = 已连接
- 🔵 蓝色 = 连接中
- 🟡 黄色 = 重连中
- 🔴 红色 = 断开连接

### 3. 消息发送

在输入框输入消息，按Enter发送：
- 消息会立即显示（乐观更新）
- 显示"发送中"状态
- 收到服务器ACK后显示"已发送"
- 如果失败，显示"失败"并可重试

### 4. 虚拟滚动

当消息数量超过100条时，虚拟滚动会自动优化性能：
- 只渲染可见区域的消息
- 滚动流畅不卡顿
- 支持上拉加载更多

## 配置服务器地址

编辑 `.env` 文件，修改WebSocket服务器地址：

```env
VITE_SOCKET_URL=ws://localhost:3000
VITE_API_URL=http://localhost:3000
```

## 面试演示要点

### 1. 架构设计

**问**: 如何设计一个可靠的IM系统？

**答**:
- 使用有限状态机管理连接状态，保证状态转换的正确性
- 实现消息队列 + ACK机制，保证消息不丢失
- 使用去重器 + serverId，保证消息不重复
- 使用sequence排序，解决分布式时钟不同步问题

**演示**: 打开 `src/services/connectionStateMachine.ts` 讲解状态机实现

### 2. 性能优化

**问**: 长消息列表如何优化性能？

**答**:
- 使用虚拟滚动，只渲染可见区域
- 计算startIndex = scrollTop / itemHeight
- 只渲染 [startIndex - overscan, endIndex + overscan]
- 使用transform: translateY()定位

**演示**: 打开 `src/hooks/useVirtualList.ts` 讲解虚拟滚动原理

### 3. 多标签页协调

**问**: 如何避免多个标签页重复连接？

**答**:
- 使用Web Locks API实现分布式锁
- Leader获取锁并建立连接
- Follower通过BroadcastChannel接收消息
- Leader关闭时，Follower自动抢锁成为新Leader

**演示**: 打开多个标签页，关闭Leader观察Follower接管

### 4. 可靠性保障

**问**: 如何保证消息不丢失？

**答**:
1. 消息立即持久化到LocalStorage
2. 发送到服务器，等待ACK
3. 10秒未收到ACK，标记为超时
4. 指数退避重试3次
5. 失败后标记为failed，用户可手动重试

**演示**: 打开 `src/services/messageQueue.ts` 讲解队列管理

### 5. 心跳机制

**问**: 为什么需要心跳？如何设计参数？

**答**:
- TCP保活时间太长（2小时），无法及时发现断连
- 设计：30s发送ping，10s等待pong，允许2次丢失
- 后台模式降低到60s，节省资源
- 连续超时后触发重连

**演示**: 打开 `src/services/heartbeatManager.ts` 讲解心跳实现

## 常见问题

### Q: 为什么使用Zustand而不是Redux？

A:
- Zustand更轻量（~1KB vs ~7KB）
- API更简洁，学习成本低
- TypeScript支持更好
- 内置persist中间件

### Q: 虚拟滚动如何处理动态高度？

A:
- 使用estimatedItemHeight作为初始高度
- 渲染后测量真实高度并缓存
- 滚动时累加前面所有项的高度
- 详见 `useDynamicVirtualList`

### Q: 如何测试断线重连？

A:
1. 打开开发者工具 → Network
2. 选择 Offline 模式
3. 观察页面显示"未连接"
4. 恢复网络
5. 观察自动重连流程

## 扩展开发

### 添加新的消息类型

1. 在 `src/types/message.ts` 添加类型定义
2. 在 `MessageItem.tsx` 添加渲染逻辑
3. 在 `useSendMessage.ts` 添加发送Hook

### 添加新的状态

1. 在对应的store中添加状态字段
2. 创建对应的Hook
3. 在组件中使用

### 集成真实服务器

修改 `src/services/socketService.ts` 中的事件监听，适配服务器API。

## 更多资源

- [DESIGN.md](./DESIGN.md) - 详细技术设计文档
- [README.md](./README.md) - 项目介绍
- [PROGRESS.md](./PROGRESS.md) - 开发进度
