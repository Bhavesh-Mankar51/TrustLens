import { WebSocketServer } from 'ws';

let wss = null;
let clients = new Set();

export function initWebSocketServer(httpServer) {
  wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws, req) => {
    clients.add(ws);
    console.log(`[WS] Client connected | total=${clients.size}`);

    ws.on('close', () => {
      clients.delete(ws);
      console.log(`[WS] Client disconnected | total=${clients.size}`);
    });

    ws.on('error', (err) => {
      console.error('[WS] Client error:', err.message);
      clients.delete(ws);
    });

    ws.send(JSON.stringify({ type: 'connected', message: 'TrustLens real-time feed active' }));
  });

  setInterval(() => {
    for (const ws of clients) {
      if (ws.readyState === ws.OPEN) {
        ws.ping();
      } else {
        clients.delete(ws);
      }
    }
  }, 30000);

  console.log('[WS] WebSocket server initialized on /ws');
  return wss;
}

export function broadcast(event) {
  const payload = JSON.stringify(event);
  let sent = 0;
  for (const ws of clients) {
    if (ws.readyState === ws.OPEN) {
      ws.send(payload);
      sent++;
    }
  }
  if (sent > 0) {
    console.log(`[WS] Broadcast to ${sent} client(s): ${event.type}`);
  }
}
