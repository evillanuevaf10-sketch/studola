import "dotenv/config";
import * as Sentry from "@sentry/node";
import bcrypt from "bcryptjs";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { sdk } from "./sdk";
import * as db from "../db";
import { COOKIE_NAME, ONE_YEAR_MS } from "@shared/const";
import { getSessionCookieOptions } from "./cookies";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { startScheduler } from "../scheduler";
import { setupLiveArena } from "../liveArena";

function isPortAvailable(port: number): Promise<boolean> {
  return new Promise(resolve => {
    const server = net.createServer();
    server.listen(port, () => {
      server.close(() => resolve(true));
    });
    server.on("error", () => resolve(false));
  });
}

async function findAvailablePort(startPort: number = 3000): Promise<number> {
  for (let port = startPort; port < startPort + 20; port++) {
    if (await isPortAvailable(port)) {
      return port;
    }
  }
  throw new Error(`No available port found starting from ${startPort}`);
}

// ── Sentry: initialize before anything else so all errors are captured ────────
if (process.env.SENTRY_DSN) {
  Sentry.init({
    dsn: process.env.SENTRY_DSN,
    tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 1.0,
    sendDefaultPii: false,
    environment: process.env.NODE_ENV ?? "development",
  });
}

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Trust the Manus reverse proxy so X-Forwarded-Proto is respected.
  // Required: browsers reject SameSite=None cookies unless Secure=true,
  // and Secure=true requires the server to know the request came in over HTTPS.
  app.set("trust proxy", 1);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "500mb" }));
  app.use(express.urlencoded({ limit: "500mb", extended: true }));
  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);

  // Email/password login
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body as { email: string; password: string };
      if (!email || !password) { res.status(400).json({ error: "Email and password required" }); return; }
      const bcrypt = await import("bcryptjs");
      const user = await db.getUserByEmail(email.toLowerCase().trim());
      if (!user || !user.passwordHash) { res.status(401).json({ error: "Invalid email or password" }); return; }
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) { res.status(401).json({ error: "Invalid email or password" }); return; }
      const sessionToken = await sdk.createSessionToken(user.openId, { name: user.name ?? "", expiresInMs: ONE_YEAR_MS });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.json({ ok: true, name: user.name });
    } catch (err) {
      console.error("[auth/login] error", err);
      res.status(500).json({ error: "Login failed" });
    }
  });

  // Email/password register
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { name, email, password } = req.body as { name: string; email: string; password: string };
      if (!name || !email || !password) { res.status(400).json({ error: "Name, email and password required" }); return; }
      if (password.length < 8) { res.status(400).json({ error: "Password must be at least 8 characters" }); return; }
      const bcrypt = await import("bcryptjs");
      const existing = await db.getUserByEmail(email.toLowerCase().trim());
      if (existing) { res.status(409).json({ error: "An account with this email already exists" }); return; }
      const passwordHash = await bcrypt.hash(password, 12);
      const openId = `email-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const user = await db.createEmailUser({ openId, name: name.trim(), email: email.toLowerCase().trim(), passwordHash });
      const sessionToken = await sdk.createSessionToken(openId, { name: name.trim(), expiresInMs: ONE_YEAR_MS });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.json({ ok: true, name: user.name });
    } catch (err) {
      console.error("[auth/register] error", err);
      res.status(500).json({ error: "Registration failed" });
    }
  });

  // Forgot password — generate reset token and notify owner with link
  app.post("/api/auth/forgot-password", async (req, res) => {
    try {
      const { email, origin } = req.body as { email: string; origin?: string };
      if (!email) { res.status(400).json({ error: "Email required" }); return; }
      const user = await db.getUserByEmail(email.toLowerCase().trim());
      // Always return success to prevent email enumeration
      if (!user) { res.json({ ok: true }); return; }
      const crypto = await import("crypto");
      const token = crypto.randomBytes(48).toString("hex");
      const expiresAt = Date.now() + 60 * 60 * 1000; // 1 hour
      const now = Date.now();
      const { sql } = await import("drizzle-orm");
      const { getDb } = await import("../db");
      const dbConn = await getDb();
      if (dbConn) {
        await dbConn.execute(
          sql`INSERT INTO password_reset_tokens (userId, token, expiresAt, createdAt) VALUES (${user.id}, ${token}, ${expiresAt}, ${now})`
        );
      }
      const baseUrl = (origin || "https://studolaapp-trvcrgyj.manus.space").replace(/\/$/, "");
      const resetUrl = `${baseUrl}/reset-password?token=${token}`;
      // Notify owner so they can forward the link to the user during beta
      try {
        const { notifyOwner } = await import("./notification");
        await notifyOwner({
          title: `🔑 Password Reset — ${user.name ?? user.email}`,
          content: `${user.name ?? ""} (${user.email}) requested a password reset.\n\nReset link (expires in 1 hour):\n${resetUrl}`,
        });
      } catch (_) { /* notification failure is non-fatal */ }
      res.json({ ok: true });
    } catch (err) {
      console.error("[auth/forgot-password] error", err);
      res.status(500).json({ error: "Failed to process request" });
    }
  });

  // Reset password — validate token and update hash
  app.post("/api/auth/reset-password", async (req, res) => {
    try {
      const { token, password } = req.body as { token: string; password: string };
      if (!token || !password) { res.status(400).json({ error: "Token and password required" }); return; }
      if (password.length < 8) { res.status(400).json({ error: "Password must be at least 8 characters" }); return; }
      const { eq, and, isNull, gt } = await import("drizzle-orm");
      const { getDb } = await import("../db");
      const { users: usersTable, passwordResetTokens } = await import("../../drizzle/schema");
      const dbConn = await getDb();
      if (!dbConn) { res.status(500).json({ error: "DB unavailable" }); return; }
      const now = Date.now();
      const tokenRows = await dbConn
        .select({ id: passwordResetTokens.id, userId: passwordResetTokens.userId })
        .from(passwordResetTokens)
        .where(and(
          eq(passwordResetTokens.token, token),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now)
        ))
        .limit(1);
      const row = tokenRows[0];
      if (!row) { res.status(400).json({ error: "Reset link is invalid or has expired" }); return; }
      const bcrypt = await import("bcryptjs");
      const passwordHash = await bcrypt.hash(password, 12);
      await dbConn.update(usersTable).set({ passwordHash }).where(eq(usersTable.id, row.userId));
      await dbConn.update(passwordResetTokens).set({ usedAt: now }).where(eq(passwordResetTokens.id, row.id));
      res.json({ ok: true });
    } catch (err) {
      console.error("[auth/reset-password] error", err);
      res.status(500).json({ error: "Failed to reset password" });
    }
  });

  // Dev-login bypass (test accounts only — no OAuth required)
  const ALLOWED_TEST_IDS: Record<string, string> = {
    "test-alex-chen-001": "test-alex-chen-001",
  };
  app.get("/api/dev-login", async (req, res) => {
    const openId = typeof req.query.openId === "string" ? req.query.openId : null;
    if (!openId || !ALLOWED_TEST_IDS[openId]) {
      res.status(403).json({ error: "Not a recognised test account" });
      return;
    }
    try {
      const user = await db.getUserByOpenId(openId);
      if (!user) { res.status(404).json({ error: "Test user not found in DB" }); return; }
      const sessionToken = await sdk.createSessionToken(openId, { name: user.name ?? "", expiresInMs: ONE_YEAR_MS });
      const cookieOptions = getSessionCookieOptions(req);
      res.cookie(COOKIE_NAME, sessionToken, { ...cookieOptions, maxAge: ONE_YEAR_MS });
      res.redirect(302, "/dashboard");
    } catch (err) {
      console.error("[dev-login] failed", err);
      res.status(500).json({ error: "Dev login failed" });
    }
  });

  // Voice upload endpoint (base64 audio → S3 URL)
  app.post("/api/upload-voice", async (req, res) => {
    try {
      const { audio } = req.body as { audio: string };
      if (!audio) { res.status(400).json({ error: "No audio" }); return; }
      const buffer = Buffer.from(audio, "base64");
      const { storagePut } = await import("../storage");
      const key = `voice-answers/${Date.now()}-${Math.random().toString(36).slice(2)}.webm`;
      const { url } = await storagePut(key, buffer, "audio/webm");
      res.json({ url });
    } catch (err) {
      console.error("upload-voice error", err);
      res.status(500).json({ error: "Upload failed" });
    }
  });

  // Voice transcribe endpoint (S3 URL → text via Whisper)
  app.post("/api/transcribe-voice", async (req, res) => {
    try {
      const { url } = req.body as { url: string };
      if (!url) { res.status(400).json({ error: "No url" }); return; }
      const { transcribeAudio } = await import("./voiceTranscription");
      const result = await transcribeAudio({ audioUrl: url });
      const text = "text" in result ? result.text : "";
      res.json({ text });
    } catch (err) {
      console.error("transcribe-voice error", err);
      res.status(500).json({ error: "Transcription failed" });
    }
  });

  // YouTube page proxy — fetches the YouTube watch page from the server so the
  // client can extract caption track URLs without hitting CORS restrictions.
  // The actual caption XML/JSON is fetched directly by the browser (no CORS issue).
  app.get("/api/youtube-proxy", async (req, res) => {
    try {
      const videoId = req.query.v as string;
      if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        res.status(400).json({ error: "Invalid video ID" }); return;
      }
      const https = await import("https");
      const options = {
        hostname: "www.youtube.com",
        path: `/watch?v=${videoId}&hl=en`,
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
          "Accept-Encoding": "identity",
          "Cookie": "CONSENT=YES+1; SOCS=CAISHAgBEhJnd3NfMjAyMzA4MDktMF9SQzEaAmVuIAEaBgiAo_CmBg",
        },
      };
      const pageHtml = await new Promise<string>((resolve, reject) => {
        const reqYt = (https as typeof import("https")).get(options as import("https").RequestOptions, (ytRes) => {
          let data = "";
          ytRes.on("data", (chunk: Buffer) => { data += chunk.toString(); });
          ytRes.on("end", () => resolve(data));
        });
        reqYt.on("error", reject);
        reqYt.setTimeout(10000, () => { reqYt.destroy(); reject(new Error("Timeout")); });
      });
      // Only return the portion of the page containing the player response to
      // avoid sending the full HTML (reduces response size significantly).
      const start = pageHtml.indexOf("ytInitialPlayerResponse");
      const snippet = start >= 0 ? pageHtml.slice(Math.max(0, start - 10), start + 200000) : pageHtml.slice(0, 50000);
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.send(snippet);
    } catch (err) {
      console.error("[youtube-proxy] error:", err);
      res.status(500).json({ error: "Failed to fetch YouTube page" });
    }
  });

  // ── Anki .apkg import endpoint ──────────────────────────────────────────────
  // Uses multer for multipart file upload, then parses the .apkg and inserts
  // the deck + cards into the user's custom decks.
  const multer = (await import("multer")).default;
  const upload = multer({ storage: multer.memoryStorage() }); // No file size limit

  app.post("/api/import-anki", upload.single("file"), async (req, res) => {
    // Extend timeout for large Anki files
    req.socket.setTimeout(180000);
    res.setTimeout(180000);
    try {
      // Authenticate the user via the same SDK used by tRPC
      const { sdk: authSdk } = await import("./sdk");
      let user;
      try {
        user = await authSdk.authenticateRequest(req);
      } catch (authErr) {
        console.error("[anki-import] Auth failed:", authErr);
        res.status(401).json({ error: "Not authenticated \u2014 please log in again" }); return;
      }

      // Validate the uploaded file
      const file = (req as any).file as Express.Multer.File | undefined;
      if (!file) { res.status(400).json({ error: "No file uploaded" }); return; }
      if (!file.originalname.toLowerCase().endsWith(".apkg")) {
        res.status(400).json({ error: "File must be a .apkg file" }); return;
      }

      // Parse the .apkg file
      const { parseApkg, rewriteDeckMedia } = await import("../ankiParser");
      const result = await parseApkg(file.buffer);

      if (result.decks.length === 0) {
        const errorMsg = result.errors.length > 0 ? result.errors[0] : "No decks found in file";
        res.status(400).json({ error: errorMsg }); return;
      }

      // Upload media files to S3 and build URL mapping (non-fatal — cards import even if S3 fails)
      const mediaUrlMap = new Map<string, string>();
      try {
        for (const deck of result.decks) {
          for (const media of deck.media) {
            if (mediaUrlMap.has(media.originalName)) continue; // already uploaded
            try {
              const { storagePut } = await import("../storage");
              const key = `anki-media/${user.id}/${Date.now()}-${media.originalName}`;
              const { url } = await storagePut(key, Buffer.from(media.data), media.mimeType);
              mediaUrlMap.set(media.originalName, url);
            } catch (uploadErr) {
              console.warn(`[anki-import] Failed to upload media ${media.originalName}:`, uploadErr);
            }
          }
        }
      } catch (mediaErr) {
        console.warn("[anki-import] Media upload skipped entirely:", mediaErr);
      }

      // Import each deck (most .apkg files contain a single deck)
      const importedDecks: Array<{ id: number; title: string; cardCount: number }> = [];
      for (let deck of result.decks) {
        // Rewrite media references in card HTML to point to S3 URLs
        if (mediaUrlMap.size > 0) {
          deck = rewriteDeckMedia(deck, mediaUrlMap);
        }

        const deckId = await db.importAnkiDeck(
          user.id,
          deck.name,
          deck.description,
          deck.cards.map(c => ({
            front: c.front,
            back: c.back,
            cardType: c.cardType,
          }))
        );

        if (deckId) {
          importedDecks.push({ id: deckId, title: deck.name, cardCount: deck.cards.length });
        }
      }

      res.json({
        success: true,
        decks: importedDecks,
        totalCards: result.totalCards,
        totalMedia: result.totalMedia,
        warnings: result.errors,
      });
    } catch (err: any) {
      console.error("[anki-import] error:", err);
      const message = err instanceof Error ? err.message : "Unknown error";
      if (!res.headersSent) {
        res.status(500).json({ error: `Import failed: ${message}` });
      }
    }
  });

  // Extend socket timeout for AI generation endpoints — these can take 60–120s
  // for large content with chunked parallel Claude calls. The default Node.js
  // HTTP socket timeout is 5s which kills long-running requests.
  const AI_GENERATION_ROUTES = [
    "ai.generateNotesPart",
    "ai.generateFlashcardsPart",
    "ai.generateQuizPart",
    "ai.generateAll",
    "ai.extractFile",
    "ai.extractVideoLink",
  ];
  app.use("/api/trpc", (req, res, next) => {
    const url = req.url || "";
    const isGeneration = AI_GENERATION_ROUTES.some(r => url.includes(r));
    if (isGeneration) {
      // Allow up to 3 minutes for generation requests
      req.socket.setTimeout(180000);
      res.setTimeout(180000);
    }
    next();
  });

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // Global error handler — must be registered BEFORE Vite/static middleware.
  // Ensures that any unhandled Express error returns JSON instead of an HTML page,
  // which would cause tRPC clients to fail with "Unexpected token '<'".
  app.use("/api", (
    err: Error,
    _req: import("express").Request,
    res: import("express").Response,
    _next: import("express").NextFunction
  ) => {
    console.error("[API Error]", err);
    // Report unexpected server errors to Sentry (skip auth/validation errors)
    if (process.env.SENTRY_DSN) {
      const status = (err as { status?: number }).status ?? 500;
      if (status >= 500) Sentry.captureException(err);
    }
    const status = (err as { status?: number }).status ?? 500;
    res.status(status).json({ error: err.message ?? "Internal server error" });
  });

  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const preferredPort = parseInt(process.env.PORT || "3000");
  const port = await findAvailablePort(preferredPort);

  if (port !== preferredPort) {
    console.log(`Port ${preferredPort} is busy, using port ${port} instead`);
  }

  // Set up Live Arena WebSocket engine
  setupLiveArena(server);

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    // Start background jobs (daily challenge seeder + mastery decay)
    startScheduler();
    // Run startup data migrations
    runStartupMigrations().catch(err => console.error('[startup-migration] failed', err));
  });
}

async function runStartupMigrations() {
  // ── Auto-migrate: add `notes` column to custom_decks if it doesn't exist ──
  // Commit a2e2d37 added `notes: text("notes")` to the Drizzle schema but the
  // production database was never migrated.  Drizzle generates SQL that includes
  // ALL schema columns, so every INSERT/SELECT on custom_decks fails with
  // "Unknown column 'notes'".  This self-healing migration fixes it on boot.
  try {
    const { getDb } = await import("../db");
    const { sql } = await import("drizzle-orm");
    const dbConn = await getDb();
    if (dbConn) {
      await dbConn.execute(sql`ALTER TABLE custom_decks ADD COLUMN notes TEXT`);
      console.log('[startup-migration] Added notes column to custom_decks.');
    }
  } catch (err: any) {
    // "Duplicate column name" (MySQL error 1060) means column already exists — safe to ignore
    if (err?.errno === 1060 || err?.message?.includes('Duplicate column')) {
      console.log('[startup-migration] custom_decks.notes column already exists — skipping.');
    } else {
      console.error('[startup-migration] Failed to add notes column:', err);
    }
  }

  // Ensure Alex Chen test account has a password set for email/password login
  try {
    const alexUser = await db.getUserByOpenId('test-alex-chen-001');
    if (alexUser && !alexUser.passwordHash) {
      const hash = await bcrypt.hash('Studola2026!', 12);
      await db.updatePasswordHash(alexUser.id, hash);
      console.log('[startup-migration] Alex Chen test account password set.');
    }
  } catch (err) {
    console.error('[startup-migration] Failed to set Alex Chen password:', err);
  }
  // Fix missing topic descriptions for topics seeded without descriptions
  const topicDescriptions: Array<{ id: number; description: string }> = [
    { id: 30040, description: 'Explore how the nervous system detects and interprets sensory information, including vision, hearing, taste, smell, and touch. Covers signal transduction, receptor types, and perceptual processing.' },
    { id: 30041, description: 'Deep dive into the CARS section with timed passage practice and strategic approaches. Covers pacing, passage mapping, question type recognition, and process of elimination.' },
    { id: 30042, description: 'Comprehensive coverage of the digestive, immune, and reproductive systems. Includes digestion and absorption, immune cell types and responses, and reproductive physiology.' },
    { id: 30044, description: 'Mid-phase CARS review focusing on strategy consolidation. Covers advanced passage mapping, trap answer identification, mixed question sets, and timing optimization.' },
    { id: 30045, description: 'Continued timed CARS practice with emphasis on applying all learned strategies under exam conditions. Builds speed, accuracy, and confidence for the real MCAT.' },
  ];
  for (const { id, description } of topicDescriptions) {
    await db.updateTopicDescription(id, description);
  }
  console.log('[startup-migration] Topic descriptions updated.');
}

startServer().catch(console.error);
