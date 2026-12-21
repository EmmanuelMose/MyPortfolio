import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getResumeService,
  createResumeService,
  updateResumeService,
  deleteResumeService,
} from "./resume.service.js";
import {
  uploadFile,
  streamCloudinaryFile,
  streamCloudinaryFileInline,
} from "../utils/cloudinaryUpload.js";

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

const resolveResumeFilename = (record: any, url: string): string => {
  if (record?.originalFilename) return record.originalFilename;
  const ext = (url.split("?")[0].split(".").pop() || "pdf").toLowerCase();
  return `Resume_${record?.id ?? "file"}.${ext}`;
};

export const getResumeController = async (_req: Request, res: Response) => {
  try {
    const found = await getResumeService();
    res.json({ success: true, data: found });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Resume not found" });
  }
};

export const viewResumeController = async (_req: Request, res: Response) => {
  try {
    const record = await getResumeService();
    const url = record.fileCloudinaryUrl || record.fileUrl || "";
    if (!url) {
      return res.status(404).json({ success: false, message: "Resume file not uploaded" });
    }

    const filename = resolveResumeFilename(record, url);

    if (url.includes("res.cloudinary.com")) {
      await streamCloudinaryFileInline(res, url, filename);
    } else {
      const upstream = await fetch(url);
      if (!upstream.ok || !upstream.body) {
        return res.status(502).json({ success: false, message: "Failed to fetch resume" });
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/pdf");
      res.setHeader("Content-Disposition", `inline; filename="${filename}"`);
      res.end(buffer);
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to load resume" });
  }
};

export const createResumeController = async (req: AuthRequest, res: Response) => {
  try {
    const { fileUrl, isActive } = req.body;

    if (fileUrl !== undefined && fileUrl !== null && String(fileUrl).trim() !== "") {
      if (!URL_REGEX.test(String(fileUrl).trim())) {
        return res.status(400).json({ success: false, message: "fileUrl must be a valid URL (http/https)" });
      }
    }

    let fileCloudinaryUrl: string | null = null;
    let originalFilename: string | null = null;

    if (req.file) {
      if (!isPdfOrDocMime(req.file.mimetype)) {
        return res.status(400).json({ success: false, message: "Resume must be a PDF, DOC, or DOCX file" });
      }

      const isPdf = req.file.mimetype === "application/pdf";

      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/resume", {
        resourceType: isPdf ? "image" : "raw",
        originalFilename: req.file.originalname,
      });
      fileCloudinaryUrl = uploadResult.secureUrl;
      originalFilename = req.file.originalname;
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
        originalFilename,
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
    return res.status(400).json({ success: false, message: error.message || "Failed to create resume" });
  }
};

export const updateResumeController = async (req: AuthRequest, res: Response) => {
  try {
    const { fileUrl, isActive } = req.body;

    if (fileUrl !== undefined && fileUrl !== null && String(fileUrl).trim() !== "") {
      if (!URL_REGEX.test(String(fileUrl).trim())) {
        return res.status(400).json({ success: false, message: "fileUrl must be a valid URL (http/https)" });
      }
    }

    let fileCloudinaryUrl: string | undefined = undefined;
    let originalFilename: string | undefined = undefined;

    if (req.file) {
      if (!isPdfOrDocMime(req.file.mimetype)) {
        return res.status(400).json({ success: false, message: "Resume must be a PDF, DOC, or DOCX file" });
      }

      const isPdf = req.file.mimetype === "application/pdf";

      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/resume", {
        resourceType: isPdf ? "image" : "raw",
        originalFilename: req.file.originalname,
      });
      fileCloudinaryUrl = uploadResult.secureUrl;
      originalFilename = req.file.originalname;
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
        originalFilename,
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
    return res.status(400).json({ success: false, message: error.message || "Failed to update resume" });
  }
};

export const deleteResumeController = async (req: AuthRequest, res: Response) => {
  try {
    await deleteResumeService(req.user!.id, req.ip || "unknown");
    return res.json({ success: true, message: "Resume deleted successfully" });
  } catch (error: any) {
    return res.status(400).json({ success: false, message: error.message || "Failed to delete resume" });
  }
};

export const downloadResumeController = async (req: AuthRequest, res: Response) => {
  try {
    const record = await getResumeService();
    const url = record.fileCloudinaryUrl || record.fileUrl || "";

    if (!url) {
      return res.status(404).json({ success: false, message: "Resume file not uploaded" });
    }

    const originalName = resolveResumeFilename(record, url);

    if (url.includes("res.cloudinary.com")) {
      await streamCloudinaryFile(res, url, originalName);
    } else {
      const upstream = await fetch(url);
      if (!upstream.ok || !upstream.body) {
        return res.status(502).json({ success: false, message: "Failed to fetch resume" });
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${originalName}"`);
      res.end(buffer);
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Download failed" });
  }
};