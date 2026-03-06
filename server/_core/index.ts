import "dotenv/config";
import express from "express";
import { createServer } from "http";
import net from "net";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { startScheduler } from "../scheduler";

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

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    // Start background jobs (daily challenge seeder + mastery decay)
    startScheduler();
  });
}

startServer().catch(console.error);
