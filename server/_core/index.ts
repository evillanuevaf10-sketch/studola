import "dotenv/config";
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

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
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

  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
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
  });
}

startServer().catch(console.error);
