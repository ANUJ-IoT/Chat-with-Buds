import express from "express";
import cors from "cors";
import session from "express-session";
import { RedisStore } from "connect-redis";
import { createClient } from "redis";
import { rateLimit } from "express-rate-limit";
import pool from "./config/db.js";
import validateUser from "./routes/userRoutes.js";
import handleUsers from "./routes/users.js";
import handleConversations from "./routes/conversations.js";
import handleMessages from "./routes/messages.js";

const app = express();

app.set("trust proxy", 1);

export const redisClient = createClient({
  url: process.env.REDIS_URL || "redis://localhost:6379",
});

redisClient.on("error", (error) => {
  console.error("Redis error:", error);
});

await redisClient.connect();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later!" },
});

app.use(limiter);

// async function test_connection() {
//   try {
//     const result = await pool.query("SELECT NOW()");
//     console.log("connected");
//     console.log("database time ", result.rows[0].now);
//   } catch (error) {
//     console.log(error.message);
//   } finally {
//     await pool.end();
//   }
// }

// test_connection();
app.use(
  cors({
    origin: ["http://localhost:5173", "https://chittochat.vercel.app"],
    credentials: true,
  }),
);

app.use(express.json());
export const sessionStore = new RedisStore({
  client: redisClient,
  prefix: "chat:sess:",
});

export const sessionMiddleware = session({
  store: sessionStore,
  name: "chat.sid",
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  },
});

app.use(sessionMiddleware);

app.use("/authentication", validateUser(pool, redisClient));
app.use("/users", handleUsers(pool));
app.use("/conversations", handleConversations(pool));
app.use("/messages", handleMessages(pool));

export default app;
