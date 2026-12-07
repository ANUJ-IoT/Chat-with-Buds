import express from "express";

export default function handleMessages(pool) {
  const router = express.Router();

  router.get("/:conversation_id", async (req, res) => {
    try {
      const { conversation_id } = req.params;

      const membership = await pool.query(
        "SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2;",
        [conversation_id, req.session.userId],
      );

      if (membership.rows.length === 0) {
        return res.status(403).json({
          message: "You are not a member of this conversation.",
        });
      }

      const result = await pool.query(
        `SELECT
          m.id,
          m.conversation_id,
          m.sender_id,
          u.username,
          m.content,
          m.message_type,
          m.created_at
       FROM messages m
       JOIN users u
       ON u.id = m.sender_id
       WHERE m.conversation_id = $1
       ORDER BY m.created_at ASC;`,
        [conversation_id],
      );

      return res.status(200).json({
        message: "Messages retrieved successfully.",
        data: result.rows,
      });
    } catch (error) {
      return res.status(500).json({
        message: "Server side error.",
      });
    }
  });

  router.post("/", async (req, res) => {
    try {
      const { conversation_id, content } = req.body;
      const sender_id = req.session.userId;

      if (!content || !content.trim()) {
        return res.status(400).json({
          message: "Message content cannot be empty.",
        });
      }

      const membership = await pool.query(
        "SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2;",
        [conversation_id, sender_id],
      );

      if (membership.rows.length === 0) {
        return res.status(403).json({
          message: "You are not a member of this conversation.",
        });
      }

      const result = await pool.query(
        "INSERT INTO messages (conversation_id, sender_id, content) VALUES ($1, $2, $3) RETURNING id, conversation_id, sender_id, content, message_type, created_at;",
        [conversation_id, sender_id, content],
      );
      return res.status(201).json({
        message: "Message Sent Successfully.",
        data: result.rows[0],
      });
    } catch (error) {
      if (error.code === "23503") {
        return res.status(403).json({
          message: "Invalid conversation or sender is not a member.",
        });
      }
      return res.status(500).json({ message: "Server side error" });
    }
  });

  router.delete("/", async (req, res) => {
    try {
      const { conversation_id } = req.body;

      const membership = await pool.query(
        "SELECT 1 FROM conversation_members WHERE conversation_id = $1 AND user_id = $2;",
        [conversation_id, req.session.userId],
      );

      if (membership.rows.length === 0) {
        return res.status(403).json({
          message: "You are not a member of this conversation.",
        });
      }

      await pool.query("DELETE FROM messages WHERE conversation_id = $1;", [
        conversation_id,
      ]);
      return res.status(200).json({ message: "Deleted." });
    } catch (error) {
      return res
        .status(500)
        .json({ message: "Server side error." + error.message });
    }
  });

  return router;
}
