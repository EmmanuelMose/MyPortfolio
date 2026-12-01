import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getLogsForRoleService,
  getVisitorLogsService,
  getAdminLogsService,
  getLogByIdService,
  deleteLogService,
  deleteAllLogsService,
} from "./activity-logs.service.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

export const getLogsController = async (req: AuthRequest, res: Response) => {
  try {
    const logs = await getLogsForRoleService(req.user!.role);
    res.json({ success: true, data: logs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load logs" });
  }
};

export const getVisitorLogsController = async (_req: AuthRequest, res: Response) => {
  try {
    const logs = await getVisitorLogsService();
    res.json({ success: true, data: logs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load visitor logs" });
  }
};

export const getAdminLogsController = async (_req: AuthRequest, res: Response) => {
  try {
    const logs = await getAdminLogsService();
    res.json({ success: true, data: logs });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load admin logs" });
  }
};

export const getLogByIdController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid log ID" });
    }

    const log = await getLogByIdService(id);
    res.json({ success: true, data: log });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Log not found" });
  }
};

export const deleteLogController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid log ID" });
    }

    await deleteLogService(id);
    res.json({ success: true, message: "Activity log deleted" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete log" });
  }
};

export const deleteAllLogsController = async (_req: AuthRequest, res: Response) => {
  try {
    await deleteAllLogsService();
    res.json({ success: true, message: "All activity logs cleared" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to clear logs" });
  }
};