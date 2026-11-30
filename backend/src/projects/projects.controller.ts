import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllProjectsService,
  getFeaturedProjectsService,
  getProjectByIdService,
  createProjectService,
  updateProjectService,
  deleteProjectService,
} from "./projects.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

export const getAllProjectsController = async (_req: Request, res: Response) => {
  try {
    const projectsList = await getAllProjectsService();
    res.json({ success: true, data: projectsList });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load projects" });
  }
};

export const getFeaturedProjectsController = async (_req: Request, res: Response) => {
  try {
    const featured = await getFeaturedProjectsService();
    res.json({ success: true, data: featured });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to load featured projects" });
  }
};

export const getProjectByIdController = async (req: Request, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid project ID" });
    }
    const project = await getProjectByIdService(id);
    res.json({ success: true, data: project });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Project not found" });
  }
};

export const createProjectController = async (req: AuthRequest, res: Response) => {
  try {
    const { title, description, imageUrl, liveUrl, githubUrl, techStack, displayOrder, isPublished } = req.body;

    if (!title || !description) {
      return res.status(400).json({ success: false, message: "title and description are required" });
    }

    if (String(title).trim().length < 2) {
      return res.status(400).json({ success: false, message: "Title is too short" });
    }

    if (String(title).length > 255) {
      return res.status(400).json({ success: false, message: "Title is too long (max 255 chars)" });
    }

    if (displayOrder !== undefined) {
      const parsedOrder = parseInt(String(displayOrder), 10);
      if (isNaN(parsedOrder) || parsedOrder < 0) {
        return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let imageCloudinaryUrl: string | null = null;
    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/projects", { resourceType: "image" });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const newProject = await createProjectService(
      {
        title: String(title).trim(),
        description: String(description).trim(),
        imageCloudinaryUrl,
        imageUrl: imageUrl || null,
        liveUrl: liveUrl || null,
        githubUrl: githubUrl || null,
        techStack: techStack || null,
        displayOrder: displayOrder !== undefined ? parseInt(String(displayOrder), 10) : 0,
        isPublished: isPublished === "true" || isPublished === true,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({ success: true, data: newProject, message: "Project created successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create project" });
  }
};

export const updateProjectController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid project ID" });
    }

    const { title, description, imageUrl, liveUrl, githubUrl, techStack, displayOrder, isPublished } = req.body;

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim().length < 2) {
        return res.status(400).json({ success: false, message: "Title is too short" });
      }
      if (title.trim().length > 255) {
        return res.status(400).json({ success: false, message: "Title is too long (max 255 chars)" });
      }
    }

    if (displayOrder !== undefined) {
      const parsedOrder = parseInt(String(displayOrder), 10);
      if (isNaN(parsedOrder) || parsedOrder < 0) {
        return res.status(400).json({ success: false, message: "Display order must be a non-negative number" });
      }
    }

    let imageCloudinaryUrl: string | undefined = undefined;
    if (req.file) {
      const uploadResult = await uploadFile(req.file.buffer, "myportfolio/projects", { resourceType: "image" });
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const updatedProject = await updateProjectService(
      id,
      {
        title: title !== undefined ? title.trim() : undefined,
        description: description !== undefined ? description.trim() : undefined,
        imageCloudinaryUrl,
        imageUrl,
        liveUrl,
        githubUrl,
        techStack,
        displayOrder: displayOrder !== undefined ? parseInt(String(displayOrder), 10) : undefined,
        isPublished:
          isPublished !== undefined ? (isPublished === "true" || isPublished === true) : undefined,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({ success: true, data: updatedProject, message: "Project updated successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update project" });
  }
};

export const deleteProjectController = async (req: AuthRequest, res: Response) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res.status(400).json({ success: false, message: "Invalid project ID" });
    }

    const result = await deleteProjectService(id, req.user!.id, req.ip || "unknown");
    res.json({ success: true, data: result, message: "Project deleted successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete project" });
  }
};