import db from "../Drizzle/db.js";
import {
  conversations,
  chatMessages,
  registeredAdmins,
  activityLogs,
} from "../Drizzle/schema.js";
import { and, eq, or, desc, isNull, sql } from "drizzle-orm";

export type ChatParticipant = {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: "super_admin" | "admin";
  lastSeenAt: string | null;
  isActive: boolean;
};

const EDIT_WINDOW_MS = 60 * 1000;

const superAdminParticipant = (): ChatParticipant => ({
  id: 0,
  email: process.env.SUPER_ADMIN_EMAIL || "superadmin@portfolio.local",
  firstName: process.env.SUPER_ADMIN_FIRST_NAME || "Super",
  lastName: process.env.SUPER_ADMIN_LAST_NAME || "Admin",
  role: "super_admin",
  lastSeenAt: null,
  isActive: true,
});

const adminToParticipant = (a: any): ChatParticipant => ({
  id: a.id,
  email: a.email,
  firstName: a.firstName,
  lastName: a.lastName,
  role: a.role,
  lastSeenAt: a.lastSeenAt ? new Date(a.lastSeenAt).toISOString() : null,
  isActive: a.isActive,
});

const normalizePair = (a: number, b: number): [number, number] =>
  a < b ? [a, b] : [b, a];

export const listChattableUsersService = async () => {
  const admins = await db.query.registeredAdmins.findMany({
    where: eq(registeredAdmins.isActive, true),
  });
  return [superAdminParticipant(), ...admins.map(adminToParticipant)];
};

export const getOrCreateConversationService = async (userId: number, otherId: number) => {
  if (userId === otherId) throw new Error("You cannot start a conversation with yourself");

  if (otherId !== 0) {
    const other = await db.query.registeredAdmins.findFirst({
      where: eq(registeredAdmins.id, otherId),
    });
    if (!other || !other.isActive) throw new Error("Recipient is not available");
  }

  const [a, b] = normalizePair(userId, otherId);

  const existing = await db.query.conversations.findFirst({
    where: and(eq(conversations.participantAId, a), eq(conversations.participantBId, b)),
  });

  if (existing) {
    if (existing.deletedAt) {
      const [restored] = await db
        .update(conversations)
        .set({ deletedAt: null, deletedByAdminId: null })
        .where(eq(conversations.id, existing.id))
        .returning();
      return restored;
    }
    return existing;
  }

  const [created] = await db
    .insert(conversations)
    .values({ participantAId: a, participantBId: b })
    .returning();

  return created;
};

const loadParticipantMap = async (ids: Set<number>) => {
  if (ids.size === 0) return new Map<number, any>();
  const admins = await db.query.registeredAdmins.findMany();
  const map = new Map<number, any>();
  admins.forEach((a) => map.set(a.id, a));
  return map;
};

const buildConversationRow = (
  c: any,
  userId: number,
  adminMap: Map<number, any>,
  unreadCount: number
) => {
  const participantFor = (id: number): ChatParticipant | null => {
    if (id === 0) return superAdminParticipant();
    const a = adminMap.get(id);
    return a ? adminToParticipant(a) : null;
  };

  const aParticipant = participantFor(c.participantAId);
  const bParticipant = participantFor(c.participantBId);
  const participants = [aParticipant, bParticipant].filter(
    (p): p is ChatParticipant => p !== null
  );
  const isSuperAdminInvolved = c.participantAId === 0 || c.participantBId === 0;

  let otherId = 0;
  if (userId === c.participantAId) otherId = c.participantBId;
  else if (userId === c.participantBId) otherId = c.participantAId;
  else otherId = c.participantAId;

  const otherParticipant = participantFor(otherId);

  return {
    id: c.id,
    participantAId: c.participantAId,
    participantBId: c.participantBId,
    lastMessageAt: c.lastMessageAt,
    lastMessagePreview: c.lastMessagePreview,
    unreadCount,
    otherParticipant,
    participants,
    isSuperAdminInvolved,
  };
};

export const listConversationsService = async (
  userId: number,
  role: "super_admin" | "admin"
) => {
  const where =
    role === "super_admin"
      ? isNull(conversations.deletedAt)
      : and(
          or(
            eq(conversations.participantAId, userId),
            eq(conversations.participantBId, userId)
          ),
          isNull(conversations.deletedAt)
        );

  const rows = await db.query.conversations.findMany({
    where,
    orderBy: desc(conversations.lastMessageAt),
  });

  const adminIds = new Set<number>();
  rows.forEach((c) => {
    if (c.participantAId !== 0) adminIds.add(c.participantAId);
    if (c.participantBId !== 0) adminIds.add(c.participantBId);
  });

  const adminMap = await loadParticipantMap(adminIds);
  const conversationIds = rows.map((r) => r.id);

  const unreadMap = new Map<number, number>();
  if (conversationIds.length > 0) {
    const unreadRows = await db
      .select({
        conversationId: chatMessages.conversationId,
        count: sql<number>`count(*)::int`,
      })
      .from(chatMessages)
      .where(
        and(
          sql`${chatMessages.conversationId} = ANY(${sql.raw(
            `ARRAY[${conversationIds.join(",")}]`
          )})`,
          isNull(chatMessages.readAt),
          sql`${chatMessages.senderId} != ${userId}`
        )
      )
      .groupBy(chatMessages.conversationId);
    unreadRows.forEach((r) => unreadMap.set(r.conversationId, Number(r.count)));
  }

  return rows.map((c) => buildConversationRow(c, userId, adminMap, unreadMap.get(c.id) || 0));
};

export const listAllAdminConversationsService = async () => {
  const rows = await db.query.conversations.findMany({
    where: isNull(conversations.deletedAt),
    orderBy: desc(conversations.lastMessageAt),
  });

  const adminIds = new Set<number>();
  rows.forEach((c) => {
    if (c.participantAId !== 0) adminIds.add(c.participantAId);
    if (c.participantBId !== 0) adminIds.add(c.participantBId);
  });

  const adminMap = await loadParticipantMap(adminIds);

  return rows.map((c) => {
    const participantFor = (id: number): ChatParticipant | null => {
      if (id === 0) return superAdminParticipant();
      const a = adminMap.get(id);
      return a ? adminToParticipant(a) : null;
    };
    const a = participantFor(c.participantAId);
    const b = participantFor(c.participantBId);
    return {
      id: c.id,
      participantAId: c.participantAId,
      participantBId: c.participantBId,
      lastMessageAt: c.lastMessageAt,
      lastMessagePreview: c.lastMessagePreview,
      createdAt: c.createdAt,
      participants: [a, b].filter((p): p is ChatParticipant => p !== null),
      isSuperAdminInvolved: c.participantAId === 0 || c.participantBId === 0,
    };
  });
};

export const getConversationByIdService = async (conversationId: number) => {
  const found = await db.query.conversations.findFirst({
    where: eq(conversations.id, conversationId),
  });
  if (!found) throw new Error("Conversation not found");
  return found;
};

export const canAccessConversationService = async (
  conversationId: number,
  userId: number,
  role: "super_admin" | "admin"
) => {
  const conv = await getConversationByIdService(conversationId);
  if (conv.deletedAt) throw new Error("Conversation not found");
  if (role === "super_admin") return conv;
  if (conv.participantAId !== userId && conv.participantBId !== userId) {
    throw new Error("You do not have access to this conversation");
  }
  return conv;
};

export const listMessagesService = async (
  conversationId: number,
  userId: number,
  role: "super_admin" | "admin",
  before: number | null,
  limit = 50
) => {
  await canAccessConversationService(conversationId, userId, role);

  const whereBase = eq(chatMessages.conversationId, conversationId);
  const where = before ? and(whereBase, sql`${chatMessages.id} < ${before}`) : whereBase;

  const rows = await db.query.chatMessages.findMany({
    where,
    orderBy: desc(chatMessages.id),
    limit,
  });

  return rows.reverse();
};

export const saveMessageService = async (
  conversationId: number,
  senderId: number,
  senderRole: "super_admin" | "admin",
  body: string
) => {
  const trimmed = body.trim();
  if (!trimmed) throw new Error("Message body is required");
  if (trimmed.length > 5000) throw new Error("Message is too long (max 5000 chars)");

  const conv = await getConversationByIdService(conversationId);
  if (conv.deletedAt) throw new Error("Conversation not found");
  if (conv.participantAId === conv.participantBId) throw new Error("Invalid conversation");

  const [message] = await db
    .insert(chatMessages)
    .values({
      conversationId,
      senderId,
      senderRole,
      body: trimmed,
    })
    .returning();

  await db
    .update(conversations)
    .set({
      lastMessageAt: new Date(),
      lastMessagePreview: trimmed.length > 200 ? trimmed.slice(0, 197) + "..." : trimmed,
    })
    .where(eq(conversations.id, conversationId));

  return message;
};

export const editMessageService = async (
  messageId: number,
  senderId: number,
  newBody: string
) => {
  const trimmed = newBody.trim();
  if (!trimmed) throw new Error("Message body is required");
  if (trimmed.length > 5000) throw new Error("Message is too long (max 5000 chars)");

  const message = await db.query.chatMessages.findFirst({
    where: eq(chatMessages.id, messageId),
  });
  if (!message) throw new Error("Message not found");
  if (message.senderId !== senderId) throw new Error("You can only edit your own messages");

  const ageMs = Date.now() - new Date(message.createdAt).getTime();
  if (ageMs > EDIT_WINDOW_MS) {
    throw new Error("Edit window has expired (1 minute)");
  }

  const [updated] = await db
    .update(chatMessages)
    .set({ body: trimmed, editedAt: new Date() })
    .where(eq(chatMessages.id, messageId))
    .returning();

  const conv = await getConversationByIdService(message.conversationId);
  if (conv && !conv.deletedAt) {
    const latest = await db.query.chatMessages.findFirst({
      where: eq(chatMessages.conversationId, message.conversationId),
      orderBy: desc(chatMessages.id),
    });
    if (latest && latest.id === messageId) {
      await db
        .update(conversations)
        .set({
          lastMessagePreview: trimmed.length > 200 ? trimmed.slice(0, 197) + "..." : trimmed,
        })
        .where(eq(conversations.id, message.conversationId));
    }
  }

  return updated;
};

export const markMessageDeliveredService = async (messageId: number) => {
  const [updated] = await db
    .update(chatMessages)
    .set({ deliveredAt: new Date() })
    .where(and(eq(chatMessages.id, messageId), isNull(chatMessages.deliveredAt)))
    .returning();
  return updated || null;
};

export const markConversationReadService = async (
  conversationId: number,
  userId: number,
  role: "super_admin" | "admin"
) => {
  const conv = await canAccessConversationService(conversationId, userId, role);

  const updated = await db
    .update(chatMessages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(chatMessages.conversationId, conversationId),
        isNull(chatMessages.readAt),
        sql`${chatMessages.senderId} != ${userId}`
      )
    )
    .returning({ id: chatMessages.id });

  return { conversation: conv, updated: updated.length > 0, updatedIds: updated.map((u) => u.id) };
};

export const markMessagesReadUpToService = async (
  conversationId: number,
  upToMessageId: number,
  userId: number,
  role: "super_admin" | "admin"
) => {
  await canAccessConversationService(conversationId, userId, role);

  const updated = await db
    .update(chatMessages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(chatMessages.conversationId, conversationId),
        isNull(chatMessages.readAt),
        sql`${chatMessages.senderId} != ${userId}`,
        sql`${chatMessages.id} <= ${upToMessageId}`
      )
    )
    .returning({ id: chatMessages.id });

  return updated.map((r) => r.id);
};

export const deleteConversationService = async (
  conversationId: number,
  adminId: number,
  ipAddress: string
) => {
  if (adminId !== 0) throw new Error("Only the Super Admin can delete conversations");

  const conv = await getConversationByIdService(conversationId);

  await db
    .update(conversations)
    .set({ deletedAt: new Date(), deletedByAdminId: adminId })
    .where(eq(conversations.id, conversationId));

  await db.insert(activityLogs).values({
    userType: "super_admin",
    userIdentifier: "env-super-admin",
    actionType: "DELETE_CHAT_CONVERSATION",
    actionDetails: `Deleted conversation #${conversationId} between admins ${conv.participantAId} and ${conv.participantBId}`,
    ipAddress,
  });

  return { deleted: true, conversationId };
};

export const logConversationOpenService = async (
  conversationId: number,
  adminId: number,
  ipAddress: string
) => {
  if (adminId !== 0) return;
  await db.insert(activityLogs).values({
    userType: "super_admin",
    userIdentifier: "env-super-admin",
    actionType: "OPEN_CHAT_CONVERSATION",
    actionDetails: `Super admin opened conversation #${conversationId}`,
    ipAddress,
  });
};