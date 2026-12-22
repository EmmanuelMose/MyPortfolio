import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  listChattableUsersService,
  listChattableUsersForVisitorService,
  requestVisitorOtpService,
  verifyVisitorOtpService,
  setVisitorUsernameService,
  getVisitorByTokenService,
  getOrCreateConversationService,
  listConversationsService,
  listVisitorConversationsService,
  listAllAdminConversationsService,
  listMessagesService,
  markConversationReadService,
  markMessagesReadUpToService,
  deleteConversationService,
  logConversationOpenService,
  editMessageService,
} from "./chat.service.js";

interface VisitorRequest extends Request {
  visitor?: { id: number; email: string; username: string; visitorToken: string };
}

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed < 0 ? null : parsed;
};

const getVisitorToken = (req: Request): string => {
  const header = req.headers["x-visitor-token"];
  if (Array.isArray(header)) return String(header[0] || "");
  return String(header || "");
};

const requireVisitor = async (req: VisitorRequest) => {
  const token = getVisitorToken(req);
  const visitor = await getVisitorByTokenService(token);
  req.visitor = {
    id: visitor.id,
    email: visitor.email,
    username: visitor.username || visitor.email,
    visitorToken: visitor.visitorToken,
  };
  return req.visitor;
};

export const listChatUsersController = async (req: AuthRequest, res: Response) => {
  try {
    const users = await listChattableUsersService(req.user!.id, req.user!.role);
    res.json({ success: true, data: users });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load users" });
  }
};

export const listChatUsersForVisitorController = async (_req: Request, res: Response) => {
  try {
    const users = await listChattableUsersForVisitorService();
    res.json({ success: true, data: users });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load admins" });
  }
};

export const requestVisitorOtpController = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    const result = await requestVisitorOtpService(email);
    res.json({
      success: true,
      data: result,
      message: "Verification code sent to your email.",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to send code" });
  }
};

export const verifyVisitorOtpController = async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;
    const session = await verifyVisitorOtpService(email, code);
    res.json({
      success: true,
      data: session,
      message: "Email verified.",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to verify code" });
  }
};

export const setVisitorUsernameController = async (req: Request, res: Response) => {
  try {
    const { email, username } = req.body;
    const session = await setVisitorUsernameService(email, username);
    res.json({
      success: true,
      data: session,
      message: "Username saved.",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to save username" });
  }
};

export const getVisitorMeController = async (req: Request, res: Response) => {
  try {
    const token = getVisitorToken(req);
    const visitor = await getVisitorByTokenService(token);
    res.json({
      success: true,
      data: {
        visitorId: visitor.id,
        email: visitor.email,
        username: visitor.username || visitor.email,
        visitorToken: visitor.visitorToken,
        needsUsername: !visitor.username || visitor.username.trim().length < 2,
      },
    });
  } catch (error: any) {
    res.status(401).json({ success: false, message: error.message || "Invalid visitor token" });
  }
};

export const startConversationController = async (req: AuthRequest, res: Response) => {
  try {
    const otherId = parseId(req.params.userId);
    if (otherId === null) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }
    if (req.user!.id === otherId && req.user!.role !== "super_admin") {
      return res.status(400).json({ success: false, message: "You cannot start a conversation with yourself" });
    }
    if (req.user!.role === "super_admin" && otherId === 0) {
      return res.status(400).json({ success: false, message: "You cannot start a conversation with yourself" });
    }
    const conv = await getOrCreateConversationService(req.user!.id, "admin", otherId, "admin");
    res.json({ success: true, data: conv });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to start conversation" });
  }
};

export const startVisitorConversationController = async (
  req: VisitorRequest,
  res: Response
) => {
  try {
    const visitor = await requireVisitor(req);
    const adminId = parseId(req.params.adminId);
    if (adminId === null) {
      return res.status(400).json({ success: false, message: "Invalid admin ID" });
    }
    const conv = await getOrCreateConversationService(visitor.id, "visitor", adminId, "admin");
    res.json({ success: true, data: conv });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to start conversation" });
  }
};

export const listConversationsController = async (req: AuthRequest, res: Response) => {
  try {
    const convs = await listConversationsService(req.user!.id, req.user!.role);
    res.json({ success: true, data: convs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load conversations" });
  }
};

export const listVisitorConversationsController = async (
  req: VisitorRequest,
  res: Response
) => {
  try {
    const visitor = await requireVisitor(req);
    const convs = await listVisitorConversationsService(visitor.id);
    res.json({ success: true, data: convs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load conversations" });
  }
};

export const listAllAdminConversationsController = async (req: AuthRequest, res: Response) => {
  try {
    const convs = await listAllAdminConversationsService(req.user!.id, req.user!.role);
    res.json({ success: true, data: convs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load conversations" });
  }
};

export const listMessagesController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid conversation ID" });

    await logConversationOpenService(id, req.user!.id, req.ip || "unknown");

    const beforeRaw = req.query.before ? parseInt(String(req.query.before), 10) : null;
    const messages = await listMessagesService(
      id,
      req.user!.id,
      req.user!.role,
      beforeRaw && !isNaN(beforeRaw) ? beforeRaw : null
    );
    res.json({ success: true, data: messages });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load messages" });
  }
};

export const listVisitorMessagesController = async (
  req: VisitorRequest,
  res: Response
) => {
  try {
    const visitor = await requireVisitor(req);
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid conversation ID" });

    const beforeRaw = req.query.before ? parseInt(String(req.query.before), 10) : null;
    const messages = await listMessagesService(
      id,
      visitor.id,
      "visitor",
      beforeRaw && !isNaN(beforeRaw) ? beforeRaw : null
    );
    res.json({ success: true, data: messages });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load messages" });
  }
};

export const markReadController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid conversation ID" });

    const upTo = req.body?.upToMessageId;
    if (upTo !== undefined) {
      const upToNum = parseInt(String(upTo), 10);
      if (isNaN(upToNum) || upToNum <= 0) {
        return res.status(400).json({ success: false, message: "upToMessageId must be a positive integer" });
      }
      const ids = await markMessagesReadUpToService(id, upToNum, req.user!.id, req.user!.role);
      return res.json({ success: true, data: { updatedIds: ids } });
    }

    const result = await markConversationReadService(id, req.user!.id, req.user!.role);
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to mark read" });
  }
};

export const markVisitorReadController = async (
  req: VisitorRequest,
  res: Response
) => {
  try {
    const visitor = await requireVisitor(req);
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid conversation ID" });

    const upTo = req.body?.upToMessageId;
    if (upTo !== undefined) {
      const upToNum = parseInt(String(upTo), 10);
      if (isNaN(upToNum) || upToNum <= 0) {
        return res.status(400).json({ success: false, message: "upToMessageId must be a positive integer" });
      }
      const ids = await markMessagesReadUpToService(id, upToNum, visitor.id, "visitor");
      return res.json({ success: true, data: { updatedIds: ids } });
    }

    const result = await markConversationReadService(id, visitor.id, "visitor");
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to mark read" });
  }
};

export const editMessageController = async (req: AuthRequest, res: Response) => {
  try {
    const messageId = parseId(req.params.messageId);
    if (messageId === null) {
      return res.status(400).json({ success: false, message: "Invalid message ID" });
    }

    const body = String(req.body?.body || "");
    if (!body.trim()) {
      return res.status(400).json({ success: false, message: "Message body is required" });
    }
    if (body.length > 5000) {
      return res.status(400).json({ success: false, message: "Message is too long" });
    }

    const updated = await editMessageService(messageId, req.user!.id, body);
    res.json({ success: true, data: updated, message: "Message edited" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to edit message" });
  }
};

export const deleteConversationController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid conversation ID" });

    const result = await deleteConversationService(id, req.user!.id, req.ip || "unknown");
    res.json({ success: true, data: result, message: "Conversation deleted" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete conversation" });
  }
};