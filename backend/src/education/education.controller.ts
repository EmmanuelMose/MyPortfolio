import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllEducationService,
  getEducationByIdService,
  createEducationService,
  updateEducationService,
  deleteEducationService,
} from "./education.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

const dateRegex = /^\d{4}(-\d{2})?$/;

export const getAllEducationController = async (_req: Request, res: Response) => {
  try {
    const eduList = await getAllEducationService();
    res.json({ success: true, data: eduList });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load education" });
  }
};

export const getEducationByIdController = async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid education ID" });
    }
    const edu = await getEducationByIdService(id);
    res.json({ success: true, data: edu });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Education not found" });
  }
};

export const createEducationController = async (req: AuthRequest, res: Response) => {
  try {
    const { institutionName, degreeOrCourse, description, startDate, endDate, imageUrl, displayOrder } =
      req.body;

    if (!institutionName || !degreeOrCourse) {
      return res.status(400).json({
        success: false,
        message: "institutionName and degreeOrCourse are required",
      });
    }

    const trimmedInstitution = String(institutionName).trim();
    const trimmedDegree = String(degreeOrCourse).trim();

    if (trimmedInstitution.length < 2) {
      return res.status(400).json({ success: false, message: "Institution name is too short" });
    }
    if (trimmedInstitution.length > 255) {
      return res.status(400).json({ success: false, message: "Institution name is too long (max 255 chars)" });
    }
    if (trimmedDegree.length < 2) {
      return res.status(400).json({ success: false, message: "Degree/course is too short" });
    }
    if (trimmedDegree.length > 255) {
      return res.status(400).json({ success: false, message: "Degree/course is too long (max 255 chars)" });
    }

    if (startDate && typeof startDate === "string" && startDate.trim() && !dateRegex.test(startDate.trim())) {
      return res.status(400).json({ success: false, message: "Start date must be in YYYY-MM or YYYY format" });
    }
    if (endDate && typeof endDate === "string" && endDate.trim() && !dateRegex.test(endDate.trim())) {
      return res.status(400).json({ success: false, message: "End date must be in YYYY-MM or YYYY format" });
    }

    if (displayOrder !== undefined) {
      const parsed = parseInt(String(displayOrder), 10);
      if (isNaN(parsed) || parsed < 0) {
        return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let imageCloudinaryUrl: string | null = null;
    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/education", {
        resourceType: "image",
        originalFilename: req.file.originalname,
      });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const newEdu = await createEducationService(
      {
        institutionName: trimmedInstitution,
        degreeOrCourse: trimmedDegree,
        description: description ? String(description).trim() : null,
        startDate: startDate ? String(startDate).trim() : null,
        endDate: endDate ? String(endDate).trim() : null,
        imageCloudinaryUrl,
        imageUrl: imageUrl || null,
        displayOrder: displayOrder !== undefined ? parseInt(String(displayOrder), 10) : 0,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newEdu,
      message: "Education record created successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create education" });
  }
};

export const updateEducationController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid education ID" });
    }

    const { institutionName, degreeOrCourse, description, startDate, endDate, imageUrl, displayOrder } =
      req.body;

    if (institutionName !== undefined) {
      if (typeof institutionName !== "string" || institutionName.trim().length < 2) {
        return res.status(400).json({ success: false, message: "Institution name is too short" });
      }
      if (institutionName.trim().length > 255) {
        return res.status(400).json({ success: false, message: "Institution name is too long (max 255 chars)" });
      }
    }

    if (degreeOrCourse !== undefined) {
      if (typeof degreeOrCourse !== "string" || degreeOrCourse.trim().length < 2) {
        return res.status(400).json({ success: false, message: "Degree/course is too short" });
      }
      if (degreeOrCourse.trim().length > 255) {
        return res.status(400).json({ success: false, message: "Degree/course is too long (max 255 chars)" });
      }
    }

    if (startDate !== undefined && startDate && !dateRegex.test(String(startDate).trim())) {
      return res.status(400).json({ success: false, message: "Start date must be in YYYY-MM or YYYY format" });
    }
    if (endDate !== undefined && endDate && !dateRegex.test(String(endDate).trim())) {
      return res.status(400).json({ success: false, message: "End date must be in YYYY-MM or YYYY format" });
    }

    if (displayOrder !== undefined) {
      const parsed = parseInt(String(displayOrder), 10);
      if (isNaN(parsed) || parsed < 0) {
        return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let imageCloudinaryUrl: string | undefined = undefined;
    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/education", {
        resourceType: "image",
        originalFilename: req.file.originalname,
      });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const updatedEdu = await updateEducationService(
      id,
      {
        institutionName:
          institutionName !== undefined ? String(institutionName).trim() : undefined,
        degreeOrCourse:
          degreeOrCourse !== undefined ? String(degreeOrCourse).trim() : undefined,
        description:
          description !== undefined
            ? description
              ? String(description).trim()
              : null
            : undefined,
        startDate:
          startDate !== undefined ? (startDate ? String(startDate).trim() : null) : undefined,
        endDate:
          endDate !== undefined ? (endDate ? String(endDate).trim() : null) : undefined,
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
      data: updatedEdu,
      message: "Education record updated successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update education" });
  }
};

export const deleteEducationController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid education ID" });
    }

    const result = await deleteEducationService(id, req.user!.id, req.ip || "unknown");
    res.json({
      success: true,
      data: result,
      message: "Education record deleted successfully",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete education" });
  }
};