require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const storage = require('./storage');
const { checkMessageSafety } = require('./moderation');

// ---------------------------------------------------------------------------
// Production Environment Invariants (Refuse to start if insecure)
// ---------------------------------------------------------------------------
const ALWAYS_PASS_SITE_KEY = '1x00000000000000000000AA';
const ALWAYS_PASS_SECRET_KEY = '1x0000000000000000000000000000000AA';

if (process.env.NODE_ENV === 'production') {
  if (!process.env.DATABASE_URL || (!process.env.DATABASE_URL.startsWith('postgres://') && !process.env.DATABASE_URL.startsWith('postgresql://'))) {
    console.error('FATAL: Production mode requires DATABASE_URL (PostgreSQL) for persistent bans, reports, and moderation state.');
    process.exit(1);
  }
  if (!process.env.ADMIN_PASSWORD_HASH) {
    console.error('FATAL: Production mode requires ADMIN_PASSWORD_HASH to be defined in environment.');
    process.exit(1);
  }
  if (!process.env.SESSION_SECRET) {
    console.error('FATAL: Production mode requires SESSION_SECRET to be defined in environment.');
    process.exit(1);
  }
  const siteKey = process.env.TURNSTILE_SITE_KEY || process.env.VITE_TURNSTILE_SITE_KEY;
  if (!siteKey || siteKey === ALWAYS_PASS_SITE_KEY) {
    console.error('FATAL: Production mode requires a valid non-test Cloudflare Turnstile SITE key.');
    process.exit(1);
  }
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (!secretKey || secretKey === ALWAYS_PASS_SECRET_KEY) {
    console.error('FATAL: Production mode requires a valid non-test Cloudflare Turnstile SECRET key.');
    process.exit(1);
  }
}

const app = express();

// Trust reverse proxy headers (Vercel, Cloudflare, Railway, Fly.io, etc.)
// Required so that req.ip returns the real client IP, not the proxy IP.
// Set TRUST_PROXY=1 (or the number of proxy hops) in production env.
app.set('trust proxy', process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || 1 : 1);

// Security headers
app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));

// CORS Configuration with Credentials Support
const allowedOrigins = [
  'https://miloo.chat',
  'https://www.miloo.chat',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3000',
  'http://localhost:5000',
  'http://localhost:3001',
  ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map(s => s.trim()) : [])
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
}));

const SESSION_SECRET = process.env.SESSION_SECRET || 'miloo-session-dev-key';
app.use(cookieParser(SESSION_SECRET));
app.use(express.json({ limit: '100kb' }));

// ---------------------------------------------------------------------------
// Rate Limiters
// ---------------------------------------------------------------------------
const globalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', globalApiLimiter);

const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reports submitted. Please wait before reporting again.' },
});

// ---------------------------------------------------------------------------
// Server-side Admin Session Management (Cryptographically Signed Cookie + In-Memory Fallback)
// ---------------------------------------------------------------------------
const activeAdminSessions = new Map(); // sessionToken -> { createdAt: number, ip: string }
const revokedAdminTokens = new Map(); // sessionToken -> expiry timestamp (single-instance logout revocation)
const loginAttempts = new Map(); // ip -> { count: number, lockedUntil: number }

function signAdminToken(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  return `${body}.${signature}`;
}

function verifyAdminToken(signedToken) {
  if (!signedToken || typeof signedToken !== 'string') return null;
  const revokedUntil = revokedAdminTokens.get(signedToken);
  if (revokedUntil) {
    if (Date.now() < revokedUntil) return null;
    revokedAdminTokens.delete(signedToken);
  }
  const parts = signedToken.split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(body).digest('base64url');
  if (signature !== expectedSig) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!payload || !payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

app.post('/api/admin/login', async (req, res) => {
  const clientIp = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || 'unknown';
  const record = loginAttempts.get(clientIp) || { count: 0, lockedUntil: 0 };
  const now = Date.now();

  if (record.lockedUntil > now) {
    const remainingSec = Math.ceil((record.lockedUntil - now) / 1000);
    return res.status(429).json({
      error: `Too many failed login attempts. Locked out for ${Math.ceil(remainingSec / 60)} more minute(s).`,
      remainingSec,
      lockedUntil: record.lockedUntil,
    });
  }

  const { password } = req.body || {};
  const hash = process.env.ADMIN_PASSWORD_HASH;

  if (!hash) {
    console.error('[Admin] ADMIN_PASSWORD_HASH is not configured.');
    return res.status(500).json({ error: 'Admin authentication is not configured on this server.' });
  }

  if (!password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Password is required.' });
  }

  const isMatch = bcrypt.compareSync(password, hash);
  if (!isMatch) {
    record.count = (record.count || 0) + 1;
    if (record.count >= 5) {
      record.lockedUntil = now + 15 * 60 * 1000;
      loginAttempts.set(clientIp, record);
      console.warn(`[Security Lockout] Admin login locked out for IP: ${clientIp} after 5 failed attempts.`);
      return res.status(429).json({
        error: 'Too many failed login attempts. Locked out for 15 minutes.',
        remainingSec: 900,
        lockedUntil: record.lockedUntil,
      });
    }
    loginAttempts.set(clientIp, record);
    return res.status(401).json({
      error: `Invalid credentials. ${5 - record.count} attempt(s) remaining before lockout.`
    });
  }

  // Login successful
  loginAttempts.delete(clientIp);
  const sessionToken = signAdminToken({
    createdAt: now,
    exp: now + 24 * 60 * 60 * 1000,
    ip: clientIp,
    nonce: crypto.randomBytes(16).toString('hex'),
  });
  activeAdminSessions.set(sessionToken, { createdAt: now, ip: clientIp });

  res.cookie('miloo_admin_session', sessionToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });

  return res.json({ success: true, message: 'Admin authentication successful.' });
});

app.get('/api/admin/session', (req, res) => {
  const token = req.cookies?.miloo_admin_session;
  const verified = verifyAdminToken(token);
  if (verified) {
    return res.json({ authenticated: true });
  }
  // Fallback to in-memory check for legacy tokens
  if (token && activeAdminSessions.has(token)) {
    const session = activeAdminSessions.get(token);
    if (Date.now() - session.createdAt < 24 * 60 * 60 * 1000) {
      return res.json({ authenticated: true });
    }
    activeAdminSessions.delete(token);
  }
  return res.status(401).json({ authenticated: false });
});

app.post('/api/admin/logout', (req, res) => {
  const token = req.cookies?.miloo_admin_session;
  if (token) {
    const session = verifyAdminToken(token);
    if (session) revokedAdminTokens.set(token, session.exp);
    activeAdminSessions.delete(token);
  }
  res.clearCookie('miloo_admin_session', { path: '/' });
  return res.json({ success: true });
});

function requireAdminAuth(req, res, next) {
  const token = req.cookies?.miloo_admin_session;
  const verified = verifyAdminToken(token);
  if (verified) {
    req.adminSession = verified;
    return next();
  }
  if (token && activeAdminSessions.has(token)) {
    const session = activeAdminSessions.get(token);
    if (Date.now() - session.createdAt <= 24 * 60 * 60 * 1000) {
      req.adminSession = session;
      return next();
    }
    activeAdminSessions.delete(token);
  }
  res.clearCookie('miloo_admin_session', { path: '/' });
  return res.status(401).json({ error: 'Unauthorized: Admin authentication required.' });
}

// ---------------------------------------------------------------------------
// Cloudflare Turnstile Server Verification (Fail Closed)
// ---------------------------------------------------------------------------
const verifiedTurnstileSignatures = new Map();

app.post('/api/verify-turnstile', async (req, res) => {
  const { token } = req.body || {};
  if (!token) {
    return res.status(400).json({ error: 'Turnstile token is required.' });
  }

  const secretKey = process.env.TURNSTILE_SECRET_KEY || ALWAYS_PASS_SECRET_KEY;
  const clientIp = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || '';

  try {
    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', token);
    if (clientIp) formData.append('remoteip', clientIp);

    const cfRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: formData,
      signal: AbortSignal.timeout(5000),
    });

    const outcome = await cfRes.json();
    if (!outcome.success) {
      console.warn('[Turnstile] Verification failed:', outcome['error-codes']);
      return res.status(403).json({ error: 'Turnstile verification failed.' });
    }

    const timestamp = Date.now();
    const verificationSecret = process.env.SESSION_SECRET || 'turnstile-verification-salt';
    const sig = crypto.createHmac('sha256', verificationSecret)
      .update(String(timestamp))
      .digest('hex');
    const verificationToken = `${timestamp}:${sig}`;

    verifiedTurnstileSignatures.set(verificationToken, timestamp);

    return res.json({
      verified: true,
      verificationToken
    });
  } catch (err) {
    console.error('[Turnstile] Server verification request error:', err.message);
    // Fail closed
    return res.status(502).json({ error: 'Security verification service unreachable.' });
  }
});

function isTurnstileSessionValid(verificationToken) {
  if (!verificationToken) return false;
  const parts = String(verificationToken).split(':');
  if (parts.length !== 2) return false;
  const [timestampStr, sig] = parts;
  const timestamp = Number(timestampStr);
  if (!timestamp || isNaN(timestamp)) return false;
  // Valid for 2 hours
  if (Date.now() - timestamp > 2 * 60 * 60 * 1000) return false;

  const verificationSecret = process.env.SESSION_SECRET || 'turnstile-verification-salt';
  const expectedSig = crypto.createHmac('sha256', verificationSecret)
    .update(String(timestamp))
    .digest('hex');

  try {
    return crypto.timingSafeEqual(Buffer.from(sig, 'hex'), Buffer.from(expectedSig, 'hex'));
  } catch {
    return false;
  }
}

const metrics = require('./metrics');

// ---------------------------------------------------------------------------
// State: Matching Queues & Active Sockets (Real Human Strangers Only)
// ---------------------------------------------------------------------------
const waitingQueue = [];
const activePairs = new Map();
const pairStartTimes = new Map(); // socketId -> startTime
const pairModes = new Map(); // socketId -> mediaMode
const waitTimeoutTimers = new Map(); // socketId -> timer
const pairMatchIds = new Map(); // socketId -> matchId (stale-signal guard)

function clearWaitTimeout(socketId) {
  const timer = waitTimeoutTimers.get(socketId);
  if (timer) {
    clearTimeout(timer);
    waitTimeoutTimers.delete(socketId);
  }
}

function removeFromWaitingQueue(socketId) {
  for (let i = waitingQueue.length - 1; i >= 0; i--) {
    if (waitingQueue[i].id === socketId) {
      waitingQueue.splice(i, 1);
    }
  }
}

function findMatch(socketId, mediaMode) {
  // Oldest waiting user first (FIFO). Early exit, no array allocation per call.
  for (let i = 0; i < waitingQueue.length; i++) {
    const u = waitingQueue[i];
    if (u.id === socketId || u.mediaMode !== mediaMode) continue;
    // Skip ghosts: queue entry whose socket is already gone
    if (!io.sockets.sockets.has(u.id)) {
      waitingQueue.splice(i, 1);
      i--;
      continue;
    }
    if (isBlockedPair(socketId, u.id)) continue;
    return u;
  }
  return null;
}

// Single place that ends a pair, so every exit path (skip, leave, disconnect)
// cleans exactly the same state and the partner is told immediately.
function endPair(socketId, reason) {
  const partnerId = activePairs.get(socketId);
  if (!partnerId) return null;
  const startedAt = pairStartTimes.get(socketId) || Date.now();
  metrics.recordChatEnded(Math.round((Date.now() - startedAt) / 1000), reason);
  for (const id of [socketId, partnerId]) {
    activePairs.delete(id);
    pairStartTimes.delete(id);
    pairModes.delete(id);
    pairMatchIds.delete(id);
  }
  io.to(partnerId).emit('partner_left');
  return partnerId;
}

// Helper: Extract all tracking identifiers for ban enforcement
function getSocketIdentifiers(socket) {
  const rawIp = socket.handshake.headers['x-forwarded-for']?.split(',')[0].trim() ||
                socket.handshake.address ||
                '';
  const ipHash = rawIp ? crypto.createHash('sha256').update(rawIp).digest('hex').slice(0, 16) : '';

  let clientId = socket.handshake.auth?.clientId || socket.handshake.query?.clientId || '';
  if (!clientId && socket.handshake.headers.cookie) {
    const match = socket.handshake.headers.cookie.match(/(?:^|;\s*)miloo_uid=([^;]+)/);
    if (match) clientId = decodeURIComponent(match[1]);
  }

  return {
    rawIp,
    ipHash,
    clientId,
    socketId: socket.id,
  };
}

// Hash helper (truncated SHA-256) so raw IPs are never stored with reports or bans.
function hashIp(ip) {
  return ip ? crypto.createHash('sha256').update(String(ip)).digest('hex').slice(0, 16) : '';
}

// Live socket.id -> persistent identifiers (clientId, ipHash). Memory only, removed on disconnect.
// Needed because a socket.id changes on every reconnect, so bans must target these identifiers.
const socketIdentity = new Map();

// Server-side block lists: blocker clientId -> Set of blocked clientIds.
// In memory only (cleared on restart); capped to avoid unbounded growth.
const MAX_BLOCK_LIST_OWNERS = 10000;
const MAX_BLOCKS_PER_OWNER = 200;
const blockLists = new Map();

function addBlock(ownerClientId, blockedClientId) {
  if (!ownerClientId || !blockedClientId || ownerClientId === blockedClientId) return;
  let set = blockLists.get(ownerClientId);
  if (!set) {
    if (blockLists.size >= MAX_BLOCK_LIST_OWNERS) {
      blockLists.delete(blockLists.keys().next().value);
    }
    set = new Set();
    blockLists.set(ownerClientId, set);
  }
  if (set.size >= MAX_BLOCKS_PER_OWNER) set.delete(set.values().next().value);
  set.add(blockedClientId);
}

function isBlockedPair(socketIdA, socketIdB) {
  const a = socketIdentity.get(socketIdA)?.clientId;
  const b = socketIdentity.get(socketIdB)?.clientId;
  if (!a || !b) return false;
  return !!(blockLists.get(a)?.has(b) || blockLists.get(b)?.has(a));
}

async function isClientBanned(ids) {
  // Parallel instead of 4 sequential DB round-trips
  const checks = [ids.clientId, ids.ipHash, ids.rawIp, ids.socketId]
    .filter(Boolean)
    .map((id) => storage.isBanned(id));
  if (checks.length === 0) return false;
  const results = await Promise.all(checks);
  return results.some(Boolean);
}

// Ban status is checked on connect (fresh) and then cached per socket for 60s,
// so pressing Next never waits on the database. Admin bans still kick live
// sockets immediately (see the admin action route).
const BAN_CACHE_MS = 60000;
async function isSocketBannedCached(socket, ids) {
  const cached = socket.data.banCache;
  if (cached && Date.now() - cached.at < BAN_CACHE_MS) return cached.banned;
  const banned = await isClientBanned(ids);
  socket.data.banCache = { banned, at: Date.now() };
  return banned;
}

const BAN_MESSAGE = 'Your access to Miloo has been suspended due to violations of our Community Guidelines and Safety Policies.';

// ---------------------------------------------------------------------------
// HTTP API Endpoints
// ---------------------------------------------------------------------------

// Health check endpoint (Strictly real connected human users only)
app.get('/api/health', (req, res) => {
  res.json({
    onlineUsers: waitingQueue.length + activePairs.size,
    waitingUsers: waitingQueue.length,
    activePairs: activePairs.size / 2,
    byMode: ['text','voice','video'].reduce((o, m) => {
      o[m] = {
        waiting: waitingQueue.filter(u => u.mediaMode === m).length,
        inChat: [...activePairs.keys()].filter(id => pairModes.get(id) === m).length
      };
      return o;
    }, {}),
    status: 'ok',
    uptimeSec: Math.floor(process.uptime()),
    timestamp: Date.now()
  });
});

// Root-level /health endpoint alias for load balancers and deployment platforms
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    uptimeSec: Math.floor(process.uptime()),
    timestamp: Date.now()
  });
});

// ICE Servers Endpoint: STUN + TURN relay.
// TURN is what makes voice connect on CGNAT / mobile data / strict firewalls.
//
// 1) Preferred: Cloudflare Realtime TURN (free tier, no credit card needed to start).
//    Env: TURN_KEY_ID, TURN_KEY_API_TOKEN  (Cloudflare dashboard -> Realtime -> TURN Server).
// 2) Fallback: self-hosted coturn (see docs/turn).
//    Env: TURN_HOST, TURN_SECRET, optional TURN_TLS=1.
// With neither configured, or if both fail, it returns STUN only (calls still work on
// friendly networks). Optional override: STUN_URLS.
//
// Secrets never leave the server: browsers only receive short-lived credentials.
const CF_TTL_SECONDS = 24 * 3600;          // lifetime of each credential set at Cloudflare
const CF_REFRESH_MS = 6 * 3600 * 1000;     // fetch a fresh set every 6h
const CF_STALE_OK_MS = 20 * 3600 * 1000;   // if Cloudflare is down, reuse the last set up to 20h
const CF_RETRY_AFTER_FAIL_MS = 30 * 1000;  // don't hammer Cloudflare during an outage
const cfIce = { servers: null, fetchedAt: 0, failedAt: 0, pending: null };

function cloudflareTurnConfigured() {
  return !!(process.env.TURN_KEY_ID && process.env.TURN_KEY_API_TOKEN);
}

async function fetchCloudflareIceServers() {
  const keyId = process.env.TURN_KEY_ID;
  const token = process.env.TURN_KEY_API_TOKEN;
  const r = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: CF_TTL_SECONDS }),
      // Shorter than the client's own 4s timeout, so we can still answer with a fallback.
      signal: AbortSignal.timeout(3000)
    }
  );
  if (!r.ok) throw new Error(`Cloudflare responded ${r.status}`);
  const data = await r.json();
  // Browsers block port 53, so drop any such URLs to avoid connection delays.
  const servers = (Array.isArray(data.iceServers) ? data.iceServers : [])
    .map((s) => ({ ...s, urls: [].concat(s.urls || []).filter((u) => !/:53(\?|$)/.test(u)) }))
    .filter((s) => s.urls.length > 0);
  if (!servers.some((s) => s.username && s.credential)) {
    throw new Error('Cloudflare response had no TURN credentials');
  }
  return servers;
}

// Returns Cloudflare ICE servers, or null when not configured / unavailable.
async function getCloudflareIceServers() {
  if (!cloudflareTurnConfigured()) return null;
  const now = Date.now();
  if (cfIce.servers && now - cfIce.fetchedAt < CF_REFRESH_MS) return cfIce.servers;

  const stale = () =>
    cfIce.servers && Date.now() - cfIce.fetchedAt < CF_STALE_OK_MS ? cfIce.servers : null;
  if (now - cfIce.failedAt < CF_RETRY_AFTER_FAIL_MS) return stale();

  if (!cfIce.pending) {
    // One shared request, even if many users arrive at the same moment.
    cfIce.pending = fetchCloudflareIceServers()
      .then((servers) => {
        cfIce.servers = servers;
        cfIce.fetchedAt = Date.now();
        cfIce.failedAt = 0;
        return servers;
      })
      .catch((e) => {
        cfIce.failedAt = Date.now();
        console.error('Cloudflare TURN credential fetch failed:', e.message);
        return stale();
      })
      .finally(() => {
        cfIce.pending = null;
      });
  }
  return cfIce.pending;
}

// Self-hosted coturn entry (short-lived HMAC credentials), or null when not configured.
function getCoturnIceServer() {
  const host = process.env.TURN_HOST;
  const secret = process.env.TURN_SECRET;
  if (!host || !secret) return null;
  // username = "<expiry unix time>:<random id>", credential = base64(HMAC-SHA1(secret, username))
  const expiry = Math.floor(Date.now() / 1000) + 24 * 3600;
  const username = `${expiry}:${crypto.randomBytes(6).toString('hex')}`;
  const credential = crypto.createHmac('sha1', secret).update(username).digest('base64');
  const urls = [
    `stun:${host}:3478`,
    `turn:${host}:3478?transport=udp`,
    `turn:${host}:3478?transport=tcp`
  ];
  if (process.env.TURN_TLS === '1') urls.push(`turns:${host}:443?transport=tcp`);
  return { urls, username, credential };
}

// Warm up at boot so the first user doesn't wait for Cloudflare.
getCloudflareIceServers().catch(() => {});

app.get('/api/ice-servers', async (req, res) => {
  const defaultStun = [
    'stun:stun.l.google.com:19302',
    'stun:stun1.l.google.com:19302',
    'stun:stun.cloudflare.com:3478'
  ].join(',');
  const stunUrls = (process.env.STUN_URLS || defaultStun)
    .split(',').map((u) => u.trim()).filter(Boolean);
  const iceServers = stunUrls.map((urls) => ({ urls }));

  let turnProvider = null;
  try {
    const cf = await getCloudflareIceServers();
    if (cf) {
      iceServers.push(...cf);
      turnProvider = 'cloudflare';
    }
  } catch (e) {
    console.error('ICE servers (Cloudflare) error:', e.message);
  }
  if (!turnProvider) {
    const coturn = getCoturnIceServer();
    if (coturn) {
      iceServers.push(coturn);
      turnProvider = 'coturn';
    }
  }

  if (turnProvider) {
    res.set('Cache-Control', 'private, max-age=1800');
  } else if (cloudflareTurnConfigured()) {
    res.set('Cache-Control', 'no-store'); // configured but failing: let clients retry soon
  } else {
    res.set('Cache-Control', 'public, max-age=3600');
  }
  return res.json({ iceServers, hasTurn: !!turnProvider, turnProvider });
});


// Admin Funnel & Matching Metrics Endpoints (Protected)
app.get('/api/admin/metrics', requireAdminAuth, (req, res) => {
  res.json(metrics.getSummary());
});

app.get('/api/admin/metrics/export.csv', requireAdminAuth, (req, res) => {
  const csv = metrics.exportCSV();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="miloo-metrics.csv"');
  res.send(csv);
});

// User Report Submission
app.post('/api/reports', reportLimiter, async (req, res) => {
  try {
    const { reporterId, reportedUser, reason, context, sessionId, recentMessages } = req.body;

    if (!reportedUser || !reason) {
      return res.status(400).json({ error: 'reportedUser and reason are required.' });
    }

    const validReasons = ['harassment', 'nudity', 'spam', 'threats', 'scam', 'other'];
    const normalizedReason = validReasons.includes(reason.toLowerCase()) ? reason.toLowerCase() : 'other';

    const report = await storage.addReport({
      reporterId: reporterId || hashIp(req.ip) || 'anonymous',
      // Resolved server-side from the live socket so a ban survives reconnects (socket.id does not).
      reportedClientId: socketIdentity.get(String(reportedUser))?.clientId || '',
      reportedIpHash: socketIdentity.get(String(reportedUser))?.ipHash || '',
      reportedUser: String(reportedUser).slice(0, 100),
      reason: normalizedReason,
      context: String(context || '').slice(0, 500),
      sessionId: String(sessionId || '').slice(0, 100),
      recentMessages: Array.isArray(recentMessages) ? recentMessages.slice(-20) : [],
      timestamp: Date.now(),
    });

    console.log(`[Safety Report] Reason: ${normalizedReason} | Target: ${reportedUser} | Session: ${sessionId || 'none'}`);
    metrics.recordReport();
    res.json({ success: true, reportId: report.id });
  } catch (err) {
    console.error('Report submission error:', err);
    res.status(500).json({ error: 'Failed to record report.' });
  }
});

// Admin: List Reports (Protected by requireAdminAuth session cookie)
app.get('/api/admin/reports', requireAdminAuth, async (req, res) => {
  try {
    const statusFilter = req.query.status;
    const reportsList = await storage.getReports({ status: statusFilter });
    const bannedCount = await storage.getBannedCount();

    res.json({
      reports: reportsList,
      total: reportsList.length,
      bannedCount,
    });
  } catch (err) {
    console.error('Admin get reports error:', err);
    res.status(500).json({ error: 'Failed to fetch reports.' });
  }
});

// Admin: Apply Action to Report (Protected by requireAdminAuth session cookie)
app.post('/api/admin/reports/:id/action', requireAdminAuth, async (req, res) => {
  try {
    const { id } = req.params;
    const { action, notes } = req.body;

    const validActions = ['warn', 'suspend', 'ban', 'dismiss'];
    if (!validActions.includes(action)) {
      return res.status(400).json({ error: 'Invalid action. Must be warn, suspend, ban, or dismiss.' });
    }

    const allReports = await storage.getReports();
    const report = allReports.find(r => r.id === id);
    if (!report) {
      return res.status(404).json({ error: 'Report not found.' });
    }

    // Persistent identifiers captured at report time (plus the live socket id for immediate disconnect).
    const targetIds = [report.reportedClientId, report.reportedIpHash, report.reportedUser].filter(Boolean);

    if (action === 'ban' || action === 'suspend') {
      for (const targetId of targetIds) {
        await storage.setUserStatus(targetId, action === 'ban' ? 'banned' : 'suspended', notes || '');
      }

      const targetSocket = io.sockets.sockets.get(report.reportedUser);
      if (targetSocket) {
        targetSocket.emit('banned', { reason: BAN_MESSAGE });
        targetSocket.disconnect(true);
      }
    } else if (action === 'dismiss') {
      for (const targetId of targetIds) {
        await storage.setUserStatus(targetId, 'active', notes || '');
      }
    }

    report.status = action === 'dismiss' ? 'dismissed' : action === 'ban' ? 'banned' : action === 'suspend' ? 'suspended' : 'warned';
    report.adminActionTimestamp = Date.now();
    if (notes) report.adminNotes = String(notes).slice(0, 300);

    res.json({ success: true, report });
  } catch (err) {
    console.error('Admin action error:', err);
    res.status(500).json({ error: 'Failed to apply moderation action.' });
  }
});

// ---------------------------------------------------------------------------
// Real-time Socket.io Signaling & Abuse Prevention
// ---------------------------------------------------------------------------
const connectionAttemptsByIpHash = new Map();

const server = http.createServer(app);
const io = new Server(server, {
  pingInterval: 10000, // band net wale user ko jaldi pakdo
  pingTimeout: 8000,
  cors: {
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || process.env.NODE_ENV !== 'production') {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ["GET", "POST"],
    credentials: true,
  }
});

io.on('connection', async (socket) => {
  const ids = getSocketIdentifiers(socket);

  // Connection Rate Limiting: max 60 connections per minute per IP hash
  const connectNow = Date.now();
  if (ids.ipHash) {
    if (!connectionAttemptsByIpHash.has(ids.ipHash)) {
      connectionAttemptsByIpHash.set(ids.ipHash, []);
    }
    const attempts = connectionAttemptsByIpHash.get(ids.ipHash);
    while (attempts.length > 0 && connectNow - attempts[0] > 60000) {
      attempts.shift();
    }
    if (attempts.length >= 60) {
      console.log(`[Rate Limit] Rejected connection burst from IP hash: ${ids.ipHash}`);
      socket.emit('slow_down', { message: 'Too many connection attempts. Please wait a moment.' });
      setTimeout(() => {
        try { socket.disconnect(true); } catch (_) {}
      }, 100);
      return;
    }
    attempts.push(connectNow);
  }

  // Connection Ban Check
  isClientBanned(ids).then((banned) => {
    socket.data.banCache = { banned, at: Date.now() };
    if (!banned) return;
    console.log(`[Ban Enforcement] Rejected banned client connection: ${ids.clientId || ids.ipHash || ids.socketId}`);
    socket.emit('banned', { reason: BAN_MESSAGE });
    setTimeout(() => {
      try { socket.disconnect(true); } catch (_) {}
    }, 100);
  }).catch(() => {});

  socketIdentity.set(socket.id, { clientId: ids.clientId || '', ipHash: ids.ipHash || '' });

  const findMatchTimes = [];
  const messageTimestamps = [];

  // Server-side block: stop this browser (clientId) from being matched again with the current partner.
  socket.on('block_partner', () => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const mine = socketIdentity.get(socket.id)?.clientId;
    const theirs = socketIdentity.get(partnerId)?.clientId;
    addBlock(mine, theirs);
  });

  socket.on('find_match', async (data) => {
    // 1. Turnstile Verification Enforcement (Fail Closed)
    const turnstileToken = data?.turnstileToken || socket.handshake.auth?.turnstileToken;
    if (!isTurnstileSessionValid(turnstileToken)) {
      console.warn(`[Turnstile] Blocked unverified match request from socket ${socket.id}`);
      return socket.emit('verification_required', {
        error: 'Cloudflare Turnstile verification required before entering matchmaking queue.'
      });
    }

    // 2. Release the current partner FIRST, synchronously, so they learn about the skip
    //    instantly instead of waiting for our ban check / rate limit.
    endPair(socket.id, 'skip');
    clearWaitTimeout(socket.id);

    // 3. Ban check (cached per socket, never blocks Next on the database)
    if (await isSocketBannedCached(socket, ids)) {
      console.log(`[Ban Enforcement] Blocked banned client from joining queue: ${ids.clientId || ids.ipHash || ids.socketId}`);
      removeFromWaitingQueue(socket.id);
      socket.emit('banned', { reason: BAN_MESSAGE });
      setTimeout(() => {
        try { socket.disconnect(true); } catch (_) {}
      }, 100);
      return;
    }
    // Socket may have vanished while we awaited
    if (socket.disconnected) return;

    // 4. Abuse limiter: sliding window, generous for real skipping (12 per 10s)
    const now = Date.now();
    while (findMatchTimes.length > 0 && now - findMatchTimes[0] > 10000) findMatchTimes.shift();
    if (findMatchTimes.length >= 12) {
      removeFromWaitingQueue(socket.id);
      return socket.emit('slow_down', { message: 'Please wait a moment before searching again.', retryMs: 2000 });
    }
    findMatchTimes.push(now);

    const mood = data?.mood || 'any';
    const mediaMode = ['text', 'voice', 'video'].includes(data?.mediaMode) ? data.mediaMode : 'text';

    socket.emit('stranger_typing', false);
    socket.data.typingOn = false;

    // Idempotent: duplicate find_match while already queued (reconnect, double tap)
    // keeps the original queue position and wait timer.
    if (activePairs.has(socket.id)) return; // paired by a concurrent call
    const alreadyQueued = waitingQueue.find((u) => u.id === socket.id);
    if (alreadyQueued && alreadyQueued.mediaMode === mediaMode) return;
    removeFromWaitingQueue(socket.id);

    metrics.recordSessionRequested(mediaMode);

    const match = findMatch(socket.id, mediaMode);

    if (match) {
      clearWaitTimeout(socket.id);
      clearWaitTimeout(match.id);
      removeFromWaitingQueue(socket.id);
      removeFromWaitingQueue(match.id);

      const matchId = crypto.randomBytes(8).toString('hex');
      activePairs.set(socket.id, match.id);
      activePairs.set(match.id, socket.id);
      pairModes.set(socket.id, mediaMode);
      pairModes.set(match.id, mediaMode);
      pairMatchIds.set(socket.id, matchId);
      pairMatchIds.set(match.id, matchId);

      const waitTime = Date.now() - (match.joinedAt || Date.now());
      metrics.recordMatch(waitTime);
      pairStartTimes.set(socket.id, Date.now());
      pairStartTimes.set(match.id, Date.now());
      metrics.updateConcurrentUsers(waitingQueue.length + activePairs.size);

      io.to(socket.id).emit('match_found', { partnerId: match.id, initiator: true, matchId });
      io.to(match.id).emit('match_found', { partnerId: socket.id, initiator: false, matchId });
    } else {
      waitingQueue.push({ id: socket.id, mood, mediaMode, joinedAt: Date.now() });
      metrics.updateConcurrentUsers(waitingQueue.length + activePairs.size);

      // Honest waiting: timeout recorded after 60s (pure human matching only)
      clearWaitTimeout(socket.id);
      const timer = setTimeout(() => {
        metrics.recordWaitTimeout();
        waitTimeoutTimers.delete(socket.id);
      }, 60000);
      waitTimeoutTimers.set(socket.id, timer);
    }
  });

  socket.on('leave_chat', () => {
    clearWaitTimeout(socket.id);
    removeFromWaitingQueue(socket.id);
    endPair(socket.id, 'user');
    metrics.updateConcurrentUsers(waitingQueue.length + activePairs.size);
  });

  socket.on('send_message', async (data) => {
    const now = Date.now();

    // Message spam protection: max 6 messages in 3 seconds
    while (messageTimestamps.length > 0 && now - messageTimestamps[0] > 3000) {
      messageTimestamps.shift();
    }
    if (messageTimestamps.length >= 6) {
      return socket.emit('rate_limited', { message: 'You are sending messages too fast. Please slow down.' });
    }
    messageTimestamps.push(now);

    const userText = String(data?.text || '').slice(0, 1000);

    // Server-side text moderation check before delivery
    const safety = await checkMessageSafety(userText);

    // FAIL-SAFE: If every moderation backend is unreachable, fail closed
    if (safety.unreachable || safety.failedSafe) {
      console.error(`[INCIDENT FAIL-SAFE] Moderation backend unreachable for socket ${socket.id} (IP hash: ${ids.ipHash}). Message held.`);
      return socket.emit('moderation_error', {
        message: 'message not sent, try again',
        held: true,
      });
    }

    if (safety.flagged) {
      socket.strikeCount = (socket.strikeCount || 0) + 1;
      console.warn(`[Moderation Strike ${socket.strikeCount}] User ${socket.id} (IP hash: ${ids.ipHash}): ${safety.reason}`);

      if (socket.strikeCount === 1) {
        return socket.emit('moderation_warning', {
          strike: 1,
          message: 'Your message violated Miloo Community Guidelines and was not delivered. Continued violations will result in an immediate temporary ban.',
        });
      } else {
        await storage.setUserStatus(ids.ipHash, 'banned', `Repeated chat toxicity: ${safety.reason}`);
        if (ids.clientId) {
          await storage.setUserStatus(ids.clientId, 'banned', `Repeated chat toxicity: ${safety.reason}`);
        }
        socket.emit('banned', {
          reason: 'Your access has been temporarily suspended due to repeated violations of our Community Guidelines.',
        });
        setTimeout(() => {
          try { socket.disconnect(true); } catch (_) {}
        }, 150);
        return;
      }
    }

    const partnerId = activePairs.get(socket.id);

    if (partnerId) {
      io.to(partnerId).emit('receive_message', {
        text: userText,
        from: socket.id,
        timestamp: Date.now()
      });
    }
  });

  // miloo-typing: typing status partner ko relay karo
  socket.on('typing', (isTyping) => {
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    const on = Boolean(isTyping);
    const now = Date.now();
    // Throttle only repeated "typing" pings; a fresh start after stop/send must always go through.
    if (on && socket.data.typingOn && now - (socket.data.lastTyping || 0) < 800) return;
    socket.data.typingOn = on;
    if (on) socket.data.lastTyping = now;
    io.to(partnerId).emit('stranger_typing', on);
  });

  // Signaling relay. Only relays to the CURRENT partner, only for the CURRENT match
  // (matchId), and only well-formed offer/answer/ice/ready messages. Stale signals from a
  // previous partner can therefore never corrupt a new connection.
  const signalTimes = [];
  socket.on('webrtc_signal', (data) => {
    if (!data || typeof data !== 'object') return;
    const partnerId = activePairs.get(socket.id);
    if (!partnerId) return;
    // Clients from before the matchId rollout send none: still relay for them (no stale protection),
    // so a Vercel/Render deploy gap cannot break calls in progress.
    if (data.matchId !== undefined && data.matchId !== pairMatchIds.get(socket.id)) return;
    const type = data.type;
    if (type !== 'offer' && type !== 'answer' && type !== 'ice' && type !== 'ready') return;

    const now = Date.now();
    while (signalTimes.length > 0 && now - signalTimes[0] > 10000) signalTimes.shift();
    if (signalTimes.length >= 300) return;
    signalTimes.push(now);

    const out = { type };
    if (data.matchId !== undefined) out.matchId = data.matchId;
    if (type === 'offer' || type === 'answer') {
      if (!data.sdp || typeof data.sdp.sdp !== 'string' || data.sdp.sdp.length > 30000) return;
      out.sdp = { type: data.sdp.type, sdp: data.sdp.sdp };
    } else if (type === 'ice') {
      if (!data.candidate || JSON.stringify(data.candidate).length > 2000) return;
      out.candidate = data.candidate;
    }
    io.to(partnerId).emit('webrtc_signal', out);
  });

  socket.on('disconnect', () => {
    socketIdentity.delete(socket.id);
    clearWaitTimeout(socket.id);
    removeFromWaitingQueue(socket.id);
    endPair(socket.id, 'user');
    metrics.updateConcurrentUsers(waitingQueue.length + activePairs.size);
  });
});

// Housekeeping: stop the per-IP connection map from growing forever
setInterval(() => {
  const cutoff = Date.now() - 60000;
  for (const [key, attempts] of connectionAttemptsByIpHash) {
    if (attempts.length === 0 || attempts[attempts.length - 1] < cutoff) connectionAttemptsByIpHash.delete(key);
  }
}, 60000).unref();

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  storage.startPeriodicPurgeJobs();
  console.log(`Miloo Server running with safety & moderation on port ${PORT}`);
});

module.exports = { app, server, io, socketIdentity, blockLists, addBlock, isBlockedPair, waitingQueue, activePairs, waitTimeoutTimers, clearWaitTimeout, removeFromWaitingQueue, findMatch };
