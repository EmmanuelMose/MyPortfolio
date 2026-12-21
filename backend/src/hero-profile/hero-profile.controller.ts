import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getHeroProfileService,
  createHeroProfileService,
  updateHeroProfileService,
  deleteHeroProfileService,
} from "./hero-profile.service.js";
import {
  uploadFile,
  streamCloudinaryFile,
  streamCloudinaryFileInline,
} from "../utils/cloudinaryUpload.js";

const isPdfOrDocMime = (mimetype: string): boolean =>
  mimetype === "application/pdf" ||
  mimetype === "application/msword" ||
  mimetype ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export const getHeroProfileController = async (_req: Request, res: Response) => {
  try {
    const profile = await getHeroProfileService();
    res.json({ success: true, data: profile });
  } catch (error: any) {
    res.status(404).json({ success: false, message: error.message || "Hero profile not found" });
  }
};

export const viewHeroCvController = async (_req: Request, res: Response) => {
  try {
    const profile = await getHeroProfileService();
    const url = profile.cvCloudinaryUrl || profile.cvUploadUrl || "";

    if (!url) {
      return res.status(404).json({ success: false, message: "CV not uploaded" });
    }

    const filename =
      profile.cvOriginalFilename ||
      `${(profile.fullName || "CV").replace(/\s+/g, "_").replace(/[^a-zA-Z0-9._-]/g, "")}.${(
        url.split("?")[0].split(".").pop() || "pdf"
      ).toLowerCase()}`;

    await streamCloudinaryFileInline(res, url, filename);
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to load CV" });
  }
};

export const createHeroProfileController = async (req: AuthRequest, res: Response) => {
  try {
    const { fullName, greeting, bio, cvUploadUrl, profileImageUrl } = req.body;

    if (!fullName || !greeting || !bio) {
      return res.status(400).json({
        success: false,
        message: "fullName, greeting and bio are required",
      });
    }

    if (String(bio).trim().length < 20) {
      return res.status(400).json({
        success: false,
        message: "Bio should be at least 20 characters",
      });
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const cvFile = files?.cvFile?.[0];
    const profileImageFile = files?.profileImageFile?.[0];

    let cvCloudinaryUrl: string | null = null;
    let cvOriginalFilename: string | null = null;
    if (cvFile) {
      if (!isPdfOrDocMime(cvFile.mimetype)) {
        return res
          .status(400)
          .json({ success: false, message: "CV must be a PDF, DOC, or DOCX file" });
      }
      const isPdf = cvFile.mimetype === "application/pdf";
      const uploadResult = await uploadFile(cvFile.buffer, "myportfolio/hero-cv", {
        resourceType: isPdf ? "image" : "raw",
        originalFilename: cvFile.originalname,
      });
      cvCloudinaryUrl = uploadResult.secureUrl;
      cvOriginalFilename = cvFile.originalname;
    }

    let profileImageCloudinaryUrl: string | null = null;
    if (profileImageFile) {
      const uploadResult = await uploadFile(profileImageFile.buffer, "myportfolio/hero-profile", {
        resourceType: "image",
        originalFilename: profileImageFile.originalname,
      });
      profileImageCloudinaryUrl = uploadResult.secureUrl;
    }

    if (!cvCloudinaryUrl && (!cvUploadUrl || String(cvUploadUrl).trim() === "")) {
      return res.status(400).json({
        success: false,
        message: "Upload a CV file or provide a valid cvUploadUrl",
      });
    }

    const newProfile = await createHeroProfileService(
      {
        fullName: String(fullName).trim(),
        greeting: String(greeting).trim(),
        bio: String(bio).trim(),
        cvCloudinaryUrl,
        cvUploadUrl: cvUploadUrl ? String(cvUploadUrl).trim() : null,
        cvOriginalFilename,
        profileImageCloudinaryUrl,
        profileImageUrl: profileImageUrl ? String(profileImageUrl).trim() : null,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newProfile,
      message: "Hero profile created successfully",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to create hero profile",
    });
  }
};

export const updateHeroProfileController = async (req: AuthRequest, res: Response) => {
  try {
    const { fullName, greeting, bio, cvUploadUrl, profileImageUrl } = req.body;

    if (bio !== undefined && String(bio).trim().length < 20) {
      return res.status(400).json({
        success: false,
        message: "Bio should be at least 20 characters",
      });
    }

    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const cvFile = files?.cvFile?.[0];
    const profileImageFile = files?.profileImageFile?.[0];

    let cvCloudinaryUrl: string | undefined = undefined;
    let cvOriginalFilename: string | undefined = undefined;
    if (cvFile) {
      if (!isPdfOrDocMime(cvFile.mimetype)) {
        return res
          .status(400)
          .json({ success: false, message: "CV must be a PDF, DOC, or DOCX file" });
      }
      const isPdf = cvFile.mimetype === "application/pdf";
      const uploadResult = await uploadFile(cvFile.buffer, "myportfolio/hero-cv", {
        resourceType: isPdf ? "image" : "raw",
        originalFilename: cvFile.originalname,
      });
      cvCloudinaryUrl = uploadResult.secureUrl;
      cvOriginalFilename = cvFile.originalname;
    }

    let profileImageCloudinaryUrl: string | undefined = undefined;
    if (profileImageFile) {
      const uploadResult = await uploadFile(profileImageFile.buffer, "myportfolio/hero-profile", {
        resourceType: "image",
        originalFilename: profileImageFile.originalname,
      });
      profileImageCloudinaryUrl = uploadResult.secureUrl;
    }

    const updatedProfile = await updateHeroProfileService(
      {
        fullName: fullName !== undefined ? String(fullName).trim() : undefined,
        greeting: greeting !== undefined ? String(greeting).trim() : undefined,
        bio: bio !== undefined ? String(bio).trim() : undefined,
        cvCloudinaryUrl,
        cvUploadUrl:
          cvUploadUrl !== undefined ? (cvUploadUrl ? String(cvUploadUrl).trim() : null) : undefined,
        cvOriginalFilename,
        profileImageCloudinaryUrl,
        profileImageUrl:
          profileImageUrl !== undefined
            ? profileImageUrl
              ? String(profileImageUrl).trim()
              : null
            : undefined,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.json({
      success: true,
      data: updatedProfile,
      message: "Hero profile updated successfully",
    });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to update hero profile",
    });
  }
};

export const deleteHeroProfileController = async (req: AuthRequest, res: Response) => {
  try {
    await deleteHeroProfileService(req.user!.id, req.ip || "unknown");
    res.json({ success: true, message: "Hero profile deleted successfully" });
  } catch (error: any) {
    res.status(400).json({
      success: false,
      message: error.message || "Failed to delete hero profile",
    });
  }
};

export const downloadHeroCvController = async (_req: AuthRequest, res: Response) => {
  try {
    const profile = await getHeroProfileService();
    const url = profile.cvCloudinaryUrl || profile.cvUploadUrl || "";

    if (!url) {
      return res.status(404).json({ success: false, message: "CV not uploaded" });
    }

    const filename =
      profile.cvOriginalFilename ||
      `${(profile.fullName || "CV").replace(/\s+/g, "_").replace(/[^a-zA-Z0-9._-]/g, "")}.${(
        url.split("?")[0].split(".").pop() || "pdf"
      ).toLowerCase()}`;

    if (url.includes("res.cloudinary.com")) {
      await streamCloudinaryFile(res, url, filename);
    } else {
      const upstream = await fetch(url);
      if (!upstream.ok || !upstream.body) {
        return res.status(502).json({ success: false, message: "Failed to fetch CV" });
      }
      const buffer = Buffer.from(await upstream.arrayBuffer());
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/pdf");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.end(buffer);
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Download failed" });
  }
};