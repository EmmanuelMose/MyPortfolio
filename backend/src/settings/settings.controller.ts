import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllSettingsService,
  getPublicSettingsService,
  getSettingByKeyService,
  upsertSettingService,
  bulkUpdateSettingsService,
  deleteSettingService,
} from "./settings.service.js";

const getKey = (key: string | string[] | undefined): string | null => {
  const raw = Array.isArray(key) ? key[0] : key;
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if (trimmed.length > 255) return null;
  return trimmed;
};

const validateValue = (value: unknown): { ok: boolean; value?: string; error?: string } => {
  if (value === undefined || value === null) {
    return { ok: false, error: "value is required" };
  }
  const str = String(value);
  if (str.length > 5000) {
    return { ok: false, error: "value is too long (max 5000 chars)" };
  }
  return { ok: true, value: str };
};

export const getAllSettingsController = async (_req: AuthRequest, res: Response) => {
  try {
    const settings = await getAllSettingsService();
    res.json({ success: true, data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load settings" });
  }
};

export const getPublicSettingsController = async (_req: Request, res: Response) => {
  try {
    const settings = await getPublicSettingsService();
    res.json({ success: true, data: settings });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load settings" });
  }
};

export const getSettingByKeyController = async (req: AuthRequest, res: Response) => {
  try {
    const key = getKey(req.params.key);
    if (!key) {
      return res.status(400).json({ success: false, message: "Invalid setting key" });
    }

    const found = await getSettingByKeyService(key);
    res.json({ success: true, data: found });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Setting not found" });
  }
};

export const upsertSettingController = async (req: AuthRequest, res: Response) => {
  try {
    const key = getKey(req.params.key);
    if (!key) {
      return res.status(400).json({ success: false, message: "Invalid setting key" });
    }

    if (!req.body || req.body.value === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Request body must contain { "value": "..." }',
      });
    }

    const validation = validateValue(req.body.value);
    if (!validation.ok) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    const result = await upsertSettingService(
      key,
      validation.value!,
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({ success: true, data: result, message: `Setting '${key}' saved` });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to save setting" });
  }
};

export const bulkUpdateSettingsController = async (req: AuthRequest, res: Response) => {
  try {
    const { settings } = req.body;

    if (!Array.isArray(settings) || settings.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Body must contain { "settings": [ { "key": "...", "value": "..." } ] }',
      });
    }

    if (settings.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Cannot update more than 100 settings at once",
      });
    }

    const normalized: { key: string; value: string }[] = [];

    for (let i = 0; i < settings.length; i++) {
      const item = settings[i];
      if (!item || typeof item !== "object") {
        return res.status(400).json({
          success: false,
          message: `Settings[${i}] must be an object with key and value`,
        });
      }

      const key = getKey(item.key);
      if (!key) {
        return res.status(400).json({
          success: false,
          message: `Settings[${i}].key is missing or invalid`,
        });
      }

      const validation = validateValue(item.value);
      if (!validation.ok) {
        return res.status(400).json({
          success: false,
          message: `Settings[${i}].${validation.error}`,
        });
      }

      normalized.push({ key, value: validation.value! });
    }

    const results = await bulkUpdateSettingsService(
      normalized,
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({ success: true, data: results, message: "Settings updated successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update settings" });
  }
};

export const deleteSettingController = async (req: AuthRequest, res: Response) => {
  try {
    const key = getKey(req.params.key);
    if (!key) {
      return res.status(400).json({ success: false, message: "Invalid setting key" });
    }

    await deleteSettingService(key, req.user!.id, req.ip || "unknown");
    res.json({ success: true, message: `Setting '${key}' deleted` });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete setting" });
  }
};