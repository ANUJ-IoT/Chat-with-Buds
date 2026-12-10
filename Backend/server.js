import dotenv from "dotenv/config";
import { createServer } from "node:http";
import { Server } from "socket.io";
import pool from "./config/db.js";
import app, { sessionMiddleware } from "./index.js";

const server = createServer(app);

const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173", "https://chittochat.vercel.app"],
    credentials: true,
  },
});

console.log("Socket.IO server initialized.");

io.engine.on("connection_error", (error) => {
  console.error("Socket.IO connection error:", error);
});

io.engine.on("connection", (socket) => {
  console.log("Engine.IO connection established:", socket.id);

  socket.on("close", (reason) => {
    console.log("Engine.IO connection closed:", socket.id, reason);
  });
});
app.set("io", io);

const onlineUsers = new Map();

io.engine.use(sessionMiddleware);

io.use((socket, next) => {
  const session = socket.request.session;

  if (!session?.userId) {
    return next(new Error("Not authenticated"));
  }

  socket.userId = session.userId;
  next();
});

io.on("connection", async (socket) => {
  socket.join(`user_${socket.userId}`);
  const userId = String(socket.userId);

  const connections = onlineUsers.get(userId) || 0;

  onlineUsers.set(userId, connections + 1);

  socket.on("disconnect", () => {
    const userId = String(socket.userId);

    const connections = onlineUsers.get(userId) || 0;

    if (connections <= 1) {
      onlineUsers.delete(userId);

      for (const conversationId of socket.data.conversationIds || []) {
        io.to(`conversation_${conversationId}`).emit("user_status", {
          userId,
          online: false,
        });
      }
    } else {
      onlineUsers.set(userId, connections - 1);
    }
  });

  try {
    const result = await pool.query(
      "SELECT conversation_id FROM conversation_members WHERE user_id = $1",
      [socket.userId],
    );

    if (!socket.connected) return;

    socket.data.conversationIds = result.rows.map(
      (conversation) => conversation.conversation_id,
    );

    for (const conversationId of socket.data.conversationIds) {
      socket.join(`conversation_${conversationId}`);

      io.to(`conversation_${conversationId}`).emit("user_status", {
        userId: String(socket.userId),
        online: true,
      });
    }

    const participants = await pool.query(
      `SELECT DISTINCT cm.user_id
   FROM conversation_members cm
   WHERE cm.conversation_id = ANY($1)
   AND cm.user_id != $2`,
      [socket.data.conversationIds, socket.userId],
    );

    const presence = participants.rows.map((participant) => ({
      userId: String(participant.user_id),
      online: onlineUsers.has(String(participant.user_id)),
    }));

    socket.emit("presence_snapshot", presence);
  } catch (error) {
    console.error("Error joining conversation rooms:", error);
    socket.disconnect(true);
  }
});

server.listen(process.env.PORT, () => {
  console.log("Running on port:", process.env.PORT);
});
