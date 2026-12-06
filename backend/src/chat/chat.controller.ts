import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  listChattableUsersService,
  getOrCreateConversationService,
  listConversationsService,
  listAllAdminConversationsService,
  listMessagesService,
  markConversationReadService,
  markMessagesReadUpToService,
  deleteConversationService,
  logConversationOpenService,
  editMessageService,
} from "./chat.service.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed < 0 ? null : parsed;
};

export const listChatUsersController = async (req: AuthRequest, res: Response) => {
  try {
    const users = await listChattableUsersService();
    const me = req.user!.id;
    res.json({ success: true, data: users.filter((u) => u.id !== me) });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load users" });
  }
};

export const startConversationController = async (req: AuthRequest, res: Response) => {
  try {
    const otherId = parseId(req.params.userId);
    if (otherId === null) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }
    const conv = await getOrCreateConversationService(req.user!.id, otherId);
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

export const listAllAdminConversationsController = async (_req: AuthRequest, res: Response) => {
  try {
    const convs = await listAllAdminConversationsService();
    res.json({ success: true, data: convs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load admin conversations" });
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