import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllPictorialsService,
  getPictorialsByCategoryService,
  getPictorialByIdService,
  createPictorialService,
  updatePictorialService,
  deletePictorialService,
} from "./pictorials.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const VALID_CATEGORIES = ["TECH_FIELD", "OTHER_ASPECTS_OF_LIFE"];

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

export const getAllPictorialsController = async (_req: Request, res: Response) => {
  try {
    const list = await getAllPictorialsService();
    res.json({ success: true, data: list });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load pictorials" });
  }
};

export const getPictorialsByCategoryController = async (req: Request, res: Response) => {
  try {
    const category = Array.isArray(req.params.category)
      ? req.params.category[0]
      : req.params.category;

    if (!category || !VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Must be one of: ${VALID_CATEGORIES.join(", ")}`,
      });
    }

    const list = await getPictorialsByCategoryService(category);
    res.json({ success: true, data: list });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to load pictorials by category" });
  }
};

export const getPictorialByIdController = async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid pictorial ID" });
    }
    const pic = await getPictorialByIdService(id);
    res.json({ success: true, data: pic });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Pictorial not found" });
  }
};

export const createPictorialController = async (req: AuthRequest, res: Response) => {
  try {
    const { category, title, description, imageUrl, displayOrder } = req.body;

    if (!category) {
      return res.status(400).json({ success: false, message: "Category is required" });
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Must be one of: ${VALID_CATEGORIES.join(", ")}`,
      });
    }

    if (title !== undefined && title !== null && title !== "") {
      if (String(title).trim().length > 255) {
        return res.status(400).json({ success: false, message: "Title is too long (max 255 chars)" });
      }
    }

    if (displayOrder !== undefined) {
      const parsed = parseInt(String(displayOrder), 10);
      if (isNaN(parsed) || parsed < 0) {
        return res
          .status(400)
          .json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let imageCloudinaryUrl: string | null = null;
    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/pictorials", {
        resourceType: "image",
        originalFilename: req.file.originalname,
      });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const newPic = await createPictorialService(
      {
        category,
        title: title ? String(title).trim() : null,
        description: description ? String(description).trim() : null,
        imageCloudinaryUrl,
        imageUrl: imageUrl || null,
        displayOrder: displayOrder !== undefined ? parseInt(String(displayOrder), 10) : 0,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newPic,
      message: "Pictorial created successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create pictorial" });
  }
};

export const updatePictorialController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid pictorial ID" });
    }

    const { category, title, description, imageUrl, displayOrder } = req.body;

    if (category !== undefined && !VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Must be one of: ${VALID_CATEGORIES.join(", ")}`,
      });
    }

    if (title !== undefined && title !== null && title !== "") {
      if (String(title).trim().length > 255) {
        return res.status(400).json({ success: false, message: "Title is too long (max 255 chars)" });
      }
    }

    if (displayOrder !== undefined) {
      const parsed = parseInt(String(displayOrder), 10);
      if (isNaN(parsed) || parsed < 0) {
        return res
          .status(400)
          .json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let imageCloudinaryUrl: string | undefined = undefined;
    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/pictorials", {
        resourceType: "image",
        originalFilename: req.file.originalname,
      });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const updated = await updatePictorialService(
      id,
      {
        category: category !== undefined ? category : undefined,
        title:
          title !== undefined
            ? title
              ? String(title).trim()
              : null
            : undefined,
        description:
          description !== undefined
            ? description
              ? String(description).trim()
              : null
            : undefined,
        imageCloudinaryUrl,
        imageUrl,
        displayOrder:
          displayOrder !== undefined ? parseInt(String(displayOrder), 10) : undefined,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({
      success: true,
      data: updated,
      message: "Pictorial updated successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update pictorial" });
  }
};

export const deletePictorialController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid pictorial ID" });
    }

    const result = await deletePictorialService(id, req.user!.id, req.ip || "unknown");
    res.json({
      success: true,
      data: result,
      message: "Pictorial deleted successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete pictorial" });
  }
};