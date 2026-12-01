import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getResumeService,
  createResumeService,
  updateResumeService,
  deleteResumeService,
} from "./resume.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const URL_REGEX = /^https?:\/\/.+/i;

const parseBoolean = (value: unknown): boolean | undefined => {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "boolean") return value;
  if (value === "true" || value === "1" || value === 1) return true;
  if (value === "false" || value === "0" || value === 0) return false;
  return undefined;
};

const isPdfOrDocMime = (mimetype: string): boolean =>
  mimetype === "application/pdf" ||
  mimetype === "application/msword" ||
  mimetype ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const getResumeController = async (_req: Request, res: Response) => {
  try {
    const found = await getResumeService();
    res.json({ success: true, data: found });
  } catch (error: any) {
    res
      .status(404)
      .json({ success: false, message: error.message || "Resume not found" });
  }
};

export const createResumeController = async (req: AuthRequest, res: Response) => {
  try {
    const { fileUrl, isActive } = req.body;

    if (fileUrl !== undefined && fileUrl !== null && String(fileUrl).trim() !== "") {
      if (!URL_REGEX.test(String(fileUrl).trim())) {
        return res
          .status(400)
          .json({ success: false, message: "fileUrl must be a valid URL (http/https)" });
      }
    }

    let fileCloudinaryUrl: string | null = null;

    if (req.file) {
      if (!isPdfOrDocMime(req.file.mimetype)) {
        return res.status(400).json({
          success: false,
          message: "Resume must be a PDF, DOC, or DOCX file",
        });
      }

      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/resume", {
        resourceType: "raw",
        originalFilename: req.file.originalname,
      });
      fileCloudinaryUrl = uploadResult.secureUrl;
    }

    if (!fileCloudinaryUrl && (!fileUrl || String(fileUrl).trim() === "")) {
      return res.status(400).json({
        success: false,
        message: "Either upload a resume file or provide a valid fileUrl",
      });
    }

    const parsedActive = parseBoolean(isActive);

    const newResume = await createResumeService(
      {
        fileCloudinaryUrl,
        fileUrl: fileUrl ? String(fileUrl).trim() : null,
        isActive: parsedActive ?? true,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    return res.status(201).json({
      success: true,
      data: newResume,
      message: "Resume created successfully",
    });
  } catch (error: any) {
    return res
      .status(400)
      .json({ success: false, message: error.message || "Failed to create resume" });
  }
};

export const updateResumeController = async (req: AuthRequest, res: Response) => {
  try {
    const { fileUrl, isActive } = req.body;

    if (fileUrl !== undefined && fileUrl !== null && String(fileUrl).trim() !== "") {
      if (!URL_REGEX.test(String(fileUrl).trim())) {
        return res
          .status(400)
          .json({ success: false, message: "fileUrl must be a valid URL (http/https)" });
      }
    }

    let fileCloudinaryUrl: string | undefined = undefined;

    if (req.file) {
      if (!isPdfOrDocMime(req.file.mimetype)) {
        return res.status(400).json({
          success: false,
          message: "Resume must be a PDF, DOC, or DOCX file",
        });
      }

      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/resume", {
        resourceType: "raw",
        originalFilename: req.file.originalname,
      });
      fileCloudinaryUrl = uploadResult.secureUrl;
    }

    const parsedActive = parseBoolean(isActive);
    const normalizedFileUrl =
      fileUrl !== undefined ? (fileUrl ? String(fileUrl).trim() : null) : undefined;

    if (
      fileCloudinaryUrl === undefined &&
      normalizedFileUrl === undefined &&
      parsedActive === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "No changes supplied. Upload a file, provide fileUrl, or toggle isActive.",
      });
    }

    const updated = await updateResumeService(
      {
        fileCloudinaryUrl,
        fileUrl: normalizedFileUrl,
        isActive: parsedActive,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    return res.json({
      success: true,
      data: updated,
      message: "Resume updated successfully",
    });
  } catch (error: any) {
    return res
      .status(400)
      .json({ success: false, message: error.message || "Failed to update resume" });
  }
};

export const deleteResumeController = async (req: AuthRequest, res: Response) => {
  try {
    await deleteResumeService(req.user!.id, req.ip || "unknown");
    return res.json({ success: true, message: "Resume deleted successfully" });
  } catch (error: any) {
    return res
      .status(400)
      .json({ success: false, message: error.message || "Failed to delete resume" });
  }
};