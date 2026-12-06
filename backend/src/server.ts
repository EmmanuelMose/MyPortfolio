import "dotenv/config";
import { createServer } from "http";
import app from "./index.js";
import { initChatSocket } from "./chat/chart.socket.js";

const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  process.env.PUBLIC_FRONTEND_URL,
  process.env.ADMIN_FRONTEND_URL,
].filter(Boolean) as string[];

const server = createServer(app);
initChatSocket(server, allowedOrigins);

server.listen(PORT, () => {
  console.log(`🚀 Server + Socket.IO running on http://localhost:${PORT}`);
});