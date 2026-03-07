/**
 * Live Arena — real-time multiplayer quiz engine
 *
 * Architecture:
 *  - Each "arena room" is identified by a 6-char code
 *  - Host creates a room, picks a topic; others join by code
 *  - When host starts, questions are pushed one-by-one to all players
 *  - Faster correct answers earn more points (speed bonus)
 *  - After all questions, final scores are broadcast
 */

import { Server as SocketIOServer, Socket } from "socket.io";
import { Server as HttpServer } from "http";
import { getQuizQuestionsByTopic } from "./db";

// ── Types ────────────────────────────────────────────────────────────────────

interface Player {
  socketId: string;
  userId: number;
  name: string;
  avatar: string | null;
  score: number;
  streak: number;
  answeredCurrentQ: boolean;
}

interface ArenaRoom {
  code: string;
  hostSocketId: string;
  topicId: number | null;
  topicName: string | null;
  players: Map<string, Player>;
  questions: Array<{
    id: number;
    question: string;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctOption: string;
    explanation: string | null;
  }>;
  currentQuestionIdx: number;
  questionStartTime: number;
  status: "lobby" | "question" | "answer" | "finished";
  questionTimerMs: number; // ms per question
  questionTimerId: ReturnType<typeof setTimeout> | null;
}

// ── In-memory store ──────────────────────────────────────────────────────────

const rooms = new Map<string, ArenaRoom>();

function generateCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

function getLeaderboard(room: ArenaRoom) {
  return Array.from(room.players.values() as Iterable<Player>)
    .sort((a: Player, b: Player) => b.score - a.score)
    .map((p: Player, rank: number) => ({
      rank: rank + 1,
      userId: p.userId,
      name: p.name,
      avatar: p.avatar,
      score: p.score,
    }));
}

// ── Socket.IO setup ──────────────────────────────────────────────────────────

export function setupLiveArena(httpServer: HttpServer) {
  const io = new SocketIOServer(httpServer, {
    path: "/ws/arena",
    cors: { origin: "*", methods: ["GET", "POST"] },
  });

  io.on("connection", (socket: Socket) => {
    // ── Create room ────────────────────────────────────────────────────────
    socket.on("arena:create", (data: { userId: number; name: string; avatar: string | null }) => {
      let code = generateCode();
      while (rooms.has(code)) code = generateCode();

      const room: ArenaRoom = {
        code,
        hostSocketId: socket.id,
        topicId: null,
        topicName: null,
        players: new Map(),
        questions: [],
        currentQuestionIdx: -1,
        questionStartTime: 0,
        status: "lobby",
        questionTimerMs: 20000,
        questionTimerId: null,
      };

    const host: Player = {
      socketId: socket.id,
      userId: data.userId,
      name: data.name,
      avatar: data.avatar,
      score: 0,
      streak: 0,
      answeredCurrentQ: false,
    };

      room.players.set(socket.id, host);
      rooms.set(code, room);
      socket.join(code);

      socket.emit("arena:created", { code });
      socket.emit("arena:lobby", {
        code,
        players: Array.from(room.players.values() as Iterable<Player>).map((p: Player) => ({ userId: p.userId, name: p.name, avatar: p.avatar })),
        isHost: true,
      });
    });

    // ── Join room ──────────────────────────────────────────────────────────
    socket.on("arena:join", (data: { code: string; userId: number; name: string; avatar: string | null }) => {
      const room = rooms.get(data.code.toUpperCase());
      if (!room) { socket.emit("arena:error", { message: "Room not found. Check the code and try again." }); return; }
      if (room.status !== "lobby") { socket.emit("arena:error", { message: "Game already in progress." }); return; }
      if (room.players.size >= 8) { socket.emit("arena:error", { message: "Room is full (max 8 players)." }); return; }

      const player: Player = {
        socketId: socket.id,
        userId: data.userId,
        name: data.name,
        avatar: data.avatar,
        score: 0,
        streak: 0,
        answeredCurrentQ: false,
      };

      room.players.set(socket.id, player);
      socket.join(data.code.toUpperCase());

      const playerList = Array.from(room.players.values() as Iterable<Player>).map((p: Player) => ({ userId: p.userId, name: p.name, avatar: p.avatar }));
      io.to(data.code.toUpperCase()).emit("arena:lobby", {
        code: data.code.toUpperCase(),
        players: playerList,
        isHost: false,
      });
      socket.emit("arena:joined", { code: data.code.toUpperCase(), isHost: false });
    });

    // ── Set topic ──────────────────────────────────────────────────────────
    socket.on("arena:setTopic", (data: { code: string; topicId: number; topicName: string }) => {
      const room = rooms.get(data.code);
      if (!room || room.hostSocketId !== socket.id) return;
      room.topicId = data.topicId;
      room.topicName = data.topicName;
      io.to(data.code).emit("arena:topicSet", { topicId: data.topicId, topicName: data.topicName });
    });

    // ── Start game ─────────────────────────────────────────────────────────
    socket.on("arena:start", async (data: { code: string; questionTimerMs?: number }) => {
      const room = rooms.get(data.code);
      if (!room || room.hostSocketId !== socket.id) return;
      if (!room.topicId) { socket.emit("arena:error", { message: "Select a topic first." }); return; }

      const allQs = await getQuizQuestionsByTopic(room.topicId);
      if (allQs.length === 0) { socket.emit("arena:error", { message: "No questions available for this topic." }); return; }

      const shuffled = [...allQs].sort(() => Math.random() - 0.5).slice(0, 10);
      room.questions = shuffled.map(q => ({
        id: q.id,
        question: q.question,
        optionA: q.optionA,
        optionB: q.optionB,
        optionC: q.optionC,
        optionD: q.optionD,
        correctOption: q.correctOption,
        explanation: q.explanation ?? null,
      }));
      room.questionTimerMs = data.questionTimerMs ?? 20000;
      room.status = "question";
      room.currentQuestionIdx = 0;

      // Reset all player scores
      for (const p of Array.from(room.players.values() as Iterable<Player>)) {
        p.score = 0;
        p.streak = 0;
        p.answeredCurrentQ = false;
      }

      io.to(data.code).emit("arena:gameStart", { totalQuestions: room.questions.length });
      pushQuestion(io, room);
    });

    // ── Submit answer ──────────────────────────────────────────────────────
    socket.on("arena:answer", (data: { code: string; answer: string }) => {
      const room = rooms.get(data.code);
      if (!room || room.status !== "question") return;

      const player = room.players.get(socket.id);
      if (!player || player.answeredCurrentQ) return;

      player.answeredCurrentQ = true;
      const q = room.questions[room.currentQuestionIdx];
      const isCorrect = data.answer === q.correctOption;
      const elapsed = Date.now() - room.questionStartTime;
      const speedBonus = isCorrect ? Math.max(0, Math.round((1 - elapsed / room.questionTimerMs) * 500)) : 0;
      const basePoints = isCorrect ? 1000 : 0;

      if (isCorrect) {
        player.streak++;
        const streakBonus = Math.min(player.streak - 1, 5) * 100;
        player.score += basePoints + speedBonus + streakBonus;
      } else {
        player.streak = 0;
      }

      // Send private result to this player
      socket.emit("arena:answerResult", {
        correct: isCorrect,
        correctOption: q.correctOption,
        pointsEarned: isCorrect ? basePoints + speedBonus : 0,
        streak: player.streak,
        totalScore: player.score,
      });

      // Broadcast live leaderboard update to all
      io.to(data.code).emit("arena:scoreUpdate", getLeaderboard(room));

      // If everyone has answered, advance early
      const allAnswered = Array.from(room.players.values() as Iterable<Player>).every((p: Player) => p.answeredCurrentQ);
      if (allAnswered && room.questionTimerId) {
        clearTimeout(room.questionTimerId);
        room.questionTimerId = null;
        showAnswer(io, room);
      }
    });

    // ── Disconnect ─────────────────────────────────────────────────────────
    socket.on("disconnect", () => {
      for (const [code, room] of Array.from(rooms.entries() as Iterable<[string, ArenaRoom]>)) {
        if (room.players.has(socket.id)) {
          const player = room.players.get(socket.id)!;
          room.players.delete(socket.id);

          if (room.players.size === 0) {
            // Clean up empty room
            if (room.questionTimerId) clearTimeout(room.questionTimerId);
            rooms.delete(code);
          } else {
            // If host left, assign new host
            if (room.hostSocketId === socket.id) {
              const newHost = Array.from(room.players.values() as Iterable<Player>)[0];
              if (newHost) {
                room.hostSocketId = newHost.socketId;
                io.to(newHost.socketId).emit("arena:hostTransfer", {});
              }
            }
            io.to(code).emit("arena:playerLeft", {
              userId: player.userId,
              name: player.name,
              players: Array.from(room.players.values() as Iterable<Player>).map((p: Player) => ({ userId: p.userId, name: p.name, avatar: p.avatar })),
            });
          }
          break;
        }
      }
    });
  });

  return io;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function pushQuestion(io: SocketIOServer, room: ArenaRoom) {
  const q = room.questions[room.currentQuestionIdx];
  room.questionStartTime = Date.now();
  room.status = "question";

  // Reset answered flags
  for (const p of Array.from(room.players.values() as Iterable<Player>)) p.answeredCurrentQ = false;

  io.to(room.code).emit("arena:question", {
    idx: room.currentQuestionIdx,
    total: room.questions.length,
    question: q.question,
    optionA: q.optionA,
    optionB: q.optionB,
    optionC: q.optionC,
    optionD: q.optionD,
    timeLimitMs: room.questionTimerMs,
  });

  room.questionTimerId = setTimeout(() => {
    showAnswer(io, room);
  }, room.questionTimerMs);
}

function showAnswer(io: SocketIOServer, room: ArenaRoom) {
  const q = room.questions[room.currentQuestionIdx];
  room.status = "answer";

  io.to(room.code).emit("arena:showAnswer", {
    correctOption: q.correctOption,
    explanation: q.explanation,
    leaderboard: getLeaderboard(room),
  });

  // Advance to next question after 4 seconds
  setTimeout(() => {
    room.currentQuestionIdx++;
    if (room.currentQuestionIdx >= room.questions.length) {
      // Game over
      room.status = "finished";
      io.to(room.code).emit("arena:gameOver", {
        leaderboard: getLeaderboard(room),
      });
      // Clean up room after 5 minutes
      setTimeout(() => rooms.delete(room.code), 5 * 60 * 1000);
    } else {
      pushQuestion(io, room);
    }
  }, 4000);
}
