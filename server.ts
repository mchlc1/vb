import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import {
  MultiplayerRoomManager,
  type ClientTransport,
} from './server/multiplayerRoomManager.ts';
import { type ClientWsMessage, type ServerWsMessage } from './src/game/multiplayerProtocol.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

async function bootstrap(): Promise<void> {
  const app = express();
  app.use(express.json());

  const roomManager = new MultiplayerRoomManager();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: roomManager.listPublicRooms() });
  });

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws: WebSocket) => {
    const transport: ClientTransport = {
      send: (msg: ServerWsMessage) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(msg));
        }
      },
    };

    roomManager.registerConnection(transport);

    ws.on('message', (rawData) => {
      try {
        const text = typeof rawData === 'string' ? rawData : rawData.toString('utf8');
        if (text.length > 8192) {
          transport.send({ type: 'error', message: 'Payload terlalu besar.' });
          return;
        }
        const parsed = JSON.parse(text) as ClientWsMessage;
        if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
          transport.send({ type: 'error', message: 'Format pesan tidak valid.' });
          return;
        }
        roomManager.handleMessage(transport, parsed);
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
    clearInterval(simInterval);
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
