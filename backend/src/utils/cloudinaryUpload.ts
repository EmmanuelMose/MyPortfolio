import cloudinary, { CloudinaryUploadResult, CloudinaryDeleteResult } from "./cloudinary.js";
import type { Response } from "express";

const sanitizeFilename = (name: string): string => {
  const cleaned = name.replace(/\s+/g, "_").replace(/[^a-zA-Z0-9._-]/g, "");
  return cleaned || "file";
};

const splitNameAndExt = (name: string): { base: string; ext: string } => {
  const clean = sanitizeFilename(name);
  const lastDot = clean.lastIndexOf(".");
  if (lastDot === -1 || lastDot === 0) return { base: clean, ext: "" };
  return {
    base: clean.slice(0, lastDot),
    ext: clean.slice(lastDot),
  };
};

export const uploadToCloudinary = (
  fileBuffer: Buffer,
  folder: string = "myportfolio",
  options?: {
    resourceType?: "image" | "video" | "raw" | "auto";
    publicId?: string;
    transformation?: any;
    quality?: number;
    width?: number;
    height?: number;
    crop?: string;
    originalFilename?: string;
  }
): Promise<CloudinaryUploadResult> => {
  return new Promise((resolve, reject) => {
    const uploadOptions: any = {
      folder,
      resource_type: options?.resourceType || "auto",
    };

    if (options?.publicId) {
      uploadOptions.public_id = options.publicId;
    } else if (options?.originalFilename) {
      const { base, ext } = splitNameAndExt(options.originalFilename);
      const unique = `${base}_${Date.now()}`;
      const needsExtInPublicId =
        uploadOptions.resource_type === "raw" ||
        uploadOptions.resource_type === "auto" ||
        uploadOptions.resource_type === "video";
      uploadOptions.public_id = needsExtInPublicId && ext ? `${unique}${ext}` : unique;
    }

    if (options?.transformation) uploadOptions.transformation = options.transformation;
    if (options?.quality) uploadOptions.quality = options.quality;
    if (options?.width && options?.height) {
      uploadOptions.width = options.width;
      uploadOptions.height = options.height;
    }
    if (options?.crop) uploadOptions.crop = options.crop;

    const uploadStream = cloudinary.uploader.upload_stream(
      uploadOptions,
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve({
            url: result!.url,
            secureUrl: result!.secure_url,
            publicId: result!.public_id,
            format: result!.format,
            width: result!.width,
            height: result!.height,
            bytes: result!.bytes,
            duration: result!.duration,
          });
        }
      }
    );
    uploadStream.end(fileBuffer);
  });
};

export const uploadFile = async (
  fileBuffer: Buffer,
  folder: string = "myportfolio",
  options?: {
    resourceType?: "image" | "video" | "raw" | "auto";
    quality?: number;
    width?: number;
    height?: number;
    crop?: string;
    originalFilename?: string;
  }
): Promise<CloudinaryUploadResult> => {
  return uploadToCloudinary(fileBuffer, folder, options);
};

export const deleteFromCloudinary = (publicId: string): Promise<CloudinaryDeleteResult> => {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.destroy(publicId, (error, result) => {
      if (error) {
        reject(error);
      } else {
        resolve({ result: result.result, publicId });
      }
    });
  });
};

export const deleteMultipleFromCloudinary = async (publicIds: string[]): Promise<CloudinaryDeleteResult[]> => {
  const results: CloudinaryDeleteResult[] = [];
  for (const publicId of publicIds) {
    if (publicId) {
      try {
        const result = await deleteFromCloudinary(publicId);
        results.push(result);
      } catch (error) {
        console.error(`Failed to delete ${publicId}:`, error);
        results.push({ result: "error", publicId });
      }
    }
  }
  return results;
};

export const extractPublicId = (url: string): string => {
  try {
    if (!url) return "";
    const parts = url.split("/upload/");
    if (parts.length < 2) return "";
    let path = parts[1];
    path = path.replace(/^v\d+\//, "");
    const lastDot = path.lastIndexOf(".");
    if (lastDot !== -1) path = path.slice(0, lastDot);
    return path;
  } catch {
    return "";
  }
};

const resolvePublicIdAndFormat = (secureUrl: string): {
  publicId: string;
  format: string;
  resourceType: "image" | "raw";
  isPdf: boolean;
} => {
  const isPdf = /\.pdf(\?|$)/i.test(secureUrl);
  const resourceType: "image" | "raw" = isPdf ? "image" : "raw";

  const publicIdWithExt = extractPublicId(secureUrl);
  const lastDot = publicIdWithExt.lastIndexOf(".");
  const publicId = lastDot === -1 ? publicIdWithExt : publicIdWithExt.slice(0, lastDot);
  const format = lastDot === -1 ? "pdf" : publicIdWithExt.slice(lastDot + 1);

  return { publicId, format, resourceType, isPdf };
};

const buildSignedUrl = (
  secureUrl: string,
  attachment: boolean
): { signedUrl: string; isPdf: boolean } => {
  const { publicId, format, resourceType, isPdf } = resolvePublicIdAndFormat(secureUrl);

  const signedUrl = cloudinary.utils.private_download_url(publicId, format, {
    resource_type: resourceType,
    type: "upload",
    attachment,
  });

  return { signedUrl, isPdf };
};

const safeName = (downloadName: string): string => {
  const cleaned = downloadName.replace(/[^\w.\-() ]/g, "_").trim();
  return cleaned || "download";
};

export const streamCloudinaryFile = async (
  res: Response,
  secureUrl: string,
  downloadName: string
): Promise<void> => {
  if (!secureUrl) {
    res.status(404).json({ success: false, message: "File not available" });
    return;
  }

  const { signedUrl, isPdf } = buildSignedUrl(secureUrl, true);

  const upstream = await fetch(signedUrl);
  if (!upstream.ok || !upstream.body) {
    res.status(502).json({ success: false, message: "Failed to fetch file from storage" });
    return;
  }

  const contentType =
    upstream.headers.get("content-type") ||
    (isPdf ? "application/pdf" : "application/octet-stream");

  const name = safeName(downloadName);
  const buffer = Buffer.from(await upstream.arrayBuffer());

  res.setHeader("Content-Type", contentType);
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`
  );
  res.setHeader("Content-Length", String(buffer.length));
  res.end(buffer);
};

export const streamCloudinaryFileInline = async (
  res: Response,
  secureUrl: string,
  filename: string
): Promise<void> => {
  if (!secureUrl) {
    res.status(404).json({ success: false, message: "File not available" });
    return;
  }

  const { signedUrl, isPdf } = buildSignedUrl(secureUrl, false);

  const upstream = await fetch(signedUrl);
  if (!upstream.ok || !upstream.body) {
    res.status(502).json({ success: false, message: "Failed to fetch file from storage" });
    return;
  }

  const contentType =
    upstream.headers.get("content-type") ||
    (isPdf ? "application/pdf" : "application/octet-stream");

  const name = safeName(filename);
  const buffer = Buffer.from(await upstream.arrayBuffer());

  res.setHeader("Content-Type", contentType);
  res.setHeader(
    "Content-Disposition",
    `inline; filename="${name}"; filename*=UTF-8''${encodeURIComponent(name)}`
  );
  res.setHeader("Content-Length", String(buffer.length));
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.end(buffer);
};

export type { CloudinaryUploadResult, CloudinaryDeleteResult };