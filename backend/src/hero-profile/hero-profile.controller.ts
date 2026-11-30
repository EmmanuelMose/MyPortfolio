import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getHeroProfileService,
  createHeroProfileService,
  updateHeroProfileService,
  deleteHeroProfileService,
} from "./hero-profile.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const pickResourceType = (mimetype: string): "image" | "raw" => {
  if (mimetype === "application/pdf") return "raw";
  if (mimetype.startsWith("image/")) return "image";
  return "raw";
};

export const getHeroProfileController = async (_req: Request, res: Response) => {
  try {
    const profile = await getHeroProfileService();
    res.json({ success: true, data: profile });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Hero profile not found" });
  }
};

export const createHeroProfileController = async (req: AuthRequest, res: Response) => {
  try {
    const { fullName, greeting, bio, cvUploadUrl, profileImageUrl } = req.body;

    if (!fullName || !greeting || !bio) {
      return res.status(400).json({
        success: false,
        message: "fullName, greeting, and bio are required",
      });
    }

    if (fullName.trim().length < 2) {
      return res.status(400).json({ success: false, message: "Full name is too short" });
    }

    if (bio.trim().length < 20) {
      return res.status(400).json({ success: false, message: "Bio should be at least 20 characters" });
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    let cvCloudinaryUrl: string | null = null;
    let profileImageCloudinaryUrl: string | null = null;

    if (files && files["cvFile"] && files["cvFile"][0]) {
      const cvFile = files["cvFile"][0];
      const allowed = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
      if (!allowed.includes(cvFile.mimetype)) {
        return res.status(400).json({ success: false, message: "CV must be a PDF or Word document" });
      }
      const uploadResult = await uploadFile(cvFile.buffer, "myportfolio/cv", {
        resourceType: pickResourceType(cvFile.mimetype),
      });
      cvCloudinaryUrl = uploadResult.secureUrl;
    }

    if (files && files["profileImageFile"] && files["profileImageFile"][0]) {
      const profileFile = files["profileImageFile"][0];
      if (!profileFile.mimetype.startsWith("image/")) {
        return res.status(400).json({ success: false, message: "Profile file must be an image" });
      }
      const uploadResult = await uploadFile(profileFile.buffer, "myportfolio/profile", {
        resourceType: "image",
      });
      profileImageCloudinaryUrl = uploadResult.secureUrl;
    }

    const newProfile = await createHeroProfileService(
      {
        fullName,
        greeting,
        bio,
        cvCloudinaryUrl,
        cvUploadUrl: cvUploadUrl || null,
        profileImageCloudinaryUrl,
        profileImageUrl: profileImageUrl || null,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({ success: true, data: newProfile, message: "Hero profile created successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create hero profile" });
  }
};

export const updateHeroProfileController = async (req: AuthRequest, res: Response) => {
  try {
    const { fullName, greeting, bio, cvUploadUrl, profileImageUrl } = req.body;

    if (fullName !== undefined && fullName.trim().length < 2) {
      return res.status(400).json({ success: false, message: "Full name is too short" });
    }

    if (bio !== undefined && bio.trim().length < 20) {
      return res.status(400).json({ success: false, message: "Bio should be at least 20 characters" });
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    let cvCloudinaryUrl: string | undefined = undefined;
    let profileImageCloudinaryUrl: string | undefined = undefined;

    if (files && files["cvFile"] && files["cvFile"][0]) {
      const cvFile = files["cvFile"][0];
      const allowed = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
      if (!allowed.includes(cvFile.mimetype)) {
        return res.status(400).json({ success: false, message: "CV must be a PDF or Word document" });
      }
      const uploadResult = await uploadFile(cvFile.buffer, "myportfolio/cv", {
        resourceType: pickResourceType(cvFile.mimetype),
      });
      cvCloudinaryUrl = uploadResult.secureUrl;
    }

    if (files && files["profileImageFile"] && files["profileImageFile"][0]) {
      const profileFile = files["profileImageFile"][0];
      if (!profileFile.mimetype.startsWith("image/")) {
        return res.status(400).json({ success: false, message: "Profile file must be an image" });
      }
      const uploadResult = await uploadFile(profileFile.buffer, "myportfolio/profile", {
        resourceType: "image",
      });
      profileImageCloudinaryUrl = uploadResult.secureUrl;
    }

    const updatedProfile = await updateHeroProfileService(
      {
        fullName,
        greeting,
        bio,
        cvCloudinaryUrl,
        cvUploadUrl,
        profileImageCloudinaryUrl,
        profileImageUrl,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({ success: true, data: updatedProfile, message: "Hero profile updated successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update hero profile" });
  }
};

export const deleteHeroProfileController = async (req: AuthRequest, res: Response) => {
  try {
    await deleteHeroProfileService(req.user!.id, req.ip || "unknown");
    res.json({ success: true, message: "Hero profile deleted successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to delete hero profile" });
  }
};