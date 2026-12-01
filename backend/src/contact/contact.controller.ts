import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  createContactService,
  getAllContactsService,
  getContactByIdService,
  updateContactStatusService,
  deleteContactService,
  getContactThreadService,
  replyToContactService,
  deleteContactMessageService,
} from "./contact.service.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const createContactController = async (req: Request, res: Response) => {
  try {
    const { name, email, phoneNumber, message, contactMethod } = req.body;

    if (!name || !email || !phoneNumber || !message || !contactMethod) {
      return res.status(400).json({
        success: false,
        message: "name, email, phoneNumber, message, and contactMethod are required",
      });
    }

    if (!emailRegex.test(String(email).trim())) {
      return res.status(400).json({ success: false, message: "Enter a valid email address" });
    }

    if (contactMethod !== "email" && contactMethod !== "whatsapp") {
      return res.status(400).json({
        success: false,
        message: "contactMethod must be 'email' or 'whatsapp'",
      });
    }

    const newContact = await createContactService(
      {
        name: String(name).trim(),
        email: String(email).trim().toLowerCase(),
        phoneNumber: String(phoneNumber).trim(),
        message: String(message).trim(),
        contactMethod,
      },
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newContact,
      message: "Message received. We will get back to you shortly.",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to submit contact" });
  }
};

export const getAllContactsController = async (_req: AuthRequest, res: Response) => {
  try {
    const messages = await getAllContactsService();
    res.json({ success: true, data: messages });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load contacts" });
  }
};

export const getContactByIdController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid contact ID" });

    const msg = await getContactByIdService(id);
    res.json({ success: true, data: msg });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Contact not found" });
  }
};

export const updateContactStatusController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid contact ID" });

    const { status } = req.body;
    if (status !== "pending" && status !== "solved") {
      return res.status(400).json({
        success: false,
        message: "status must be 'pending' or 'solved'",
      });
    }

    const updated = await updateContactStatusService(
      id,
      status,
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({ success: true, data: updated, message: `Message marked as ${status}` });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update status" });
  }
};

export const deleteContactController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid contact ID" });

    await deleteContactService(id, req.user!.id, req.ip || "unknown");
    res.json({ success: true, message: "Contact message deleted successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete contact" });
  }
};

export const getContactThreadController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid contact ID" });

    const thread = await getContactThreadService(id);
    res.json({ success: true, data: thread });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Thread not found" });
  }
};

export const replyToContactController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid contact ID" });

    const { subject, body } = req.body;

    if (!body || String(body).trim().length < 1) {
      return res.status(400).json({ success: false, message: "Message body is required" });
    }

    if (String(body).length > 10000) {
      return res
        .status(400)
        .json({ success: false, message: "Message is too long (max 10000 chars)" });
    }

    if (subject !== undefined && String(subject).length > 255) {
      return res
        .status(400)
        .json({ success: false, message: "Subject is too long (max 255 chars)" });
    }

    const result = await replyToContactService(
      id,
      {
        subject: subject !== undefined ? String(subject).trim() : undefined,
        body: String(body).trim(),
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: result,
      message: "Reply sent successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to send reply" });
  }
};

export const deleteContactMessageController = async (req: AuthRequest, res: Response) => {
  try {
    const messageId = parseId(req.params.messageId);
    if (messageId === null) {
      return res.status(400).json({ success: false, message: "Invalid message ID" });
    }

    await deleteContactMessageService(messageId, req.user!.id, req.ip || "unknown");
    res.json({ success: true, message: "Message deleted successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete message" });
  }
};