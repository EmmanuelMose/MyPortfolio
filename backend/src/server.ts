import "dotenv/config";
import { createServer } from "http";
import app from "./index.js";
import { initChatSocket } from "./chat/chart.socket.js";
import { ensureDefaultSettingsService } from "./settings/settings.service.js";

const PORT = Number(process.env.PORT) || 5000;

const allowedOrigins = [
  "http://localhost:5173",
  "http://localhost:5174",
  "http://localhost:5175",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:5174",
  "http://127.0.0.1:5175",
  process.env.PUBLIC_FRONTEND_URL,
  process.env.ADMIN_FRONTEND_URL,
].filter(Boolean) as string[];

const server = createServer(app);
initChatSocket(server, allowedOrigins);

server.listen(PORT, async () => {
  console.log(`Server + Socket.IO running on http://localhost:${PORT}`);
  try {
    await ensureDefaultSettingsService();
    console.log("Default settings ensured");
  } catch (err) {
    console.error("Failed to seed default settings:", err);
  }
});