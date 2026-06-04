import express, { Request, Response } from 'express';
import * as http from 'http';
import cors from 'cors';
import * as path from 'path';
import * as fs from 'fs';
import { Server } from 'socket.io';
import { GameServer } from './GameServer';
import { AuthService } from './services/AuthService';
import { SocketHandler } from './socket/SocketHandler';

const PORT = process.env.PORT || 3001;
const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  },
  transports: ['polling', 'websocket'],
  allowEIO3: true
});

app.use(cors({
  origin: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

const gameServer = new GameServer();
const authService = new AuthService();
const socketHandler = new SocketHandler(io, gameServer, authService);

gameServer.startGameLoop();

setInterval(() => {
  socketHandler.broadcastGameTime();
}, 5000);

io.on('connection', (socket) => {
  socketHandler.handleConnection(socket);
});

app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    gameTime: gameServer.getGameTime(),
    players: gameServer.getAllPlayers().length
  });
});

app.get('/api/reports/:filename', (req: Request, res: Response) => {
  const filename = req.params.filename;
  const reportsDir = path.join(process.cwd(), 'reports');
  const filePath = path.join(reportsDir, filename);

  if (fs.existsSync(filePath)) {
    res.download(filePath);
  } else {
    res.status(404).json({ error: '报告不存在' });
  }
});

const reportsDir = path.join(process.cwd(), 'reports');
if (!fs.existsSync(reportsDir)) {
  fs.mkdirSync(reportsDir, { recursive: true });
}

const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

server.listen(PORT, '0.0.0.0', () => {
  console.log('========================================');
  console.log('  太空殖民与星际贸易系统 - 后端服务');
  console.log('========================================');
  console.log(`服务端口: ${PORT}`);
  console.log(`API地址: http://localhost:${PORT}`);
  console.log(`Socket.IO: ws://localhost:${PORT}`);
  console.log('========================================');
  console.log('游戏主循环已启动...');
  console.log('等待客户端连接...');
  console.log('========================================');
});

process.on('SIGINT', () => {
  console.log('\n正在关闭服务器...');
  gameServer.stopGameLoop();
  server.close(() => {
    console.log('服务器已关闭');
    process.exit(0);
  });
});
