import { Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  uploadFile,
  deleteFromCloudinary,
  deleteMultipleFromCloudinary,
} from "../utils/cloudinaryUpload.js";

export const uploadFileController = async (req: AuthRequest, res: Response) => {
  try {
    const file = req.file;
    const { folder, type, quality, width, height, crop } = req.body;

    if (!file) {
      return res.status(400).json({ success: false, message: "No file provided" });
    }

    const maxBytes = 50 * 1024 * 1024;
    if (file.size > maxBytes) {
      return res.status(400).json({ success: false, message: "File exceeds the 50MB limit" });
    }

    const folderPath = folder || "myportfolio";
    const resourceType = type || "auto";

    const result = await uploadFile(file.buffer, folderPath, {
      resourceType,
      quality: quality ? parseInt(quality) : undefined,
      width: width ? parseInt(width) : undefined,
      height: height ? parseInt(height) : undefined,
      crop,
    });

    res.json({
      success: true,
      data: result,
      message: "File uploaded successfully",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to upload file",
    });
  }
};

export const deleteFileController = async (req: AuthRequest, res: Response) => {
  try {
    const { publicId } = req.body;

    if (!publicId) {
      return res.status(400).json({ success: false, message: "Public ID is required" });
    }

    const result = await deleteFromCloudinary(publicId);

    res.json({
      success: true,
      data: result,
      message: "File deleted successfully",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to delete file",
    });
  }
};

export const deleteMultipleFilesController = async (req: AuthRequest, res: Response) => {
  try {
    const { publicIds } = req.body;

    if (!publicIds || !Array.isArray(publicIds) || publicIds.length === 0) {
      return res.status(400).json({ success: false, message: "Public IDs are required" });
    }

    const results = await deleteMultipleFromCloudinary(publicIds);

    res.json({
      success: true,
      data: results,
      message: "Files deleted successfully",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to delete files",
    });
  }
};