import { Server, Socket } from "socket.io";
import { socketAuthMiddleware, SocketUser } from "../middleware/socketAuth.middleware.js";
import {
  getOrCreateConversationService,
  saveMessageService,
  editMessageService,
  markMessageDeliveredService,
  markMessagesReadUpToService,
  getConversationByIdService,
} from "./chat.service.js";
import db from "../Drizzle/db.js";
import { registeredAdmins } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";

let io: Server | null = null;

const onlineSockets = new Map<number, Set<string>>();
const socketLastActivity = new Map<string, number>();
const SEND_RATE_MS = 2000;

const emitToUser = (userId: number, event: string, payload: any) => {
  const set = onlineSockets.get(userId);
  if (!set || set.size === 0) return false;
  set.forEach((sid) => {
    io?.to(sid).emit(event, payload);
  });
  return true;
};

const broadcastPresence = (event: string, payload: any) => {
  if (!io) return;
  io.emit(event, payload);
};

const roomFor = (userId: number) => `user:${userId}`;

const persistLastSeen = async (userId: number) => {
  if (userId === 0) return;
  try {
    await db
      .update(registeredAdmins)
      .set({ lastSeenAt: new Date() })
      .where(eq(registeredAdmins.id, userId));
  } catch {
    /* ignore */
  }
};

export const initChatSocket = (httpServer: any, allowedOrigins: string[]) => {
  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
      methods: ["GET", "POST"],
    },
    path: "/socket.io",
  });

  io.use(socketAuthMiddleware);

  io.on("connection", async (socket: Socket) => {
    const user = (socket as any).user as SocketUser;
    if (!user) {
      socket.disconnect();
      return;
    }

    if (!onlineSockets.has(user.id)) onlineSockets.set(user.id, new Set());
    onlineSockets.get(user.id)!.add(socket.id);
    socket.join(roomFor(user.id));

    const wasOffline = onlineSockets.get(user.id)!.size === 1;

    await persistLastSeen(user.id);

    if (wasOffline) {
      broadcastPresence("presence:online", {
        userId: user.id,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    }

    socket.emit("presence:list", {
      userIds: Array.from(onlineSockets.keys()),
    });

    socket.on("chat:send", async (payload: any, ack?: (res: any) => void) => {
      try {
        const now = Date.now();
        const last = socketLastActivity.get(socket.id) || 0;
        if (now - last < SEND_RATE_MS) {
          return ack?.({ ok: false, error: "Slow down. Too many messages." });
        }
        socketLastActivity.set(socket.id, now);

        const toUserId = parseInt(String(payload?.toUserId), 10);
        const body = String(payload?.body || "");
        if (isNaN(toUserId) || toUserId < 0) return ack?.({ ok: false, error: "Invalid recipient" });
        if (toUserId === user.id) return ack?.({ ok: false, error: "Cannot message yourself" });
        if (!body.trim()) return ack?.({ ok: false, error: "Message is empty" });
        if (body.length > 5000) return ack?.({ ok: false, error: "Message too long" });

        const conv = await getOrCreateConversationService(user.id, toUserId);
        const message = await saveMessageService(conv.id, user.id, user.role, body);

        const peerId = conv.participantAId === user.id ? conv.participantBId : conv.participantAId;

        const delivered = emitToUser(peerId, "chat:new", {
          message,
          conversationId: conv.id,
          senderId: user.id,
        });

        if (delivered) {
          const updated = await markMessageDeliveredService(message.id);
          if (updated) message.deliveredAt = updated.deliveredAt;
          emitToUser(user.id, "chat:delivered", {
            messageId: message.id,
            deliveredAt: message.deliveredAt,
          });
        }

        emitToUser(peerId, "chat:new:notify", {
          conversationId: conv.id,
          senderId: user.id,
          preview: message.body.slice(0, 120),
        });

        ack?.({ ok: true, message, conversationId: conv.id });
      } catch (err: any) {
        ack?.({ ok: false, error: err?.message || "Failed to send message" });
      }
    });

    socket.on("chat:edit", async (payload: any, ack?: (res: any) => void) => {
      try {
        const messageId = parseInt(String(payload?.messageId), 10);
        const body = String(payload?.body || "");
        if (isNaN(messageId) || messageId <= 0) {
          return ack?.({ ok: false, error: "Invalid message" });
        }
        if (!body.trim()) return ack?.({ ok: false, error: "Message is empty" });

        const updated = await editMessageService(messageId, user.id, body);
        const conv = await getConversationByIdService(updated.conversationId);
        const peerId = conv.participantAId === user.id ? conv.participantBId : conv.participantAId;

        emitToUser(user.id, "chat:edited", { message: updated });
        emitToUser(peerId, "chat:edited", { message: updated });

        ack?.({ ok: true, message: updated });
      } catch (err: any) {
        ack?.({ ok: false, error: err?.message || "Failed to edit message" });
      }
    });

    socket.on("chat:read", async (payload: any) => {
      try {
        const conversationId = parseInt(String(payload?.conversationId), 10);
        const upToMessageId = parseInt(String(payload?.upToMessageId), 10);
        if (isNaN(conversationId) || isNaN(upToMessageId)) return;

        const conv = await getConversationByIdService(conversationId);
        if (!conv || conv.deletedAt) return;

        const ids = await markMessagesReadUpToService(
          conversationId,
          upToMessageId,
          user.id,
          user.role
        );

        if (ids.length === 0) return;

        const peerId = conv.participantAId === user.id ? conv.participantBId : conv.participantAId;
        emitToUser(peerId, "chat:read", {
          conversationId,
          messageIds: ids,
          readAt: new Date().toISOString(),
          readBy: user.id,
        });
      } catch {
        /* ignore */
      }
    });

    socket.on("chat:typing", (payload: any) => {
      const toUserId = parseInt(String(payload?.toUserId), 10);
      const conversationId = parseInt(String(payload?.conversationId), 10);
      const isTyping = !!payload?.isTyping;
      if (isNaN(toUserId) || isNaN(conversationId)) return;
      if (toUserId === user.id) return;
      emitToUser(toUserId, "chat:typing", {
        fromUserId: user.id,
        conversationId,
        isTyping,
      });
    });

    socket.on("disconnect", async () => {
      const set = onlineSockets.get(user.id);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineSockets.delete(user.id);
          await persistLastSeen(user.id);
          broadcastPresence("presence:offline", {
            userId: user.id,
            lastSeenAt: new Date().toISOString(),
          });
        }
      }
    });
  });

  return io;
};

export const getIo = () => io;