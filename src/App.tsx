// 🔥 面试演示: 完整的IM应用示例

import { useEffect, useState } from 'react';
import {
  ConnectionStatus,
  MessageList,
  MessageInput,
  ConversationItem,
} from './components';
import {
  useConnection,
  useMessages,
  useSendTextMessage,
  useConversations,
} from './hooks';
import { tabCoordinator } from './services/tabCoordinator';

/**
 * 主应用组件
 *
 * 面试考点:
 * - 如何组织组件结构？（左右布局、会话列表 + 聊天窗口）
 * - 如何处理多标签页？（只有Leader显示连接）
 * - 如何实现响应式设计？
 */
function App() {
  const [currentConversationId, setCurrentConversationId] = useState<string>('conv-001');
  const [showDemo, setShowDemo] = useState(false);

  const { connected } = useConnection();
  const { conversations, totalUnreadCount } = useConversations();
  const { messages } = useMessages(currentConversationId);
  const { sendText, sending } = useSendTextMessage(currentConversationId);

  const isLeader = tabCoordinator.getIsLeader();
  const currentUserId = 'current-user-id'; // TODO: 从userStore获取

  useEffect(() => {
    console.log('🚀 IM-learning 项目已启动');
    console.log('📚 这是一个面试准备项目，展示前端IM系统核心技术');
    console.log('📖 查看 README.md 和 DESIGN.md 了解详细设计');
    console.log(`👤 当前标签页: ${isLeader ? 'Leader' : 'Follower'}`);
  }, [isLeader]);

  // 演示页面
  if (!showDemo) {
    return (
      <div className="flex h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="rounded-lg bg-white p-12 shadow-2xl max-w-2xl">
          <h1 className="mb-6 text-center text-4xl font-bold text-gray-800">
            IM Learning
          </h1>
          <p className="mb-4 text-center text-gray-600">
            前端 IM 系统面试准备项目
          </p>

          <div className="mt-8 rounded-lg bg-gray-50 p-6">
            <h2 className="mb-4 text-xl font-semibold text-gray-700">
              🎯 核心技术实现
            </h2>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="space-y-2">
                <p className="font-medium text-gray-700">架构设计</p>
                <ul className="ml-4 list-disc space-y-1 text-gray-600">
                  <li>连接状态机（FSM）</li>
                  <li>多标签页协调（Web Locks）</li>
                  <li>消息队列 + ACK</li>
                  <li>指数退避重连</li>
                </ul>
              </div>

              <div className="space-y-2">
                <p className="font-medium text-gray-700">性能优化</p>
                <ul className="ml-4 list-disc space-y-1 text-gray-600">
                  <li>虚拟滚动（长列表）</li>
                  <li>消息去重（LRU Cache）</li>
                  <li>心跳检测（30s/10s）</li>
                  <li>LocalStorage持久化</li>
                </ul>
              </div>

              <div className="space-y-2">
                <p className="font-medium text-gray-700">可靠性保障</p>
                <ul className="ml-4 list-disc space-y-1 text-gray-600">
                  <li>消息排序（sequence）</li>
                  <li>失败重试（3次）</li>
                  <li>网络监听</li>
                  <li>Token自动刷新</li>
                </ul>
              </div>

              <div className="space-y-2">
                <p className="font-medium text-gray-700">技术栈</p>
                <ul className="ml-4 list-disc space-y-1 text-gray-600">
                  <li>React 18 + TypeScript</li>
                  <li>Zustand（状态管理）</li>
                  <li>Socket.io-client</li>
                  <li>Tailwind CSS</li>
                </ul>
              </div>
            </div>

            <div className="mt-6 p-4 bg-blue-50 rounded-lg">
              <p className="text-sm text-blue-800">
                <strong>💡 面试准备提示:</strong>
              </p>
              <p className="text-sm text-blue-700 mt-2">
                本项目专注于前端IM核心技术实现，不包含UI美化。所有核心服务、Hooks和组件都已实现，
                可以直接用于面试讲解和演示。
              </p>
            </div>

            <div className="mt-4 space-y-2 text-xs text-gray-500">
              <p>
                <strong>多标签页协调:</strong> 当前标签页是{' '}
                <span className="font-semibold text-blue-600">
                  {isLeader ? 'Leader（会建立连接）' : 'Follower（不建立连接）'}
                </span>
              </p>
              <p>
                打开多个标签页测试 Leader 选举机制（关闭 Leader 标签页，Follower 会自动成为新 Leader）
              </p>
            </div>
          </div>

          <div className="mt-6 flex gap-4">
            <button
              onClick={() => setShowDemo(true)}
              className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium"
            >
              查看聊天界面演示
            </button>
          </div>

          <div className="mt-6 text-center text-sm text-gray-500">
            <p>
              📖 详细文档:{' '}
              <a
                href="./README.md"
                className="text-blue-600 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                README
              </a>
              {' | '}
              <a
                href="./DESIGN.md"
                className="text-blue-600 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                DESIGN
              </a>
            </p>
          </div>
        </div>
      </div>
    );
  }

  // 聊天界面
  return (
    <div className="flex h-screen bg-gray-100">
      {/* 左侧会话列表 */}
      <div className="w-80 bg-white border-r flex flex-col">
        {/* 头部 */}
        <div className="p-4 border-b">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-xl font-bold">消息</h1>
            {totalUnreadCount > 0 && (
              <span className="px-2 py-1 bg-red-500 text-white text-xs rounded-full">
                {totalUnreadCount}
              </span>
            )}
          </div>
          <button
            onClick={() => setShowDemo(false)}
            className="text-sm text-blue-600 hover:underline"
          >
            ← 返回首页
          </button>
        </div>

        {/* 连接状态 */}
        <ConnectionStatus />

        {/* 会话列表 */}
        <div className="flex-1 overflow-y-auto">
          {conversations.length > 0 ? (
            conversations.map((conv) => (
              <ConversationItem
                key={conv.id}
                conversation={conv}
                isActive={conv.id === currentConversationId}
                onClick={() => setCurrentConversationId(conv.id)}
              />
            ))
          ) : (
            <div className="p-4 text-center text-gray-500 text-sm">
              暂无会话
            </div>
          )}
        </div>
      </div>

      {/* 右侧聊天窗口 */}
      <div className="flex-1 flex flex-col">
        {currentConversationId ? (
          <>
            {/* 聊天头部 */}
            <div className="h-16 bg-white border-b px-6 flex items-center">
              <h2 className="text-lg font-semibold">
                {conversations.find((c) => c.id === currentConversationId)?.name || '聊天'}
              </h2>
            </div>

            {/* 消息列表 */}
            <div className="flex-1 overflow-hidden">
              <MessageList
                messages={messages}
                currentUserId={currentUserId}
                containerHeight={window.innerHeight - 64 - 80} // 减去header和input高度
                onRetry={(messageId) => {
                  console.log('重试消息:', messageId);
                }}
              />
            </div>

            {/* 消息输入框 */}
            <MessageInput
              onSend={sendText}
              disabled={!connected || sending}
              placeholder={connected ? '输入消息...' : '未连接'}
            />
          </>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400">
            请选择一个会话
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
