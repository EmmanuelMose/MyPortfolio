import { Server, Socket } from "socket.io";
import { socketAuthMiddleware, SocketUser } from "../middleware/socketAuth.middleware.js";
import {
  getOrCreateConversationService,
  saveMessageService,
  editMessageService,
  markMessageDeliveredService,
  markMessagesReadUpToService,
  getConversationByIdService,
  notifyVisitorOfflineService,
  notifyVisitorReplyService,
} from "./chat.service.js";
import db from "../Drizzle/db.js";
import { registeredAdmins, visitors } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";

let io: Server | null = null;

const onlineSockets = new Map<string, Set<string>>();
const socketLastActivity = new Map<string, number>();
const SEND_RATE_MS = 500;

const userKey = (role: string, id: number) => `${role}:${id}`;
const roomFor = (role: string, id: number) => `${role}:${id}`;

const participantType = (role: SocketUser["role"]): "admin" | "visitor" =>
  role === "visitor" ? "visitor" : "admin";

const emitToUser = (role: string, id: number, event: string, payload: any) => {
  const set = onlineSockets.get(userKey(role, id));
  if (!set || set.size === 0) return false;
  set.forEach((sid) => io?.to(sid).emit(event, payload));
  return true;
};

const isOnline = (role: string, id: number) => {
  const set = onlineSockets.get(userKey(role, id));
  return !!set && set.size > 0;
};

const broadcastPresence = (event: string, payload: any) => {
  if (!io) return;
  io.emit(event, payload);
};

const persistLastSeen = async (role: SocketUser["role"], id: number) => {
  try {
    if (role === "visitor") {
      await db.update(visitors).set({ lastSeenAt: new Date() }).where(eq(visitors.id, id));
    } else if (role !== "super_admin" && id !== 0) {
      await db
        .update(registeredAdmins)
        .set({ lastSeenAt: new Date() })
        .where(eq(registeredAdmins.id, id));
    }
  } catch {
  }
};

const displayName = (user: SocketUser) =>
  user.username || `${user.firstName || ""} ${user.lastName || ""}`.trim() || "Admin";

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

    const key = userKey(user.role, user.id);
    if (!onlineSockets.has(key)) onlineSockets.set(key, new Set());
    onlineSockets.get(key)!.add(socket.id);
    socket.join(roomFor(user.role, user.id));

    const wasOffline = onlineSockets.get(key)!.size === 1;

    await persistLastSeen(user.role, user.id);

    if (wasOffline) {
      broadcastPresence("presence:online", {
        userId: user.id,
        role: user.role,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
      });
    }

    socket.emit("presence:list", {
      users: Array.from(onlineSockets.keys()).map((k) => {
        const [role, id] = k.split(":");
        return { role, id: parseInt(id, 10) };
      }),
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
        const toUserType = String(payload?.toUserType || "admin") as "admin" | "visitor";
        const body = String(payload?.body || "");

        if (isNaN(toUserId) || toUserId < 0) return ack?.({ ok: false, error: "Invalid recipient" });
        if (toUserId === user.id && toUserType === participantType(user.role))
          return ack?.({ ok: false, error: "Cannot message yourself" });
        if (!body.trim()) return ack?.({ ok: false, error: "Message is empty" });
        if (body.length > 5000) return ack?.({ ok: false, error: "Message too long" });

        const conv = await getOrCreateConversationService(
          user.id,
          participantType(user.role),
          toUserId,
          toUserType
        );

        const message = await saveMessageService(conv.id, user.id, user.role, body);

        const senderIsA =
          conv.participantAId === user.id &&
          conv.participantAType === participantType(user.role);
        const peerId = senderIsA ? conv.participantBId : conv.participantAId;
        const peerType = senderIsA ? conv.participantBType : conv.participantAType;

        const peerOnline = isOnline(peerType, peerId);

        const delivered = emitToUser(peerType, peerId, "chat:new", {
          message,
          conversationId: conv.id,
          senderId: user.id,
          senderRole: user.role,
        });

        if (delivered && peerOnline) {
          const updated = await markMessageDeliveredService(message.id);
          if (updated) message.deliveredAt = updated.deliveredAt;
          emitToUser(user.role, user.id, "chat:delivered", {
            messageId: message.id,
            deliveredAt: message.deliveredAt,
          });
        } else if (!peerOnline) {
          if (user.role === "visitor") {
            const recipientName =
              peerType === "admin" && peerId === 0
                ? `${process.env.SUPER_ADMIN_FIRST_NAME || "Super"} ${process.env.SUPER_ADMIN_LAST_NAME || "Admin"}`
                : "Admin";
            await notifyVisitorOfflineService(user.id, recipientName, message.body.slice(0, 200));
          }
        }

        if (
          peerType === "visitor" &&
          (user.role === "admin" || user.role === "super_admin") &&
          !isOnline("visitor", peerId)
        ) {
          await notifyVisitorReplyService(peerId, displayName(user), message.body.slice(0, 200));
        }

        emitToUser(peerType, peerId, "chat:new:notify", {
          conversationId: conv.id,
          senderId: user.id,
          senderRole: user.role,
          senderName: displayName(user),
          preview: message.body.slice(0, 120),
        });

        ack?.({ ok: true, message, conversationId: conv.id, delivered: peerOnline });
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

        const senderIsA =
          conv.participantAId === user.id &&
          conv.participantAType === participantType(user.role);
        const peerId = senderIsA ? conv.participantBId : conv.participantAId;
        const peerType = senderIsA ? conv.participantBType : conv.participantAType;

        emitToUser(user.role, user.id, "chat:edited", { message: updated });
        emitToUser(peerType, peerId, "chat:edited", { message: updated });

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

        const readerIsA =
          conv.participantAId === user.id &&
          conv.participantAType === participantType(user.role);
        const peerId = readerIsA ? conv.participantBId : conv.participantAId;
        const peerType = readerIsA ? conv.participantBType : conv.participantAType;

        emitToUser(peerType, peerId, "chat:read", {
          conversationId,
          messageIds: ids,
          readAt: new Date().toISOString(),
          readBy: user.id,
          readByRole: user.role,
        });
      } catch {
      }
    });

    socket.on("chat:typing", (payload: any) => {
      const toUserId = parseInt(String(payload?.toUserId), 10);
      const toUserType = String(payload?.toUserType || "admin") as "admin" | "visitor";
      const conversationId = parseInt(String(payload?.conversationId), 10);
      const isTyping = !!payload?.isTyping;
      if (isNaN(toUserId) || isNaN(conversationId)) return;
      if (toUserId === user.id && toUserType === participantType(user.role)) return;
      emitToUser(toUserType, toUserId, "chat:typing", {
        fromUserId: user.id,
        fromRole: user.role,
        conversationId,
        isTyping,
      });
    });

    socket.on("disconnect", async () => {
      const set = onlineSockets.get(key);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineSockets.delete(key);
          await persistLastSeen(user.role, user.id);
          broadcastPresence("presence:offline", {
            userId: user.id,
            role: user.role,
            lastSeenAt: new Date().toISOString(),
          });
        }
      }
    });
  });

  return io;
};

export const getIo = () => io;