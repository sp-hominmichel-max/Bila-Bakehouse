import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  BAKERY_ITEMS_CATALOG as BAKERY_ITEMS,
  BAKERY_LOCATION,
  BAKE_SCHEDULE,
  PICKUP_WINDOWS,
  SANDWICH_BREADS_CATALOG as SANDWICH_BREADS,
  SANDWICH_PROTEINS,
  SANDWICH_SPREADS,
  SANDWICH_TOPPINGS,
} from './src/data/bakeryCatalog.ts';
import {
  createAdminSessionStore,
  createLoginRateLimiter,
  extractBearerToken,
  verifyAdminCredentials,
} from './server/adminAuth.ts';

interface ChatHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface MenuContextItem {
  name: string;
  category: string;
  availability: string;
  priceRm: string;
  batchTime: string;
}

interface ScheduleContextItem {
  time: string;
  itemName: string;
  batchSize: string;
  status: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  menuContext?: unknown;
  scheduleContext?: unknown;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
function resolvePort(): number {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--port' && args[i + 1]) {
      const parsed = Number.parseInt(args[i + 1], 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    } else if (arg.startsWith('--port=')) {
      const parsed = Number.parseInt(arg.slice('--port='.length), 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }

  const envPort = process.env.PORT;
  const nginxPort = process.env.NGINX_PORT;
  if (envPort && (!nginxPort || envPort !== nginxPort)) {
    const parsed = Number.parseInt(envPort, 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }

  const defaultPort = Number.parseInt(
    process.env.DEFAULT_APP_PORT ?? '3000',
    10,
  );
  return Number.isFinite(defaultPort) && defaultPort > 0 ? defaultPort : 3000;
}

const PORT = resolvePort();

function formatRmFromCents(cents: number): string {
  return `RM ${(cents / 100).toFixed(2)}`;
}

function buildBakerySystemInstruction(
  menuContext: MenuContextItem[],
  scheduleContext: ScheduleContextItem[],
): string {
  const menuLines = menuContext.map(
    (item) =>
      `- ${item.name} (${item.category}) | ${item.priceRm} | Batch: ${item.batchTime} | Status: ${item.availability}`,
  );

  const scheduleLines = scheduleContext.map(
    (entry) =>
      `- ${entry.time}: ${entry.itemName} (${entry.batchSize}) — ${entry.status}`,
  );

  const sandwichLines = [
    `Breads: ${SANDWICH_BREADS.map((b) => `${b.label} (${formatRmFromCents(b.priceCents)})`).join(', ')}`,
    `Main Fillings: ${SANDWICH_PROTEINS.map((p) => `${p.label} (+${formatRmFromCents(p.priceCents)})`).join(', ')}`,
    `Toppings: ${SANDWICH_TOPPINGS.map((t) => `${t.label} (+${formatRmFromCents(t.priceCents)})`).join(', ')}`,
    `Spreads: ${SANDWICH_SPREADS.map((s) => (s.priceCents === 0 ? `${s.label} (Included)` : `${s.label} (+${formatRmFromCents(s.priceCents)})`)).join(', ')}`,
  ];

  return [
    'You are the counter assistant chatbot for Bila² Bakehouse, a neighborhood grain mill and hearth bakery.',
    `Location: ${BAKERY_LOCATION.name}, ${BAKERY_LOCATION.street}, ${BAKERY_LOCATION.cityPostal}. Phone: ${BAKERY_LOCATION.phone}.`,
    `Hours: Open 7 days a week, 8:00am – 4:00pm MYT. Same-day and next-day counter pickup windows: ${PICKUP_WINDOWS.join(', ')}.`,
    'Pricing & Tax: All prices are in Ringgit Malaysia (RM). Every order includes 6% Malaysian Sales & Service Tax (SST) added to the subtotal at checkout.',
    'Whole loaves can be ordered unsliced or sliced, and customers can add Special Instructions in the Order Bag drawer (such as sliced thick, extra napkins, or holding notes).',
    '',
    'Current Menu & Live Availability:',
    ...menuLines,
    '',
    "Today's Bake Schedule:",
    ...scheduleLines,
    '',
    'Build-Your-Own Counter Sandwich Options:',
    ...sandwichLines,
    '',
    'Response rules:',
    '- Answer the customer directly, warmly, and concisely in plain text (2 to 4 short sentences or short plain lines, no markdown headings or heavy formatting).',
    '- Quote exact prices in RM and live availability from the data above.',
    '- Never mention wine, alcohol, or dietary certification words in your replies.',
    '- If asked about an item not on the menu, politely explain what similar freshly baked options are available today.',
  ].join('\n');
}

function normalizeMenuContext(raw: unknown): MenuContextItem[] {
  if (Array.isArray(raw) && raw.length > 0) {
    return raw
      .filter(
        (item): item is Record<string, unknown> =>
          typeof item === 'object' && item !== null,
      )
      .slice(0, 40)
      .map((item) => ({
        name: String(item.name ?? '').slice(0, 80),
        category: String(item.category ?? '').slice(0, 40),
        availability: String(item.availability ?? 'In Stock').slice(0, 30),
        priceRm: String(item.priceRm ?? '').slice(0, 30),
        batchTime: String(item.batchTime ?? '').slice(0, 30),
      }))
      .filter((item) => item.name.length > 0);
  }

  return BAKERY_ITEMS.map((item) => ({
    name: item.name,
    category: item.category,
    availability: item.availability,
    priceRm: formatRmFromCents(item.variants[0]?.priceCents ?? 0),
    batchTime: item.batchTime,
  }));
}

function normalizeScheduleContext(raw: unknown): ScheduleContextItem[] {
  if (Array.isArray(raw) && raw.length > 0) {
    return raw
      .filter(
        (entry): entry is Record<string, unknown> =>
          typeof entry === 'object' && entry !== null,
      )
      .slice(0, 20)
      .map((entry) => ({
        time: String(entry.time ?? '').slice(0, 20),
        itemName: String(entry.itemName ?? '').slice(0, 80),
        batchSize: String(entry.batchSize ?? '').slice(0, 40),
        status: String(entry.status ?? '').slice(0, 30),
      }))
      .filter((entry) => entry.itemName.length > 0);
  }

  return BAKE_SCHEDULE.map((entry) => ({
    time: entry.time,
    itemName: entry.itemName,
    batchSize: entry.batchSize,
    status: entry.status,
  }));
}

function normalizeHistory(raw: unknown): ChatHistoryItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (entry): entry is Record<string, unknown> =>
        typeof entry === 'object' && entry !== null,
    )
    .slice(-8)
    .map((entry) => ({
      role: entry.role === 'assistant' ? ('assistant' as const) : ('user' as const),
      text: String(entry.text ?? '').trim().slice(0, 800),
    }))
    .filter((entry) => entry.text.length > 0);
}

async function generateBakeryReplyWithRetry(
  ai: GoogleGenAI,
  systemInstruction: string,
  history: ChatHistoryItem[],
  message: string,
): Promise<string> {
  const contents = [
    ...history.map((turn) => ({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: message }],
    },
  ];

  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });

      const replyText = (response.text ?? '').trim();
      if (!replyText) {
        throw new Error('Empty response received from assistant model.');
      }
      return replyText;
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 450));
      }
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  const adminSessions = createAdminSessionStore();
  const adminLoginLimiter = createLoginRateLimiter();

  app.post('/api/admin/login', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const clientKey = req.ip || 'unknown';

    if (adminLoginLimiter.isBlocked(clientKey)) {
      res.status(429).json({
        error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const body = (req.body ?? {}) as { username?: unknown; password?: unknown };
    const username =
      typeof body.username === 'string' ? body.username.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password || username.length > 80 || password.length > 120) {
      res.status(400).json({
        error: 'Please enter both username and password.',
      });
      return;
    }

    if (!verifyAdminCredentials(username, password)) {
      adminLoginLimiter.recordFailure(clientKey);
      res.status(401).json({
        error: 'Invalid username or password.',
      });
      return;
    }

    adminLoginLimiter.reset(clientKey);
    const { token, expiresAtMs } = adminSessions.issueToken(username);
    res.json({
      token,
      username,
      expiresAtMs,
    });
  });

  app.get('/api/admin/session', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({ authenticated: false });
      return;
    }

    const verified = adminSessions.verifyToken(token);
    if (!verified) {
      res.status(401).json({ authenticated: false });
      return;
    }

    res.json({ authenticated: true, username: verified.username });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const token = extractBearerToken(req.headers.authorization);
    if (token) {
      adminSessions.revokeToken(token);
    }
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as ChatRequestBody;
    const message =
      typeof body.message === 'string' ? body.message.trim() : '';

    if (!message || message.length > 600) {
      res.status(400).json({
        error: 'Please enter a short question (up to 600 characters).',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Custom chat answers require GEMINI_API_KEY in Settings > Secrets. You can still tap any Quick Question above for instant bakery info.',
      });
      return;
    }

    const menuContext = normalizeMenuContext(body.menuContext);
    const scheduleContext = normalizeScheduleContext(body.scheduleContext);
    const history = normalizeHistory(body.history);
    const systemInstruction = buildBakerySystemInstruction(
      menuContext,
      scheduleContext,
    );

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    try {
      const reply = await generateBakeryReplyWithRetry(
        ai,
        systemInstruction,
        history,
        message,
      );
      res.json({ reply });
    } catch (error) {
      const errMessage =
        error instanceof Error ? error.message : String(error ?? '');
      const status =
        typeof (error as { status?: unknown })?.status === 'number'
          ? (error as { status: number }).status
          : 500;

      if (
        status === 400 ||
        status === 403 ||
        /API_KEY_INVALID|PERMISSION_DENIED/i.test(errMessage)
      ) {
        res.status(502).json({
          error:
            'Unable to authenticate the assistant key. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(errMessage)) {
        res.status(429).json({
          error:
            'The bakery assistant is busy right now. Please try again in a moment or tap a Quick Question.',
        });
        return;
      }

      res.status(500).json({
        error:
          'Unable to reach the bakery assistant right now. Please try again in a moment.',
      });
    }
  });

  app.get('/standalone/index.html', (_req: Request, res: Response) => {
    res.sendFile(path.join(__dirname, 'standalone', 'index.html'));
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bila² Bakehouse server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
