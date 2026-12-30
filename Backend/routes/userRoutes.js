import express from "express";
import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import resend from "../config/resend.js";

export default function validateUser(pool, redisClient) {
  const router = express.Router();

  async function invalidateUserSessions(userId) {
    for await (const keys of redisClient.scanIterator({
      MATCH: "chat:sess:*",
      COUNT: 100,
    })) {
      for (const key of keys) {
        const sessionData = await redisClient.get(key);

        if (!sessionData) continue;

        const session = JSON.parse(sessionData);

        if (String(session.userId) === String(userId)) {
          await redisClient.del(key);
        }
      }
    }
  }

  router.post("/register", async (req, res) => {
    try {
      const { name, email, password } = req.body;
      const saltRounds = 10;
      const hashedPassword = await bcrypt.hash(password, saltRounds);

      const result = await pool.query(
        "SELECT id FROM users WHERE username = $1 OR email = $2;",
        [name, email],
      );

      if (result.rows.length > 0)
        return res.status(400).json({ message: "Record Exists." });

      const dataOfUser = await pool.query(
        "INSERT INTO users (username, email, password) VALUES ($1,$2,$3) RETURNING id, username, email, created_at;",
        [name, email, hashedPassword],
      );

      return res.status(201).json({
        message: "Successfull.",
        data: {
          id: dataOfUser.rows[0].id,
          name: dataOfUser.rows[0].username,
          email: dataOfUser.rows[0].email,
          created_at: dataOfUser.rows[0].created_at,
        },
      });
    } catch (error) {
      res.status(500).json({ message: "Internal server error." });
    }
  });

  router.get("/me", async (req, res) => {
    try {
      if (!req.session.userId) {
        return res.status(401).json({
          message: "Not authenticated.",
        });
      }

      const result = await pool.query(
        `SELECT id, username, email, created_at
       FROM users
       WHERE id = $1`,
        [req.session.userId],
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          message: "User not found.",
        });
      }

      return res.status(200).json({
        message: "Successfull.",
        data: {
          id: result.rows[0].id,
          name: result.rows[0].username,
          email: result.rows[0].email,
          created_at: result.rows[0].created_at,
        },
      });
    } catch (error) {
      return res.status(500).json({
        message: "Server side error.",
      });
    }
  });

  router.post("/login", async (req, res) => {
    try {
      const { name, password } = req.body;
      const result = await pool.query(
        "SELECT u.* FROM users u WHERE email = $1;",
        [name],
      );

      if (result.rows.length === 0)
        return res.status(400).json({ message: "User does not exists." });

      const isMatch = await bcrypt.compare(password, result.rows[0].password);

      if (!isMatch)
        return res.status(400).json({ message: "Invalid credentials." });

      // Regenerate session ID after successful login
      await new Promise((resolve, reject) => {
        req.session.regenerate((error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      req.session.userId = result.rows[0].id;

      await new Promise((resolve, reject) => {
        req.session.save((error) => {
          if (error) reject(error);
          else resolve();
        });
      });

      return res.status(200).json({
        message: "Successfull.",
        data: {
          id: result.rows[0].id,
          name: result.rows[0].username,
          email: result.rows[0].email,
          created_at: result.rows[0].created_at,
        },
      });
    } catch (error) {
      return res.status(500).json({ message: "Server side error." });
    }
  });

  router.post("/logout", (req, res) => {
    req.session.destroy((error) => {
      if (error) {
        return res.status(500).json({
          message: "Could not log out.",
        });
      }

      res.clearCookie("chat.sid", {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
      });

      return res.status(200).json({
        message: "Logged out successfully.",
      });
    });
  });

  router.post("/forgot-password", async (req, res) => {
    try {
      const { email } = req.body;

      const result = await pool.query(
        "SELECT id FROM users WHERE email = $1;",
        [email],
      );

      // Always return the same response to avoid revealing registered emails.
      if (result.rows.length === 0) {
        return res.status(200).json({
          message: "If the account exists, a reset link will be sent.",
        });
      }

      // Generate a secure random token.
      const token = randomBytes(32).toString("hex");

      // Set token expiration to 15 minutes.
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

      // Save or replace the user's existing reset token.
      await pool.query(
        `INSERT INTO password_reset_tokens (user_id, token, expires_at)
       VALUES ($1, $2, $3)
       ON CONFLICT (user_id)
       DO UPDATE SET token = $2, expires_at = $3;`,
        [result.rows[0].id, token, expiresAt],
      );

      const resetLink = `https://chittochat.vercel.app/reset-password?token=${token}`;

      await resend.emails.send({
        from: "ChittoChat <onboarding@resend.dev>",
        to: email,
        subject: "Reset your ChittoChat password",
        html: `
    <h2>Password Reset</h2>
    <p>We received a request to reset your password.</p>
    <p>Click the button below to continue:</p>
    <a href="${resetLink}"
       style="padding: 12px 20px; background: #000; color: #fff; text-decoration: none; border-radius: 5px;">
       Reset Password
    </a>
    <p>This link expires in 15 minutes.</p>
    <p>If you didn't request this, you can ignore this email.</p>
  `,
      });

      return res.status(200).json({
        message: "If the account exists, a reset link will be sent.",
      });
    } catch (error) {
      return res.status(500).json({
        message: "Internal server error.",
      });
    }
  });

  router.post("/reset-password", async (req, res) => {
    try {
      const { token, password } = req.body;

      if (!token || !password || password.length < 8) {
        return res.status(400).json({
          message: "Invalid request.",
        });
      }

      const client = await pool.connect();

      let userId;

      try {
        await client.query("BEGIN");

        const result = await client.query(
          `SELECT user_id FROM password_reset_tokens
         WHERE token = $1 AND expires_at > NOW()
         FOR UPDATE;`,
          [token],
        );

        if (result.rows.length === 0) {
          await client.query("ROLLBACK");

          return res.status(400).json({
            message: "Invalid or expired reset link.",
          });
        }

        userId = result.rows[0].user_id;

        const hashedPassword = await bcrypt.hash(password, 10);

        await client.query("UPDATE users SET password = $1 WHERE id = $2;", [
          hashedPassword,
          userId,
        ]);

        await client.query(
          "DELETE FROM password_reset_tokens WHERE user_id = $1;",
          [userId],
        );

        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }

      await invalidateUserSessions(userId);

      req.app.get("io")?.in(`user_${userId}`).disconnectSockets(true);

      return res.status(200).json({
        message: "Password reset successfully.",
      });
    } catch (error) {
      return res.status(500).json({
        message: "Internal server error.",
      });
    }
  });

  return router;
}
