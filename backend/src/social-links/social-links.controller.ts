import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllSocialLinksService,
  createSocialLinkService,
  updateSocialLinkService,
  deleteSocialLinkService,
} from "./social-links.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

const urlRegex = /^https?:\/\/.+\..+/i;
const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const isValidUrl = (value: string) =>
  urlRegex.test(value) || emailRegex.test(value) || value.startsWith("mailto:") || value.startsWith("tel:");

export const getAllSocialLinksController = async (_req: Request, res: Response) => {
  try {
    const links = await getAllSocialLinksService();
    res.json({ success: true, data: links });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load links" });
  }
};

export const createSocialLinkController = async (req: AuthRequest, res: Response) => {
  try {
    const platformName = (req.body?.platformName || "").trim();
    const url = (req.body?.url || "").trim();
    const platformIconUrl = (req.body?.platformIconUrl || "").trim();
    const displayOrder = req.body?.displayOrder;
    const isActive = req.body?.isActive;

    if (!platformName) {
      return res.status(400).json({ success: false, message: "Platform name is required" });
    }

    if (platformName.length > 100) {
      return res.status(400).json({ success: false, message: "Platform name is too long (max 100 chars)" });
    }

    if (!url) {
      return res.status(400).json({ success: false, message: "URL is required" });
    }

    if (!isValidUrl(url)) {
      return res.status(400).json({ success: false, message: "Enter a valid URL (must start with http:// or https://)" });
    }

    if (platformIconUrl && !isValidUrl(platformIconUrl)) {
      return res.status(400).json({ success: false, message: "Icon URL is invalid" });
    }

    if (displayOrder !== undefined) {
      const parsedOrder = parseInt(String(displayOrder), 10);
      if (isNaN(parsedOrder) || parsedOrder < 0) {
        return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let platformIconCloudinaryUrl = null;

    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/social-icons", {
        resourceType: "image",
      });
      platformIconCloudinaryUrl = uploadResult.secureUrl;
    }

    const newLink = await createSocialLinkService(
      {
        platformName,
        url,
        platformIconCloudinaryUrl,
        platformIconUrl: platformIconUrl || null,
        displayOrder: displayOrder ? parseInt(String(displayOrder), 10) : 0,
        isActive: isActive === "true" || isActive === true,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newLink,
      message: "Social link created successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create social link" });
  }
};

export const updateSocialLinkController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid social link ID" });
    }

    const platformName = req.body?.platformName !== undefined ? String(req.body.platformName).trim() : undefined;
    const url = req.body?.url !== undefined ? String(req.body.url).trim() : undefined;
    const platformIconUrl = req.body?.platformIconUrl !== undefined ? String(req.body.platformIconUrl).trim() : undefined;
    const displayOrder = req.body?.displayOrder;
    const isActive = req.body?.isActive;

    if (platformName !== undefined) {
      if (!platformName) {
        return res.status(400).json({ success: false, message: "Platform name cannot be empty" });
      }
      if (platformName.length > 100) {
        return res.status(400).json({ success: false, message: "Platform name is too long (max 100 chars)" });
      }
    }

    if (url !== undefined) {
      if (!url) {
        return res.status(400).json({ success: false, message: "URL cannot be empty" });
      }
      if (!isValidUrl(url)) {
        return res.status(400).json({ success: false, message: "Enter a valid URL" });
      }
    }

    if (platformIconUrl !== undefined && platformIconUrl && !isValidUrl(platformIconUrl)) {
      return res.status(400).json({ success: false, message: "Icon URL is invalid" });
    }

    if (displayOrder !== undefined) {
      const parsedOrder = parseInt(String(displayOrder), 10);
      if (isNaN(parsedOrder) || parsedOrder < 0) {
        return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let platformIconCloudinaryUrl = undefined;

    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/social-icons", {
        resourceType: "image",
      });
      platformIconCloudinaryUrl = uploadResult.secureUrl;
    }

    const updatedLink = await updateSocialLinkService(
      id,
      {
        platformName,
        url,
        platformIconCloudinaryUrl,
        platformIconUrl,
        displayOrder: displayOrder ? parseInt(String(displayOrder), 10) : undefined,
        isActive:
          isActive !== undefined ? isActive === "true" || isActive === true : undefined,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({
      success: true,
      data: updatedLink,
      message: "Social link updated successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update social link" });
  }
};

export const deleteSocialLinkController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid social link ID" });
    }

    await deleteSocialLinkService(id, req.user!.id, req.ip || "unknown");

    res.json({ success: true, message: "Social link deleted successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete social link" });
  }
};