import crypto from "crypto";
import db from "../Drizzle/db.js";
import {
  conversations,
  chatMessages,
  registeredAdmins,
  visitors,
  activityLogs,
} from "../Drizzle/schema.js";
import { and, eq, or, desc, isNull, sql } from "drizzle-orm";
import { sendEmail } from "../mailer/mailer.js";

export type ChatRole = "super_admin" | "admin" | "visitor";
export type ParticipantType = "admin" | "visitor";

export type ChatParticipant = {
  id: number;
  email?: string;
  firstName?: string;
  lastName?: string;
  username?: string;
  role: ChatRole;
  lastSeenAt: string | null;
  isActive: boolean;
};

const EDIT_WINDOW_MS = 60 * 1000;
const OTP_TTL_MS = 10 * 60 * 1000;

const toParticipantType = (value: string): ParticipantType =>
  value === "visitor" ? "visitor" : "admin";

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

const visitorToParticipant = (v: any): ChatParticipant => ({
  id: v.id,
  email: v.email,
  username: v.username || v.email,
  role: "visitor",
  lastSeenAt: v.lastSeenAt ? new Date(v.lastSeenAt).toISOString() : null,
  isActive: true,
});

const normalizePair = (
  a: number,
  aType: ParticipantType,
  b: number,
  bType: ParticipantType
) => {
  const keyA = `${aType}:${a}`;
  const keyB = `${bType}:${b}`;
  return keyA < keyB
    ? { a, aType, b, bType }
    : { a: b, aType: bType, b: a, bType: aType };
};

const normalizeEmail = (email: string) => String(email || "").trim().toLowerCase();

const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

const generateOtp = () => String(Math.floor(100000 + Math.random() * 900000));

export const listChattableUsersService = async (): Promise<ChatParticipant[]> => {
  const admins = await db.query.registeredAdmins.findMany({
    where: eq(registeredAdmins.isActive, true),
  });
  return [superAdminParticipant(), ...admins.map(adminToParticipant)];
};

export const listChattableUsersForVisitorService = async () => {
  const admins = await db.query.registeredAdmins.findMany({
    where: eq(registeredAdmins.isActive, true),
  });
  const all = [superAdminParticipant(), ...admins.map(adminToParticipant)];
  return all.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    role: u.role,
    isActive: u.isActive,
    lastSeenAt: u.lastSeenAt,
  }));
};

export const requestVisitorOtpService = async (emailRaw: string) => {
  const email = normalizeEmail(emailRaw);
  if (!isValidEmail(email)) throw new Error("Enter a valid email address");

  const otp = generateOtp();
  const expires = new Date(Date.now() + OTP_TTL_MS);

  const existing = await db.query.visitors.findFirst({
    where: eq(visitors.email, email),
  });

  if (existing) {
    await db
      .update(visitors)
      .set({ otpCode: otp, otpExpiresAt: expires, otpVerifiedAt: null })
      .where(eq(visitors.id, existing.id));
  } else {
    const token = crypto.randomBytes(32).toString("hex");
    await db.insert(visitors).values({
      email,
      username: "",
      visitorToken: token,
      otpCode: otp,
      otpExpiresAt: expires,
      otpVerifiedAt: null,
      lastSeenAt: new Date(),
    });
  }

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
      <h2 style="color:#0f9d58;margin:0 0 12px;">Your Live Chat Verification Code</h2>
      <p style="color:#475569;line-height:1.6;">Enter this code in the live chat window to verify your email and continue.</p>
      <div style="font-size:30px;font-weight:800;letter-spacing:6px;text-align:center;padding:18px;background:#f8fafc;border-radius:10px;color:#111;">${otp}</div>
      <p style="color:#94a3b8;font-size:12px;margin-top:18px;">This code expires in 10 minutes. If you did not request it, ignore this email.</p>
    </div>
  `;

  await sendEmail(email, "Your Live Chat Verification Code", `Your verification code is ${otp}`, html);

  return { email, expiresAt: expires.toISOString() };
};

export const verifyVisitorOtpService = async (emailRaw: string, codeRaw: string) => {
  const email = normalizeEmail(emailRaw);
  const code = String(codeRaw || "").trim();

  if (!isValidEmail(email)) throw new Error("Enter a valid email address");
  if (!/^\d{6}$/.test(code)) throw new Error("Enter the 6-digit code");

  const visitor = await db.query.visitors.findFirst({
    where: eq(visitors.email, email),
  });
  if (!visitor) throw new Error("No login request found for this email");
  if (!visitor.otpCode || !visitor.otpExpiresAt) throw new Error("No active code. Request a new one.");
  if (new Date(visitor.otpExpiresAt).getTime() < Date.now()) throw new Error("Code expired. Request a new one.");
  if (visitor.otpCode !== code) throw new Error("Invalid code");

  const newToken = crypto.randomBytes(32).toString("hex");

  const [updated] = await db
    .update(visitors)
    .set({
      otpCode: null,
      otpExpiresAt: null,
      otpVerifiedAt: new Date(),
      visitorToken: newToken,
      lastSeenAt: new Date(),
    })
    .where(eq(visitors.id, visitor.id))
    .returning();

  return {
    visitorId: updated.id,
    email: updated.email,
    username: updated.username || "",
    visitorToken: updated.visitorToken,
    needsUsername: !updated.username || updated.username.trim().length < 2,
  };
};

export const setVisitorUsernameService = async (emailRaw: string, usernameRaw: string) => {
  const email = normalizeEmail(emailRaw);
  const username = String(usernameRaw || "").trim();
  if (username.length < 2) throw new Error("Username must be at least 2 characters");
  if (username.length > 255) throw new Error("Username is too long");

  const visitor = await db.query.visitors.findFirst({
    where: eq(visitors.email, email),
  });
  if (!visitor) throw new Error("Visitor not found");
  if (!visitor.otpVerifiedAt) throw new Error("Verify your email first");

  const [updated] = await db
    .update(visitors)
    .set({ username })
    .where(eq(visitors.id, visitor.id))
    .returning();

  return {
    visitorId: updated.id,
    email: updated.email,
    username: updated.username || updated.email,
    visitorToken: updated.visitorToken,
    needsUsername: false,
  };
};

export const getVisitorByTokenService = async (token: string) => {
  if (!token) throw new Error("Token required");
  const found = await db.query.visitors.findFirst({
    where: eq(visitors.visitorToken, token),
  });
  if (!found) throw new Error("Invalid visitor token");
  return found;
};

export const updateVisitorLastSeenService = async (visitorId: number) => {
  await db
    .update(visitors)
    .set({ lastSeenAt: new Date() })
    .where(eq(visitors.id, visitorId));
};

export const getOrCreateConversationService = async (
  userId: number,
  userType: ParticipantType,
  otherId: number,
  otherType: ParticipantType
) => {
  if (userId === otherId && userType === otherType) {
    throw new Error("You cannot start a conversation with yourself");
  }

  if (otherType === "admin" && otherId !== 0) {
    const other = await db.query.registeredAdmins.findFirst({
      where: eq(registeredAdmins.id, otherId),
    });
    if (!other || !other.isActive) throw new Error("Recipient is not available");
  }

  const { a, aType, b, bType } = normalizePair(userId, userType, otherId, otherType);

  const existing = await db.query.conversations.findFirst({
    where: and(
      eq(conversations.participantAId, a),
      eq(conversations.participantAType, aType),
      eq(conversations.participantBId, b),
      eq(conversations.participantBType, bType)
    ),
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
    .values({
      participantAId: a,
      participantAType: aType,
      participantBId: b,
      participantBType: bType,
    })
    .returning();

  return created;
};

const loadParticipantMap = async (types: Set<ParticipantType>) => {
  const map = new Map<string, any>();
  if (types.has("admin")) {
    const admins = await db.query.registeredAdmins.findMany();
    admins.forEach((a) => map.set(`admin:${a.id}`, a));
  }
  if (types.has("visitor")) {
    const visitorRows = await db.query.visitors.findMany();
    visitorRows.forEach((v) => map.set(`visitor:${v.id}`, v));
  }
  return map;
};

const participantFor = (
  id: number,
  type: ParticipantType,
  map: Map<string, any>
): ChatParticipant | null => {
  if (type === "admin" && id === 0) return superAdminParticipant();
  const found = map.get(`${type}:${id}`);
  if (!found) return null;
  return type === "visitor" ? visitorToParticipant(found) : adminToParticipant(found);
};

const buildConversationRow = (
  c: any,
  userId: number,
  userType: ParticipantType,
  participantMap: Map<string, any>,
  unreadCount: number
) => {
  const aType = toParticipantType(c.participantAType);
  const bType = toParticipantType(c.participantBType);

  const aParticipant = participantFor(c.participantAId, aType, participantMap);
  const bParticipant = participantFor(c.participantBId, bType, participantMap);
  const participants = [aParticipant, bParticipant].filter(
    (p): p is ChatParticipant => p !== null
  );

  let otherId = c.participantAId;
  let otherType: ParticipantType = aType;

  if (userId === c.participantAId && userType === aType) {
    otherId = c.participantBId;
    otherType = bType;
  } else if (userId === c.participantBId && userType === bType) {
    otherId = c.participantAId;
    otherType = aType;
  }

  const otherParticipant = participantFor(otherId, otherType, participantMap);

  return {
    id: c.id,
    participantAId: c.participantAId,
    participantAType: aType,
    participantBId: c.participantBId,
    participantBType: bType,
    lastMessageAt: c.lastMessageAt,
    lastMessagePreview: c.lastMessagePreview,
    unreadCount,
    otherParticipant,
    participants,
    isSuperAdminInvolved: c.participantAId === 0 || c.participantBId === 0,
    isVisitorInvolved: aType === "visitor" || bType === "visitor",
  };
};

const collectTypes = (rows: any[]) => {
  const types = new Set<ParticipantType>(["admin"]);
  rows.forEach((c) => {
    if (c.participantAType === "visitor" || c.participantBType === "visitor") {
      types.add("visitor");
    }
  });
  return types;
};

const unreadCountsFor = async (
  conversationIds: number[],
  userId: number
): Promise<Map<number, number>> => {
  const map = new Map<number, number>();
  if (conversationIds.length === 0) return map;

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

  unreadRows.forEach((r) => map.set(r.conversationId, Number(r.count)));
  return map;
};

export const listConversationsService = async (
  userId: number,
  role: "super_admin" | "admin"
) => {
  const where =
    role === "super_admin"
      ? isNull(conversations.deletedAt)
      : or(
          and(
            eq(conversations.participantAType, "admin"),
            eq(conversations.participantAId, userId),
            isNull(conversations.deletedAt)
          ),
          and(
            eq(conversations.participantBType, "admin"),
            eq(conversations.participantBId, userId),
            isNull(conversations.deletedAt)
          )
        );

  const rows = await db.query.conversations.findMany({
    where,
    orderBy: desc(conversations.lastMessageAt),
  });

  const participantMap = await loadParticipantMap(collectTypes(rows));
  const unreadMap = await unreadCountsFor(
    rows.map((r) => r.id),
    userId
  );

  return rows.map((c) =>
    buildConversationRow(c, userId, "admin", participantMap, unreadMap.get(c.id) || 0)
  );
};

export const listVisitorConversationsService = async (visitorId: number) => {
  const rows = await db.query.conversations.findMany({
    where: and(
      or(
        and(
          eq(conversations.participantAType, "visitor"),
          eq(conversations.participantAId, visitorId)
        ),
        and(
          eq(conversations.participantBType, "visitor"),
          eq(conversations.participantBId, visitorId)
        )
      ),
      isNull(conversations.deletedAt)
    ),
    orderBy: desc(conversations.lastMessageAt),
  });

  const participantMap = await loadParticipantMap(collectTypes(rows));
  const unreadMap = await unreadCountsFor(
    rows.map((r) => r.id),
    visitorId
  );

  return rows.map((c) =>
    buildConversationRow(c, visitorId, "visitor", participantMap, unreadMap.get(c.id) || 0)
  );
};

export const listAllAdminConversationsService = async () => {
  const rows = await db.query.conversations.findMany({
    where: isNull(conversations.deletedAt),
    orderBy: desc(conversations.lastMessageAt),
  });

  const participantMap = await loadParticipantMap(collectTypes(rows));

  return rows.map((c) => {
    const aType = toParticipantType(c.participantAType);
    const bType = toParticipantType(c.participantBType);
    const a = participantFor(c.participantAId, aType, participantMap);
    const b = participantFor(c.participantBId, bType, participantMap);
    return {
      id: c.id,
      participantAId: c.participantAId,
      participantAType: aType,
      participantBId: c.participantBId,
      participantBType: bType,
      lastMessageAt: c.lastMessageAt,
      lastMessagePreview: c.lastMessagePreview,
      createdAt: c.createdAt,
      participants: [a, b].filter((p): p is ChatParticipant => p !== null),
      isSuperAdminInvolved: c.participantAId === 0 || c.participantBId === 0,
      isVisitorInvolved: aType === "visitor" || bType === "visitor",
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
  role: ChatRole
) => {
  const conv = await getConversationByIdService(conversationId);
  if (conv.deletedAt) throw new Error("Conversation not found");

  if (role === "super_admin") return conv;

  const aType = toParticipantType(conv.participantAType);
  const bType = toParticipantType(conv.participantBType);

  const matchesA = conv.participantAId === userId && aType === role;
  const matchesB = conv.participantBId === userId && bType === role;

  if (!matchesA && !matchesB) {
    throw new Error("You do not have access to this conversation");
  }
  return conv;
};

export const listMessagesService = async (
  conversationId: number,
  userId: number,
  role: ChatRole,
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
  senderRole: ChatRole,
  body: string
) => {
  const trimmed = body.trim();
  if (!trimmed) throw new Error("Message body is required");
  if (trimmed.length > 5000) throw new Error("Message is too long (max 5000 chars)");

  const conv = await getConversationByIdService(conversationId);
  if (conv.deletedAt) throw new Error("Conversation not found");

  const aType = toParticipantType(conv.participantAType);
  const bType = toParticipantType(conv.participantBType);
  if (conv.participantAId === conv.participantBId && aType === bType) {
    throw new Error("Invalid conversation");
  }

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

export const notifyVisitorOfflineService = async (
  visitorId: number,
  adminName: string,
  messagePreview: string
) => {
  try {
    const visitor = await db.query.visitors.findFirst({
      where: eq(visitors.id, visitorId),
    });
    if (!visitor?.email) return;

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
        <h2 style="color:#0f9d58;margin:0 0 12px;">Your message was received</h2>
        <p style="color:#475569;line-height:1.6;">Hello,</p>
        <p style="color:#475569;line-height:1.6;">You sent a live chat message to <strong>${adminName}</strong>, but no one is online right now. Your message has been stored and the reply will be sent later.</p>
        <p style="color:#475569;line-height:1.6;">Message: <em>${messagePreview}</em></p>
        <p style="color:#94a3b8;font-size:12px;margin-top:18px;">When the reply is sent, you will receive another email telling you to log in to check.</p>
      </div>
    `;

    await sendEmail(
      visitor.email,
      "Live Chat: No one is online — your message will be answered later",
      `Your message to ${adminName} was stored. The reply will be sent later.`,
      html
    );
  } catch {
  }
};

export const notifyVisitorReplyService = async (
  visitorId: number,
  senderName: string,
  messagePreview: string
) => {
  try {
    const visitor = await db.query.visitors.findFirst({
      where: eq(visitors.id, visitorId),
    });
    if (!visitor?.email) return;

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:12px;">
        <h2 style="color:#0f9d58;margin:0 0 12px;">You have a new reply</h2>
        <p style="color:#475569;line-height:1.6;">Hello,</p>
        <p style="color:#475569;line-height:1.6;"><strong>${senderName}</strong> has replied to your live chat message. Log in to the live chat to read and continue the conversation.</p>
        <p style="color:#475569;line-height:1.6;">Reply preview: <em>${messagePreview}</em></p>
      </div>
    `;

    await sendEmail(
      visitor.email,
      "Live Chat: A reply has been sent — log in to check",
      `${senderName} replied to your live chat message. Log in to check.`,
      html
    );
  } catch {
  }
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
  role: ChatRole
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
  role: ChatRole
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

  await db.delete(chatMessages).where(eq(chatMessages.conversationId, conversationId));
  await db.delete(conversations).where(eq(conversations.id, conversationId));

  await db.insert(activityLogs).values({
    userType: "super_admin",
    userIdentifier: "env-super-admin",
    actionType: "DELETE_CHAT_CONVERSATION",
    actionDetails: `Permanently deleted conversation #${conversationId} (${conv.participantAType}:${conv.participantAId} ↔ ${conv.participantBType}:${conv.participantBId})`,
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