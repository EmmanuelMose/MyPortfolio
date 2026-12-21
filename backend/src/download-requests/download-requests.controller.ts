import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  createDownloadRequestService,
  getAllDownloadRequestsService,
  getDownloadRequestByIdService,
  approveDownloadRequestService,
  rejectDownloadRequestService,
  downloadByTokenService,
  deleteDownloadRequestService,
  superAdminDirectDownloadService,
} from "./download-requests.service.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

export const createDownloadRequestController = async (req: Request, res: Response) => {
  try {
    const { requestType, targetId, requesterEmail, requesterName, reason } = req.body;

    if (!requestType || !requesterEmail) {
      return res.status(400).json({
        success: false,
        message: "requestType and requesterEmail are required",
      });
    }

    if (!requesterName || String(requesterName).trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter your full name",
      });
    }

    if (!reason || String(reason).trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: "Please provide a reason (at least 10 characters)",
      });
    }

    const newRequest = await createDownloadRequestService(
      {
        requestType,
        targetId: targetId ? parseInt(String(targetId), 10) : null,
        requesterEmail,
        requesterName,
        reason,
      },
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newRequest,
      message:
        "Request submitted. Please stay connected to your email — you will be notified once approved.",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to submit request" });
  }
};

export const getAllDownloadRequestsController = async (_req: AuthRequest, res: Response) => {
  try {
    const list = await getAllDownloadRequestsService();
    res.json({ success: true, data: list });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to load requests" });
  }
};

export const getDownloadRequestByIdController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid request ID" });
    }

    const found = await getDownloadRequestByIdService(id);
    res.json({ success: true, data: found });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Request not found" });
  }
};

export const approveDownloadRequestController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid request ID" });
    }

    const updated = await approveDownloadRequestService(id, req.user!.id, req.ip || "unknown");
    res.json({
      success: true,
      data: updated,
      message: "Request approved and email sent to requester.",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to approve request" });
  }
};

export const rejectDownloadRequestController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid request ID" });
    }

    const updated = await rejectDownloadRequestService(id, req.user!.id, req.ip || "unknown");
    res.json({ success: true, data: updated, message: "Request rejected." });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to reject request" });
  }
};

export const downloadByTokenController = async (req: Request, res: Response) => {
  try {
    const token = Array.isArray(req.params.token) ? req.params.token[0] : req.params.token;
    if (!token) {
      return res.status(400).json({ success: false, message: "Token is required" });
    }

    const result = await downloadByTokenService(token, req.ip || "unknown");
    return res.redirect(result.fileUrl);
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Invalid or expired download token",
    });
  }
};

export const deleteDownloadRequestController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid request ID" });
    }

    await deleteDownloadRequestService(id, req.user!.id, req.ip || "unknown");
    res.json({ success: true, message: "Download request deleted." });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to delete request" });
  }
};

export const superAdminDirectDownloadController = async (req: AuthRequest, res: Response) => {
  try {
    const { requestType, targetId } = req.query;

    if (!requestType || typeof requestType !== "string") {
      return res.status(400).json({ success: false, message: "requestType is required" });
    }

    const parsedTargetId =
      targetId !== undefined && targetId !== null && String(targetId).trim() !== ""
        ? parseInt(String(targetId), 10)
        : null;

    if (
      targetId !== undefined &&
      (parsedTargetId === null || isNaN(parsedTargetId) || parsedTargetId <= 0)
    ) {
      return res.status(400).json({ success: false, message: "Invalid targetId" });
    }

    const result = await superAdminDirectDownloadService(
      requestType,
      parsedTargetId,
      req.user!.id,
      req.ip || "unknown"
    );

    return res.redirect(result.fileUrl);
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to download" });
  }
};