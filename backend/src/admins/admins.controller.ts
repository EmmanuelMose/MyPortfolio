import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  listAdminsService,
  getAdminByIdService,
  inviteAdminService,
  updateAdminService,
  toggleAdminPermissionService,
  toggleAdminActiveService,
  deleteAdminService,
  deleteInviteService,
  resendVerificationService,
} from "./admins.service.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const listAdminsController = async (_req: AuthRequest, res: Response) => {
  try {
    const result = await listAdminsService();
    res.json({ success: true, data: result });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load admins" });
  }
};

export const getAdminByIdController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid admin ID" });
    const admin = await getAdminByIdService(id);
    res.json({ success: true, data: admin });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Admin not found" });
  }
};

export const inviteAdminController = async (req: AuthRequest, res: Response) => {
  try {
    const email = (req.body?.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, message: "Email is required" });
    if (!emailRegex.test(email)) return res.status(400).json({ success: false, message: "Enter a valid email address" });

    const invite = await inviteAdminService(email, req.user!.id, req.ip || "unknown");
    res.status(201).json({ success: true, data: invite, message: `Invitation sent to ${email}` });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to send invitation" });
  }
};

export const updateAdminController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid admin ID" });

    const { firstName, middleName, lastName, phoneNumber } = req.body;

    if (firstName !== undefined && firstName.trim().length < 2) {
      return res.status(400).json({ success: false, message: "First name is too short" });
    }
    if (lastName !== undefined && lastName.trim().length < 2) {
      return res.status(400).json({ success: false, message: "Last name is too short" });
    }
    if (phoneNumber !== undefined && !/^[+\d][\d\s\-().]{6,}$/.test(phoneNumber)) {
      return res.status(400).json({ success: false, message: "Enter a valid phone number" });
    }

    const updated = await updateAdminService(
      id,
      { firstName, middleName, lastName, phoneNumber },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({ success: true, data: updated, message: "Admin updated successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update admin" });
  }
};

export const toggleAdminPermissionController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid admin ID" });

    const { canApproveDownloads } = req.body;
    if (typeof canApproveDownloads !== "boolean") {
      return res.status(400).json({ success: false, message: "canApproveDownloads must be true or false" });
    }

    const updated = await toggleAdminPermissionService(
      id,
      canApproveDownloads,
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({
      success: true,
      data: updated,
      message: canApproveDownloads ? "Permission granted. Email sent." : "Permission revoked. Email sent.",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update permission" });
  }
};

export const toggleAdminActiveController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid admin ID" });

    const { isActive } = req.body;
    if (typeof isActive !== "boolean") {
      return res.status(400).json({ success: false, message: "isActive must be true or false" });
    }

    const updated = await toggleAdminActiveService(id, isActive, req.user!.id, req.ip || "unknown");

    res.json({
      success: true,
      data: updated,
      message: isActive ? "Admin activated. Email sent." : "Admin deactivated. Email sent.",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update admin status" });
  }
};

export const deleteAdminController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid admin ID" });

    const result = await deleteAdminService(id, req.user!.id, req.ip || "unknown");
    res.json({ success: true, data: result, message: "Admin deleted successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete admin" });
  }
};

export const deleteInviteController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) return res.status(400).json({ success: false, message: "Invalid invite ID" });

    const result = await deleteInviteService(id, req.user!.id, req.ip || "unknown");
    res.json({ success: true, data: result, message: "Invite deleted successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete invite" });
  }
};

export const resendVerificationController = async (req: AuthRequest, res: Response) => {
  try {
    const email = (req.body?.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, message: "Email is required" });

    await resendVerificationService(email, req.ip || "unknown");
    res.json({ success: true, message: "New verification code sent to email." });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to resend code" });
  }
};