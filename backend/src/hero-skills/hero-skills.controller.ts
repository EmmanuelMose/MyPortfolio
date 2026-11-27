import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllHeroSkillsService,
  createHeroSkillService,
  updateHeroSkillService,
  deleteHeroSkillService,
} from "./hero-skills.service.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

export const getAllHeroSkillsController = async (_req: Request, res: Response) => {
  try {
    const skills = await getAllHeroSkillsService();
    res.json({ success: true, data: skills });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to load skills",
    });
  }
};

export const createHeroSkillController = async (req: AuthRequest, res: Response) => {
  try {
    const title = (req.body?.title || "").trim();
    const displayOrder = req.body?.displayOrder;
    const isActive = req.body?.isActive;

    if (!title) {
      return res.status(400).json({ success: false, message: "Title is required" });
    }

    if (title.length < 2) {
      return res.status(400).json({ success: false, message: "Title is too short" });
    }

    if (title.length > 255) {
      return res.status(400).json({ success: false, message: "Title is too long (max 255 chars)" });
    }

    if (displayOrder !== undefined && (typeof displayOrder !== "number" || displayOrder < 0)) {
      return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
    }

    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({ success: false, message: "isActive must be true or false" });
    }

    const newSkill = await createHeroSkillService(
      { title, displayOrder, isActive },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newSkill,
      message: "Skill added successfully",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to create skill",
    });
  }
};

export const updateHeroSkillController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid skill ID" });
    }

    const { title, displayOrder, isActive } = req.body;

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim().length < 2) {
        return res.status(400).json({ success: false, message: "Title is too short" });
      }
      if (title.trim().length > 255) {
        return res.status(400).json({ success: false, message: "Title is too long (max 255 chars)" });
      }
    }

    if (displayOrder !== undefined && (typeof displayOrder !== "number" || displayOrder < 0)) {
      return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
    }

    if (isActive !== undefined && typeof isActive !== "boolean") {
      return res.status(400).json({ success: false, message: "isActive must be true or false" });
    }

    const updatedSkill = await updateHeroSkillService(
      id,
      {
        title: title !== undefined ? title.trim() : undefined,
        displayOrder,
        isActive,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({
      success: true,
      data: updatedSkill,
      message: "Skill updated successfully",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to update skill",
    });
  }
};

export const deleteHeroSkillController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid skill ID" });
    }

    await deleteHeroSkillService(id, req.user!.id, req.ip || "unknown");

    res.json({ success: true, message: "Skill deleted successfully" });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to delete skill",
    });
  }
};