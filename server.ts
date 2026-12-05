import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import {
  MultiplayerRoomManager,
  type ClientTransport,
} from './server/multiplayerRoomManager.ts';
import { ProgressionStore } from './server/progressionStore.ts';
import { validateClientWsMessage, type ServerWsMessage } from './src/game/multiplayerProtocol.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface AliveWebSocket extends WebSocket {
  isAlive?: boolean;
}

async function bootstrap(): Promise<void> {
  const app = express();
  app.use(express.json());

  const roomManager = new MultiplayerRoomManager();
  const progressionStore = new ProgressionStore();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listPublicRooms() });
  });

  app.get('/api/progression/leaderboard', (_req, res) => {
    res.json({ entries: progressionStore.getLeaderboard(30) });
  });

  app.post('/api/progression/sync', (req, res) => {
    const result = progressionStore.upsertEntry(req.body);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ entry: result.entry, entries: progressionStore.getLeaderboard(30) });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 8192,
  });

  wss.on('connection', (ws: AliveWebSocket) => {
    ws.isAlive = true;
    const transport: ClientTransport = {
      send: (msg: ServerWsMessage) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(msg));
        }
      },
    };

    roomManager.registerConnection(transport);

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (rawData) => {
      ws.isAlive = true;
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        if (text.length > 8192) {
          transport.send({ type: 'error', message: 'Payload terlalu besar.' });
          return;
        }
        const parsed: unknown = JSON.parse(text);
        const validated = validateClientWsMessage(parsed);
        if (!validated.ok) {
          transport.send({ type: 'error', message: validated.error });
          return;
        }
        roomManager.handleMessage(transport, validated.message);
      } catch {
        transport.send({ type: 'error', message: 'Gagal memproses pesan JSON.' });
      }
    });

    ws.on('close', () => {
      roomManager.unregisterConnection(transport);
    });

    ws.on('error', () => {
      roomManager.unregisterConnection(transport);
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const client of wss.clients) {
      const aliveWs = client as AliveWebSocket;
      if (aliveWs.isAlive === false) {
        aliveWs.terminate();
        continue;
      }
      aliveWs.isAlive = false;
      try {
        aliveWs.ping();
      } catch {
        aliveWs.terminate();
      }
    }
  }, 15_000);

  // Authoritative 60Hz multiplayer combat loop
  let lastTickMs = Date.now();
  const simInterval = setInterval(() => {
    const now = Date.now();
    const dt = Math.max(0.001, (now - lastTickMs) / 1000);
    lastTickMs = now;
    roomManager.tickRooms(dt, now);
  }, 1000 / 60);

  if (isProd) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Aether Blade server running at http://0.0.0.0:${PORT} (${isProd ? 'prod' : 'dev'})`);
  });

  const shutdown = () => {
    clearInterval(heartbeatInterval);
    clearInterval(simInterval);
    progressionStore.flushSync();
    wss.close();
    httpServer.close();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

bootstrap().catch((err) => {
  console.error('Failed to start Aether Blade server:', err);
  process.exit(1);
});
