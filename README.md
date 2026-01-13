# IM-learning

> 前端 IM 系统面试准备项目 - 展示 WebSocket 实时通信、消息可靠性、多标签页协调等核心技术

## 📋 项目定位

本项目是一个**面试准备项目**，重点展示前端 IM（即时通讯）系统的核心技术实现，覆盖以下面试高频考点：

- 🔥 WebSocket 连接稳定性（心跳、重连、状态机）
- 🔥 消息可靠性保证（去重、排序、队列、持久化）
- 🔥 多标签页协调（Leader 选举、BroadcastChannel）
- 🔥 大数据量性能优化（虚拟滚动、LRU Cache、分批加载）
- 🔥 前端安全（Token 管理、XSS 防护）

## 🎯 核心技术亮点

### 1. 连接管理
- **有限状态机（FSM）**: 管理 5 种连接状态转换，防止状态混乱
- **指数退避重连**: `Math.min(2^n * 1000, 30000)`，最多重连 10 次
- **心跳机制**: 30s 间隔 + 10s 超时 + 允许连续错过 2 次
- **网络监听**: 监听 online/offline + 网络类型切换 + 定期 ping 测试

### 2. 消息可靠性
- **双重去重**: 客户端 UUID + 服务端 serverId
- **消息排序**: 服务端 sequence（单调递增）解决时钟不同步
- **消息队列**: 持久化到 LocalStorage，页面刷新后自动恢复
- **离线消息**: 分批同步（每批 100 条）+ 进度显示 + 限制最大 5000 条

### 3. 多标签页协调 ⭐
- **Leader 选举**: Web Locks API 实现分布式锁（无竞态条件）
- **降级方案**: LocalStorage + 心跳检测（兼容老浏览器）
- **消息同步**: Leader 通过 BroadcastChannel 广播给 Follower

### 4. 性能优化
- **虚拟滚动**: react-window 处理万级消息列表
- **LRU Cache**: 消息去重使用 LRU，最多缓存 10000 条
- **按需加载**: 切换会话时才从 IndexedDB 加载历史消息
- **防抖优化**: 已读回执 500ms 防抖 + 批量发送

### 5. 高级特性
- **Token 管理**: RefreshToken 自动刷新 + 过期跳转登录
- **文件上传**: 分片上传（1MB/片）+ 断点续传 + 进度回调
- **消息重传**: 重连后查询待确认消息状态，选择性重发

## 🛠 技术栈

- **前端框架**: React 18 + TypeScript 5.0+
- **状态管理**: Zustand (with persist middleware)
- **实时通信**: Socket.io Client 4.x
- **UI 组件**: Tailwind CSS 3.x
- **数据持久化**: IndexedDB (localforage)
- **虚拟滚动**: react-window
- **Mock 服务**: Socket.io Server（开发环境）

## 🚀 快速开始

### 环境要求

- Node.js >= 16.0.0
- npm >= 8.0.0

### 安装依赖

```bash
npm install
```

### 启动开发服务器

```bash
npm run dev
```

启动成功后，打开浏览器访问：**http://localhost:5173**

### 构建生产版本

```bash
npm run build
```

构建产物在 `dist/` 目录下。

### 配置 WebSocket 服务器

修改 `.env` 文件配置服务器地址：

```env
VITE_SOCKET_URL=ws://localhost:3000
VITE_API_URL=http://localhost:3000
```

### 测试多标签页协调

1. 启动项目后，打开多个浏览器标签页
2. 观察控制台输出，只有 Leader 标签页会显示 `👑 成功获取Leader锁`
3. 关闭 Leader 标签页，观察其他 Follower 自动成为新 Leader

### 主要功能

- **首页**: 展示项目核心技术点和面试准备提示
- **聊天界面**: 点击"查看聊天界面演示"进入完整聊天界面
- **连接状态**: 页面顶部实时显示连接状态（已连接/连接中/重连中/断开）
- **多标签页**: 只有 Leader 标签页建立 WebSocket 连接
- **消息发送**: 输入框支持 Enter 发送，Shift+Enter 换行

## 📂 项目结构

```
src/
├── components/          # UI组件
│   ├── common/         # 通用组件（Button, Input, Toast）
│   ├── chat/           # 聊天组件（MessageList, MessageInput）
│   └── layout/         # 布局组件
├── services/           # 核心服务层 ⭐
│   ├── socketService.ts          # WebSocket管理
│   ├── tabCoordinator.ts         # 多标签页协调
│   ├── connectionStateMachine.ts # 连接状态机
│   ├── heartbeatManager.ts       # 心跳管理
│   ├── reconnectionManager.ts    # 重连管理
│   ├── messageQueue.ts           # 消息队列
│   ├── messageOrderManager.ts    # 消息排序
│   ├── offlineMessageSync.ts     # 离线消息同步
│   └── authManager.ts            # Token管理
├── stores/             # Zustand状态管理
│   ├── connectionStore.ts
│   ├── messageStore.ts
│   └── conversationStore.ts
├── hooks/              # 自定义Hooks
├── types/              # TypeScript类型定义
└── utils/              # 工具函数
```

## 📖 详细文档

完整技术设计方案请查看：[DESIGN.md](./DESIGN.md)

## 🎓 面试常见问题

### Q1: WebSocket 如何保证连接稳定性？
**答**: 三层保障
1. **心跳机制**: 30s 发送 ping，10s 未收到 pong 计为超时，连续 2 次超时触发重连
2. **指数退避重连**: 延迟时间 = `Math.min(2^n * 1000, 30000)`，最多重连 10 次
3. **网络监听**: 监听 online/offline 事件 + Navigator.connection 变化 + 定期 ping 测试

### Q2: 如何解决消息顺序问题？
**答**: 服务端单调递增 sequence + 混合排序策略
- 问题：客户端时钟可能不准确（用户手动修改时间）
- 方案：服务端为每条消息分配 sequence（全局单调递增）
- 排序规则：优先使用 sequence，其次 timestamp，最后 localTimestamp

### Q3: 多标签页为什么只建立一个连接？
**答**: 节省资源 + 避免消息重复
- 使用 **Web Locks API** 实现 Leader 选举（无竞态条件）
- Leader 标签页建立 WebSocket，Follower 通过 BroadcastChannel 接收消息
- Leader 关闭时，锁自动释放，其他标签页竞争成为新 Leader

### Q4: 如何保证消息不丢失？
**答**: 三层保障
1. **消息队列**: 持久化到 LocalStorage，页面刷新后恢复
2. **ACK 机制**: 10s 内未收到 ACK，自动重试（最多 3 次）
3. **重连恢复**: 重连后查询待确认消息状态，选择性重发

### Q5: 如何处理大量离线消息？
**答**: 分批同步 + 限制数量 + 进度显示
- 查询离线消息总数，超过 5000 条只同步最近 5000 条
- 分批拉取（每批 100 条），显示同步进度
- 优先更新会话列表，只将当前会话消息加载到内存

### Q6: 虚拟滚动如何实现？
**答**: 使用 react-window
- 只渲染可视区域 + 上下各 5 条缓冲区
- 支持动态高度（不同类型消息高度不同）
- 滚动到底部自动标记已读

### Q7: Token 如何管理？
**答**: RefreshToken 机制
- AccessToken 过期时间短（2 小时），RefreshToken 长（7 天）
- 定时检查（每分钟）+ 请求前检查，提前 5 分钟刷新
- 刷新失败自动跳转登录页

## 🔧 开发计划

- [ ] Week 1-2: 连接稳定性（状态机、心跳、重连）
- [ ] Week 3: 消息可靠性（队列、去重、排序）
- [ ] Week 4: 状态管理与 Hooks
- [ ] Week 5: UI 组件开发
- [ ] Week 6: 高级特性（文件上传、已读回执）
- [ ] Week 7: 测试与优化

## 📝 License

MIT

---

**注意**: 本项目为面试准备项目，重点在于展示核心技术实现思路，不包含完整的生产环境功能（如安全加密、服务端实现等）。
