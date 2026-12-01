import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllCommunityMomentsService,
  getCommunityMomentByIdService,
  createCommunityMomentService,
  updateCommunityMomentService,
  deleteCommunityMomentService,
} from "./community-moments.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

export const getAllCommunityMomentsController = async (_req: Request, res: Response) => {
  try {
    const list = await getAllCommunityMomentsService();
    res.json({ success: true, data: list });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to load community moments" });
  }
};

export const getCommunityMomentByIdController = async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid community moment ID" });
    }
    const moment = await getCommunityMomentByIdService(id);
    res.json({ success: true, data: moment });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Community moment not found" });
  }
};

export const createCommunityMomentController = async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, dateOfEvent, imageUrl, displayOrder } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: "Title is required" });
    }

    const trimmedTitle = String(title).trim();

    if (trimmedTitle.length < 2) {
      return res.status(400).json({ success: false, message: "Title is too short" });
    }
    if (trimmedTitle.length > 255) {
      return res.status(400).json({ success: false, message: "Title is too long (max 255 chars)" });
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
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/community-moments", {
        resourceType: "image",
        originalFilename: req.file.originalname,
      });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const newMoment = await createCommunityMomentService(
      {
        title: trimmedTitle,
        description: description ? String(description).trim() : null,
        dateOfEvent: dateOfEvent ? String(dateOfEvent).trim() : null,
        imageCloudinaryUrl,
        imageUrl: imageUrl || null,
        displayOrder: displayOrder !== undefined ? parseInt(String(displayOrder), 10) : 0,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newMoment,
      message: "Community moment created successfully",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to create community moment" });
  }
};

export const updateCommunityMomentController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid community moment ID" });
    }

    const { title, description, dateOfEvent, imageUrl, displayOrder } = req.body;

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim().length < 2) {
        return res.status(400).json({ success: false, message: "Title is too short" });
      }
      if (title.trim().length > 255) {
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
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/community-moments", {
        resourceType: "image",
        originalFilename: req.file.originalname,
      });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const updated = await updateCommunityMomentService(
      id,
      {
        title: title !== undefined ? String(title).trim() : undefined,
        description:
          description !== undefined
            ? description
              ? String(description).trim()
              : null
            : undefined,
        dateOfEvent:
          dateOfEvent !== undefined
            ? dateOfEvent
              ? String(dateOfEvent).trim()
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
      message: "Community moment updated successfully",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to update community moment" });
  }
};

export const deleteCommunityMomentController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid community moment ID" });
    }

    const result = await deleteCommunityMomentService(id, req.user!.id, req.ip || "unknown");
    res.json({
      success: true,
      data: result,
      message: "Community moment deleted successfully",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({ success: false, message: error.message || "Failed to delete community moment" });
  }
};