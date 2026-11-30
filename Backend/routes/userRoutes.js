import express from "express";
import bcrypt from "bcrypt";

export default function validateUser(pool) {
  const router = express.Router();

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

      // Store the user's ID in the session
      req.session.userId = result.rows[0].id;

      // Save the session to Redis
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

  return router;
}
