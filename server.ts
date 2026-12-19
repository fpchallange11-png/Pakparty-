import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { AppError, store } from './server/store.ts';
import { ModerationAction, SuspendDuration, UserRole } from './src/shared/types.ts';

interface AuthReq extends Request {
  userId?: string;
  rawToken?: string;
}

interface WsMeta {
  ws: WebSocket;
  userId: string;
  roomId: string | null;
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '5mb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const wsClients = new Set<WsMeta>();

function sendWs(ws: WebSocket, event: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ event, payload }));
  }
}

function broadcastRoom(roomId: string, event: string, payload: unknown) {
  for (const c of wsClients) {
    if (c.roomId === roomId) sendWs(c.ws, event, payload);
  }
}

function broadcastUser(userId: string, event: string, payload: unknown) {
  for (const c of wsClients) {
    if (c.userId === userId) sendWs(c.ws, event, payload);
  }
}

function broadcastAll(event: string, payload: unknown) {
  for (const c of wsClients) sendWs(c.ws, event, payload);
}

function kickUserSockets(userId: string, reason: string) {
  for (const c of wsClients) {
    if (c.userId === userId) {
      sendWs(c.ws, 'auth:revoked', { reason });
      c.ws.close(4003, reason);
    }
  }
}

wss.on('connection', (ws) => {
  let meta: WsMeta | null = null;

  const timer = setTimeout(() => {
    if (!meta) {
      sendWs(ws, 'error', { message: 'Authentication timeout' });
      ws.close(4001, 'Unauthorized');
    }
  }, 10_000);

  ws.on('message', async (raw) => {
    try {
      const msg = JSON.parse(String(raw)) as { event: string; payload?: Record<string, unknown> };
      if (msg.event === 'auth') {
        const token = typeof msg.payload?.token === 'string' ? msg.payload.token : '';
        const user = store.getUserByToken(token);
        if (!user) {
          sendWs(ws, 'error', { message: 'Invalid session' });
          ws.close(4001, 'Unauthorized');
          return;
        }
        clearTimeout(timer);
        meta = { ws, userId: user.id, roomId: null };
        wsClients.add(meta);
        sendWs(ws, 'auth:ok', { userId: user.id });
        sendWs(ws, 'lobby:rooms', store.listRooms({ viewerId: user.id }));
        return;
      }

      if (!meta) return;
      const user = store.getUserById(meta.userId);
      if (!user) return ws.close(4001, 'Unauthorized');
      store.assertNotBlocked(user);

      if (msg.event === 'room:join' && typeof msg.payload?.roomId === 'string') {
        const nextId = msg.payload.roomId;
        if (meta.roomId && meta.roomId !== nextId) {
          const left = await store.leaveRoomMember(meta.roomId, meta.userId);
          if (left) broadcastRoom(meta.roomId, 'room:state', left);
        }
        const joined = await store.joinRoomMember(nextId, meta.userId);
        meta.roomId = nextId;
        broadcastRoom(nextId, 'room:state', joined);
        broadcastAll('lobby:rooms', store.listRooms());
        return;
      }

      if (msg.event === 'room:detach' && meta.roomId) {
        // Used after server-approved owner parked Leave: detaches socket without removing parked owner ID
        meta.roomId = null;
        broadcastAll('lobby:rooms', store.listRooms());
        return;
      }

      if (msg.event === 'room:leave' && meta.roomId) {
        const prev = meta.roomId;
        meta.roomId = null;
        const left = await store.leaveRoomMember(prev, meta.userId);
        if (left) broadcastRoom(prev, 'room:state', left);
        broadcastAll('lobby:rooms', store.listRooms());
        return;
      }

      if (
        msg.event === 'room:chat' &&
        meta.roomId &&
        typeof msg.payload?.text === 'string' &&
        msg.payload.text.trim()
      ) {
        const chat = await store.addRoomChat(meta.roomId, meta.userId, msg.payload.text);
        broadcastRoom(meta.roomId, 'room:chat', chat);
        return;
      }

      if (
        msg.event === 'room:reaction' &&
        meta.roomId &&
        typeof msg.payload?.reaction === 'string'
      ) {
        const allowed = ['heart', 'crown', 'flame', 'clap', 'star', 'sparkles'];
        const reaction = allowed.includes(msg.payload.reaction)
          ? msg.payload.reaction
          : 'heart';
        broadcastRoom(meta.roomId, 'room:reaction', {
          id: `rx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          userId: meta.userId,
          displayName: user.displayName,
          reaction,
        });
      }
    } catch (err) {
      sendWs(ws, 'error', { message: err instanceof Error ? err.message : 'Socket error' });
    }
  });

  ws.on('close', async () => {
    clearTimeout(timer);
    if (meta) {
      const m = meta;
      wsClients.delete(m);
      if (m.roomId) {
        const stillIn = Array.from(wsClients).some(
          (c) => c.userId === m.userId && c.roomId === m.roomId,
        );
        if (!stillIn) {
          const left = await store.leaveRoomMember(m.roomId, m.userId);
          if (left) broadcastRoom(m.roomId, 'room:state', left);
          broadcastAll('lobby:rooms', store.listRooms());
        }
      }
    }
  });
});

function extractBearer(req: Request): string | null {
  const h = req.headers.authorization;
  if (!h || !h.startsWith('Bearer ')) return null;
  return h.slice(7).trim() || null;
}

function requireAuth(req: AuthReq, res: Response, next: NextFunction) {
  try {
    const token = extractBearer(req);
    const user = store.getUserByToken(token);
    if (!user || !token) {
      res.status(401).json({ error: 'Please sign in first.' });
      return;
    }
    req.userId = user.id;
    req.rawToken = token;
    next();
  } catch (err) {
    if (err instanceof AppError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    res.status(401).json({ error: 'Your session has expired.' });
  }
}

function handleErr(res: Response, err: unknown) {
  if (err instanceof z.ZodError) {
    res.status(400).json({ error: err.issues[0]?.message ?? 'Please enter valid details.' });
    return;
  }
  if (err instanceof AppError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error('[PAK PARTY ERROR]', err);
  res.status(500).json({ error: 'Server error. Please try again.' });
}

// Config & Bootstrap
app.get('/api/bootstrap', (_req, res) => {
  res.json({
    hasManager: store.hasManager(),
    config: store.getConfig(),
  });
});

// Auth
app.post('/api/auth/register', async (req, res) => {
  try {
    const body = z
      .object({
        email: z.string().email('Please enter a valid Gmail or email address.'),
        password: z.string().min(6, 'Password must be at least 6 characters.'),
        displayName: z.string().min(2, 'Display name is required.').max(40),
        agreementAccepted: z.boolean(),
        claimManager: z.boolean().optional(),
      })
      .parse(req.body);
    res.status(201).json(await store.register(body));
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const body = z
      .object({
        identifier: z.string().min(2),
        password: z.string().min(1),
        agreementAccepted: z.boolean(),
      })
      .parse(req.body);
    res.json(await store.login(body));
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/auth/logout', requireAuth, async (req: AuthReq, res) => {
  try {
    if (req.rawToken) await store.logout(req.rawToken);
    res.json({ ok: true });
  } catch (err) {
    handleErr(res, err);
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthReq, res) => {
  const user = store.getUserById(req.userId!);
  if (!user) {
    res.status(404).json({ error: 'Account not found.' });
    return;
  }
  res.json({ user: store.toPrivateProfile(user) });
});

// Profile & Social
app.get('/api/users', requireAuth, (req: AuthReq, res) => {
  res.json({ users: store.listUsersPublic(req.userId) });
});

app.patch('/api/profile', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z
      .object({
        displayName: z.string().min(2).max(40).optional(),
        bio: z.string().max(200).optional(),
        avatarHue: z.number().min(0).max(360).optional(),
        age: z.number().int().min(13).max(99).nullable().optional(),
        gender: z.string().max(24).optional(),
        height: z.string().max(24).optional(),
        weight: z.string().max(24).optional(),
        language: z.string().max(32).optional(),
        photos: z.array(z.string()).max(6).optional(),
        profileCompleted: z.boolean().optional(),
        equippedFrameId: z.string().nullable().optional(),
        equippedEntryEffect: z.string().nullable().optional(),
      })
      .parse(req.body);
    res.json({ user: await store.updateProfile(req.userId!, body) });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/users/:id/follow', requireAuth, async (req: AuthReq, res) => {
  try {
    res.json(await store.toggleFollow(req.userId!, req.params.id));
  } catch (err) {
    handleErr(res, err);
  }
});

// Direct Messages & Official Announcements
app.get('/api/messages/threads', requireAuth, (req: AuthReq, res) => {
  res.json({ threads: store.listMessageThreads(req.userId!) });
});

app.get('/api/messages/official', requireAuth, (_req, res) => {
  res.json({ announcements: store.listOfficialAnnouncements() });
});

app.post('/api/messages/official', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z
      .object({
        title: z.string().min(2).max(100),
        body: z.string().min(2).max(500),
      })
      .parse(req.body);
    const announcement = await store.addOfficialAnnouncement(req.userId!, body.title, body.body);
    broadcastAll('official:new', announcement);
    res.status(201).json({ announcement });
  } catch (err) {
    handleErr(res, err);
  }
});

app.get('/api/messages/:peerId', requireAuth, async (req: AuthReq, res) => {
  try {
    res.json(await store.getConversation(req.userId!, req.params.peerId));
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/messages/send', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z
      .object({
        toUserId: z.string().min(2),
        text: z.string().max(600).optional(),
        imageUrl: z.string().nullable().optional(),
      })
      .parse(req.body);
    const message = await store.sendDirectMessage(req.userId!, body.toUserId, {
      text: body.text,
      imageUrl: body.imageUrl,
    });
    broadcastUser(message.fromUserId, 'user:dm', message);
    broadcastUser(message.toUserId, 'user:dm', message);
    res.status(201).json({ message });
  } catch (err) {
    handleErr(res, err);
  }
});

// BFF (100,000 Coins to set, FREE to remove)
app.post('/api/bff/set', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z.object({ targetUserId: z.string().min(2) }).parse(req.body);
    const user = await store.setBff(req.userId!, body.targetUserId);
    res.json({ user });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/bff/remove', requireAuth, async (req: AuthReq, res) => {
  try {
    const user = await store.removeBff(req.userId!);
    res.json({ user });
  } catch (err) {
    handleErr(res, err);
  }
});

// Store
app.post('/api/store/google-play-order', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z.object({ packageId: z.string().min(1) }).parse(req.body);
    const order = await store.createGooglePlayOrder(req.userId!, body.packageId);
    res.status(201).json({ order });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/store/vip/purchase', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z.object({ level: z.number().int().min(1).max(4) }).parse(req.body);
    const user = await store.purchaseVip(req.userId!, body.level);
    broadcastUser(user.id, 'user:wallet', user);
    res.json({ user });
  } catch (err) {
    handleErr(res, err);
  }
});

// Live Rooms
app.get('/api/rooms', requireAuth, (req: AuthReq, res) => {
  const tab = typeof req.query.tab === 'string' ? req.query.tab : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  res.json({ rooms: store.listRooms({ tab, q, viewerId: req.userId }) });
});

app.get('/api/rooms/:id', requireAuth, (req, res) => {
  try {
    res.json({ room: store.getRoomDetail(req.params.id) });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z
      .object({
        title: z.string().min(2).max(60),
        freeSeats: z.boolean().default(true),
        backgroundId: z.string().default('royal-stage'),
        customBgUrl: z.string().nullable().optional(),
      })
      .parse(req.body);
    const room = await store.createRoom(req.userId!, body);
    broadcastAll('lobby:rooms', store.listRooms());
    res.status(201).json({ room });
  } catch (err) {
    handleErr(res, err);
  }
});

app.patch('/api/rooms/:id/settings', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z
      .object({
        title: z.string().min(2).max(60).optional(),
        freeSeats: z.boolean().optional(),
        backgroundId: z.string().optional(),
        customBgUrl: z.string().nullable().optional(),
      })
      .parse(req.body);
    const room = await store.updateRoomSettings(req.params.id, req.userId!, body);
    broadcastRoom(room.id, 'room:state', room);
    broadcastAll('lobby:rooms', store.listRooms());
    res.json({ room });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms/:id/leave-parked', requireAuth, async (req: AuthReq, res) => {
  try {
    const room = await store.leaveRoomParked(req.params.id, req.userId!);
    if (room) broadcastRoom(room.id, 'room:state', room);
    broadcastAll('lobby:rooms', store.listRooms());
    res.json({ ok: true, room });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms/:id/close', requireAuth, async (req: AuthReq, res) => {
  try {
    await store.closeRoom(req.params.id, req.userId!);
    broadcastRoom(req.params.id, 'room:closed', { roomId: req.params.id });
    broadcastAll('lobby:rooms', store.listRooms());
    res.json({ ok: true });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms/:id/seats/:seatIndex/join', requireAuth, async (req: AuthReq, res) => {
  try {
    const result = await store.takeOrRequestSeat(
      req.params.id,
      req.userId!,
      Number(req.params.seatIndex),
    );
    broadcastRoom(req.params.id, 'room:state', result.room);
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms/:id/mic-request', requireAuth, async (req: AuthReq, res) => {
  try {
    const result = await store.requestAnyMic(req.params.id, req.userId!);
    broadcastRoom(req.params.id, 'room:state', result.room);
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms/:id/seats/leave', requireAuth, async (req: AuthReq, res) => {
  try {
    const room = await store.leaveSeat(req.params.id, req.userId!);
    broadcastRoom(room.id, 'room:state', room);
    res.json({ room });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms/:id/seats/:seatIndex/mute', requireAuth, async (req: AuthReq, res) => {
  try {
    const room = await store.toggleSeatMute(
      req.params.id,
      req.userId!,
      Number(req.params.seatIndex),
    );
    broadcastRoom(room.id, 'room:state', room);
    res.json({ room });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms/:id/seats/:seatIndex/moderate', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z.object({ action: z.enum(['lock', 'unlock', 'kick']) }).parse(req.body);
    const room = await store.moderateSeat(
      req.params.id,
      req.userId!,
      Number(req.params.seatIndex),
      body.action,
    );
    broadcastRoom(room.id, 'room:state', room);
    res.json({ room });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/rooms/:id/mic-requests/:requestId', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z.object({ decision: z.enum(['approve', 'deny']) }).parse(req.body);
    const room = await store.handleMicRequest(
      req.params.id,
      req.userId!,
      req.params.requestId,
      body.decision,
    );
    broadcastRoom(room.id, 'room:state', room);
    res.json({ room });
  } catch (err) {
    handleErr(res, err);
  }
});

// Gifts (1:1 Coins -> Diamonds + User Level XP)
app.post('/api/gifts/send', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z
      .object({
        recipientId: z.string().min(2),
        giftId: z.string().min(1),
        quantity: z.number().int().min(1).max(999),
        roomId: z.string().nullable().optional(),
      })
      .parse(req.body);
    const result = await store.sendGift({
      senderId: req.userId!,
      recipientId: body.recipientId,
      giftId: body.giftId,
      quantity: body.quantity,
      roomId: body.roomId ?? null,
    });
    const rec = store.getUserById(result.giftTx.recipientId);
    broadcastUser(result.sender.id, 'user:wallet', result.sender);
    if (rec) broadcastUser(rec.id, 'user:wallet', store.toPrivateProfile(rec));
    if (result.room) {
      broadcastRoom(result.room.id, 'room:state', result.room);
      broadcastRoom(result.room.id, 'room:gift', result.giftTx);
      broadcastAll('lobby:rooms', store.listRooms());
    }
    res.json(result);
  } catch (err) {
    handleErr(res, err);
  }
});

// Admin Panel (Staff Only)
app.get('/api/admin/overview', requireAuth, (req: AuthReq, res) => {
  try {
    res.json(store.getAdminOverview(req.userId!));
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/admin/users/:id/role', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z.object({ role: z.enum(['super_admin', 'admin', 'user']) }).parse(req.body);
    const user = await store.adminSetRole(req.userId!, req.params.id, body.role as UserRole);
    res.json({ user });
  } catch (err) {
    handleErr(res, err);
  }
});

app.post('/api/admin/users/:id/moderate', requireAuth, async (req: AuthReq, res) => {
  try {
    const body = z
      .object({
        action: z.enum(['ban', 'suspend', 'restore']),
        reason: z.string().max(240).default(''),
        duration: z.enum(['24h', '3d', '7d', '30d']).optional(),
      })
      .parse(req.body);
    const user = await store.adminModerate(
      req.userId!,
      req.params.id,
      body.action as ModerationAction,
      body.reason,
      body.duration as SuspendDuration | undefined,
    );
    if (body.action !== 'restore') {
      kickUserSockets(user.id, 'Moderation action applied to your account.');
    }
    res.json({ user });
  } catch (err) {
    handleErr(res, err);
  }
});

async function start() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`PAK PARTY server running on http://localhost:${port}`);
  });
}

void start();
