import { Request, Response } from "express";
import { AuthRequest } from "../middleware/auth.middleware.js";
import {
  getAllCertificationsService,
  getFeaturedCertificationsService,
  getCertificationByIdService,
  createCertificationService,
  updateCertificationService,
  deleteCertificationService,
} from "./certifications.service.js";
import { uploadFile } from "../utils/cloudinaryUpload.js";

const parseId = (id: string | string[] | undefined): number | null => {
  const raw = Array.isArray(id) ? id[0] : id;
  const parsed = parseInt(raw ?? "", 10);
  return isNaN(parsed) || parsed <= 0 ? null : parsed;
};

const pickResourceType = (mimetype: string): "image" | "raw" => {
  if (mimetype === "application/pdf") return "raw";
  if (mimetype.startsWith("image/")) return "image";
  return "raw";
};

export const getAllCertificationsController = async (
  _req: Request,
  res: Response
) => {
  try {
    const certs = await getAllCertificationsService();
    res.json({ success: true, data: certs });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to load certifications",
      });
  }
};

export const getFeaturedCertificationsController = async (
  _req: Request,
  res: Response
) => {
  try {
    const featured = await getFeaturedCertificationsService();
    res.json({ success: true, data: featured });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to load featured certifications",
      });
  }
};

export const getCertificationByIdController = async (
  req: Request,
  res: Response
) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid certification ID" });
    }
    const cert = await getCertificationByIdService(id);
    res.json({ success: true, data: cert });
  } catch (error: any) {
    res
      .status(404)
      .json({
        success: false,
        message: error.message || "Certification not found",
      });
  }
};

export const createCertificationController = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const { title, issuer, description, imageUrl, displayOrder } = req.body;

    if (!title || !issuer) {
      return res
        .status(400)
        .json({ success: false, message: "title and issuer are required" });
    }

    if (String(title).trim().length < 2) {
      return res
        .status(400)
        .json({ success: false, message: "Title is too short" });
    }

    if (String(title).length > 255) {
      return res
        .status(400)
        .json({ success: false, message: "Title is too long (max 255 chars)" });
    }

    if (String(issuer).length > 255) {
      return res
        .status(400)
        .json({ success: false, message: "Issuer is too long (max 255 chars)" });
    }

    if (displayOrder !== undefined) {
      const parsed = parseInt(String(displayOrder), 10);
      if (isNaN(parsed) || parsed < 0) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Display order must be a non-negative number",
          });
      }
    }

    let imageCloudinaryUrl: string | null = null;
    if (req.file) {
      const resourceType = pickResourceType(req.file.mimetype);
      const uploadResult = await uploadFile(
        req.file.buffer,
        "myportfolio/certifications",
        { resourceType }
      );
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const newCert = await createCertificationService(
      {
        title: String(title).trim(),
        issuer: String(issuer).trim(),
        description: description ? String(description).trim() : null,
        imageCloudinaryUrl,
        imageUrl: imageUrl || null,
        displayOrder:
          displayOrder !== undefined
            ? parseInt(String(displayOrder), 10)
            : 0,
      },
      req.user!.id,
      req.ip || "unknown"
    );

    res.status(201).json({
      success: true,
      data: newCert,
      message: "Certification created successfully",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to create certification",
      });
  }
};

export const updateCertificationController = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid certification ID" });
    }

    const { title, issuer, description, imageUrl, displayOrder } = req.body;

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim().length < 2) {
        return res
          .status(400)
          .json({ success: false, message: "Title is too short" });
      }
      if (title.trim().length > 255) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Title is too long (max 255 chars)",
          });
      }
    }

    if (issuer !== undefined && String(issuer).trim().length > 255) {
      return res
        .status(400)
        .json({ success: false, message: "Issuer is too long (max 255 chars)" });
    }

    if (displayOrder !== undefined) {
      const parsed = parseInt(String(displayOrder), 10);
      if (isNaN(parsed) || parsed < 0) {
        return res
          .status(400)
          .json({
            success: false,
            message: "Display order must be a non-negative number",
          });
      }
    }

    let imageCloudinaryUrl: string | undefined = undefined;
    if (req.file) {
      const resourceType = pickResourceType(req.file.mimetype);
      const uploadResult = await uploadFile(
        req.file.buffer,
        "myportfolio/certifications",
        { resourceType }
      );
      imageCloudinaryUrl = uploadResult.secureUrl;
    }

    const updatedCert = await updateCertificationService(
      id,
      {
        title: title !== undefined ? String(title).trim() : undefined,
        issuer: issuer !== undefined ? String(issuer).trim() : undefined,
        description:
          description !== undefined
            ? description
              ? String(description).trim()
              : null
            : undefined,
        imageCloudinaryUrl,
        imageUrl,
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
      data: updatedCert,
      message: "Certification updated successfully",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to update certification",
      });
  }
};

export const deleteCertificationController = async (
  req: AuthRequest,
  res: Response
) => {
  try {
    const id = parseId(req.params.id);
    if (id === null) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid certification ID" });
    }

    const result = await deleteCertificationService(
      id,
      req.user!.id,
      req.ip || "unknown"
    );
    res.json({
      success: true,
      data: result,
      message: "Certification deleted successfully",
    });
  } catch (error: any) {
    res
      .status(400)
      .json({
        success: false,
        message: error.message || "Failed to delete certification",
      });
  }
};