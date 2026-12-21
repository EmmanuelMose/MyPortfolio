import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllExperienceService,
  getExperienceByIdService,
  createExperienceService,
  updateExperienceService,
  deleteExperienceService,
} from "./experience.service.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

const dateRegex = /^\d{4}(-\d{2})?$/;

export const getAllExperienceController = async (
  _req: Request,
  res: Response
) => {
  try {
    const expList = await getAllExperienceService();
    res.json({ success: true, data: expList });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to load experience",
      });
  }
};

export const getExperienceByIdController = async (
  req: Request,
  res: Response
) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid experience ID" });
    }
    const exp = await getExperienceByIdService(id);
    res.json({ success: true, data: exp });
  } catch (error: any) {
    res
      .status(404)
      .json({
        success: false,
        message: error.message || "Experience not found",
      });
  }
};

export const createExperienceController = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const companyName = (req.body?.companyName || "").trim();
    const roleTitle = (req.body?.roleTitle || "").trim();
    const description = req.body?.description;
    const startDate = req.body?.startDate;
    const endDate = req.body?.endDate;
    const displayOrder = req.body?.displayOrder;

    if (!companyName) {
      return res
        .status(400)
        .json({ success: false, message: "Company name is required" });
    }

    if (companyName.length > 255) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Company name is too long (max 255 chars)",
        });
    }

    if (!roleTitle) {
      return res
        .status(400)
        .json({ success: false, message: "Role title is required" });
    }

    if (roleTitle.length > 255) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Role title is too long (max 255 chars)",
        });
    }

    if (
      startDate &&
      typeof startDate === "string" &&
      startDate.trim() &&
      !dateRegex.test(startDate.trim())
    ) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Start date must be in YYYY-MM or YYYY format",
        });
    }

    if (
      endDate &&
      typeof endDate === "string" &&
      endDate.trim() &&
      !dateRegex.test(endDate.trim())
    ) {
      return res
        .status(400)
        .json({
          success: false,
          message: "End date must be in YYYY-MM or YYYY format",
        });
    }

    if (displayOrder !== undefined) {
      const parsedOrder = parseInt(String(displayOrder), 10);
      if (isNaN(parsedOrder) || parsedOrder < 0) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Display order must be a non-negative number",
          });
      }
    }

    const newExp = await createExperienceService(
      {
        companyName,
        roleTitle,
        description: description ? String(description).trim() : null,
        startDate: startDate ? String(startDate).trim() : null,
        endDate: endDate ? String(endDate).trim() : null,
        displayOrder: displayOrder ? parseInt(String(displayOrder), 10) : 0,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newExp,
      message: "Experience added successfully",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to create experience",
      });
  }
};

export const updateExperienceController = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid experience ID" });
    }

    const { companyName, roleTitle, description, startDate, endDate, displayOrder } =
      req.body;

    if (companyName !== undefined) {
      const trimmed = String(companyName).trim();
      if (!trimmed) {
        return res
          .status(400)
          .json({ success: false, message: "Company name cannot be empty" });
      }
      if (trimmed.length > 255) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Company name is too long (max 255 chars)",
          });
      }
    }

    if (roleTitle !== undefined) {
      const trimmed = String(roleTitle).trim();
      if (!trimmed) {
        return res
          .status(400)
          .json({ success: false, message: "Role title cannot be empty" });
      }
      if (trimmed.length > 255) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Role title is too long (max 255 chars)",
          });
      }
    }

    if (
      startDate !== undefined &&
      startDate &&
      !dateRegex.test(String(startDate).trim())
    ) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Start date must be in YYYY-MM or YYYY format",
        });
    }

    if (
      endDate !== undefined &&
      endDate &&
      !dateRegex.test(String(endDate).trim())
    ) {
      return res
        .status(400)
        .json({
          success: false,
          message: "End date must be in YYYY-MM or YYYY format",
        });
    }

    if (displayOrder !== undefined) {
      const parsedOrder = parseInt(String(displayOrder), 10);
      if (isNaN(parsedOrder) || parsedOrder < 0) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Display order must be a non-negative number",
          });
      }
    }

    const updatedExp = await updateExperienceService(
      id,
      {
        companyName:
          companyName !== undefined ? String(companyName).trim() : undefined,
        roleTitle:
          roleTitle !== undefined ? String(roleTitle).trim() : undefined,
        description:
          description !== undefined
            ? description
              ? String(description).trim()
              : null
            : undefined,
        startDate:
          startDate !== undefined
            ? startDate
              ? String(startDate).trim()
              : null
            : undefined,
        endDate:
          endDate !== undefined
            ? endDate
              ? String(endDate).trim()
              : null
            : undefined,
        displayOrder:
          displayOrder !== undefined
            ? parseInt(String(displayOrder), 10)
            : undefined,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({
      success: true,
      data: updatedExp,
      message: "Experience updated successfully",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to update experience",
      });
  }
};

export const deleteExperienceController = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid experience ID" });
    }

    await deleteExperienceService(id, req.user!.id, req.ip || "unknown");
    res.json({ success: true, message: "Experience deleted successfully" });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to delete experience",
      });
  }
};