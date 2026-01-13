// 简单的 Socket.io 测试服务器
const { createServer } = require('http');
const { Server } = require('socket.io');

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
});

// 存储在线用户
const onlineUsers = new Map();

// 消息ID计数器
let messageIdCounter = 1;
let sequenceCounter = 1;

console.log('🚀 Socket.io 服务器启动中...');

io.on('connection', (socket) => {
  console.log(`✅ 客户端连接: ${socket.id}`);

  // 认证
  const token = socket.handshake.auth.token;
  console.log(`🔐 Token: ${token}`);

  // 模拟用户信息
  const userId = `user-${Math.floor(Math.random() * 1000)}`;
  onlineUsers.set(socket.id, { userId, socketId: socket.id });

  // 发送认证成功
  socket.emit('auth:success', {
    userId,
    message: '认证成功',
  });

  // 📨 处理发送消息
  socket.on('message:send', (message, callback) => {
    console.log('📨 收到消息:', message.id);

    // 模拟服务器处理延迟
    setTimeout(() => {
      // 生成服务器ID和序列号
      const serverId = `msg-${messageIdCounter++}`;
      const sequence = sequenceCounter++;
      const timestamp = Date.now();

      // 发送ACK确认
      socket.emit('message:ack', {
        messageId: message.id,
        serverId,
        timestamp,
        sequence,
      });

      console.log(`✅ 消息ACK: ${message.id} -> ${serverId}`);

      // 回调确认
      if (callback) {
        callback({ success: true, serverId, sequence });
      }

      // 广播消息给其他用户（模拟群聊）
      socket.broadcast.emit('message:receive', {
        ...message,
        serverId,
        timestamp,
        sequence,
      });
    }, 100);
  });

  // 🏓 处理心跳 ping
  socket.on('ping', (data, callback) => {
    console.log('🏓 收到ping');
    // 立即响应 pong
    socket.emit('pong', { timestamp: Date.now() });

    if (callback) {
      callback();
    }
  });

  // 👤 用户上线通知
  socket.broadcast.emit('user:online', {
    userId,
    socketId: socket.id,
  });

  // 📖 消息已读
  socket.on('message:read', (data) => {
    console.log('📖 消息已读:', data.messageId);
  });

  // 🔌 断开连接
  socket.on('disconnect', (reason) => {
    console.log(`❌ 客户端断开: ${socket.id}, 原因: ${reason}`);

    const user = onlineUsers.get(socket.id);
    if (user) {
      onlineUsers.delete(socket.id);

      // 通知其他用户
      socket.broadcast.emit('user:offline', {
        userId: user.userId,
      });
    }
  });

  // 错误处理
  socket.on('error', (error) => {
    console.error('❌ Socket错误:', error);
  });
});

const PORT = 3000;
httpServer.listen(PORT, () => {
  console.log(`✅ Socket.io 服务器运行在 http://localhost:${PORT}`);
  console.log(`📡 等待客户端连接...`);
});

// 优雅关闭
process.on('SIGTERM', () => {
  console.log('👋 服务器关闭中...');
  httpServer.close(() => {
    console.log('✅ 服务器已关闭');
    process.exit(0);
  });
});
