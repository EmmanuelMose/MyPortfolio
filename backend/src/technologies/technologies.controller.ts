import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllTechnologiesService,
  getTechnologyByIdService,
  createTechnologyService,
  updateTechnologyService,
  deleteTechnologyService,
} from "./technologies.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

export const getAllTechnologiesController = async (_req: Request, res: Response) => {
  try {
    const list = await getAllTechnologiesService();
    res.json({ success: true, data: list });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load technologies" });
  }
};

export const getTechnologyByIdController = async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid technology ID" });
    }
    const tech = await getTechnologyByIdService(id);
    res.json({ success: true, data: tech });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Technology not found" });
  }
};

export const createTechnologyController = async (req: AuthRequest, res: Response) => {
  try {
    const { name, imageUrl, displayOrder } = req.body;

    if (!name) {
      return res.status(400).json({ success: false, message: "Name is required" });
    }

    const trimmedName = String(name).trim();

    if (trimmedName.length < 2) {
      return res.status(400).json({ success: false, message: "Name is too short" });
    }
    if (trimmedName.length > 255) {
      return res.status(400).json({ success: false, message: "Name is too long (max 255 chars)" });
    }

    if (displayOrder !== undefined) {
      const parsed = parseInt(String(displayOrder), 10);
      if (isNaN(parsed) || parsed < 0) {
        return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let imageCloudinaryUrl: string | null = null;
    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/technologies", {
        resourceType: "image",
        originalFilename: req.file.originalname,
      });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const newTech = await createTechnologyService(
      {
        name: trimmedName,
        imageCloudinaryUrl,
        imageUrl: imageUrl || null,
        displayOrder: displayOrder !== undefined ? parseInt(String(displayOrder), 10) : 0,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newTech,
      message: "Technology created successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create technology" });
  }
};

export const updateTechnologyController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid technology ID" });
    }

    const { name, imageUrl, displayOrder } = req.body;

    if (name !== undefined) {
      if (typeof name !== "string" || name.trim().length < 2) {
        return res.status(400).json({ success: false, message: "Name is too short" });
      }
      if (name.trim().length > 255) {
        return res.status(400).json({ success: false, message: "Name is too long (max 255 chars)" });
      }
    }

    if (displayOrder !== undefined) {
      const parsed = parseInt(String(displayOrder), 10);
      if (isNaN(parsed) || parsed < 0) {
        return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let imageCloudinaryUrl: string | undefined = undefined;
    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/technologies", {
        resourceType: "image",
        originalFilename: req.file.originalname,
      });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const updated = await updateTechnologyService(
      id,
      {
        name: name !== undefined ? String(name).trim() : undefined,
        imageCloudinaryUrl,
        imageUrl,
        displayOrder: displayOrder !== undefined ? parseInt(String(displayOrder), 10) : undefined,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({
      success: true,
      data: updated,
      message: "Technology updated successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update technology" });
  }
};

export const deleteTechnologyController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid technology ID" });
    }

    const result = await deleteTechnologyService(id, req.user!.id, req.ip || "unknown");
    res.json({
      success: true,
      data: result,
      message: "Technology deleted successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete technology" });
  }
};