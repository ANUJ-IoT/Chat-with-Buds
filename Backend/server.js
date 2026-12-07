import dotenv from "dotenv/config";
// import { createServer } from "node:http";
import app from "./index.js";

// const server = createServer(app);

// const io = new Server(server, {
//   cors: {
//     origin: ["http://localhost:5173", "https://chittochat.vercel.app"],
//     credentials: true,
//   },
// });

// io.on("connection", (socket) => {
//   console.log("A user connected:", socket.id);

//   socket.on("disconnect", () => {
//     console.log("A user disconnected:", socket.id);
//   });
// });

app.listen(process.env.PORT, () => {
  console.log("Running on port:", process.env.PORT);
});
