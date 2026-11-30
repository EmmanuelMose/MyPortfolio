import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import db from "../Drizzle/db.js";
import { registeredAdmins } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";

const JWT_SECRET = process.env.JWT_SECRET!;

export interface AuthRequest extends Request {
  user?: {
    id: number;
    email: string;
    role: "super_admin" | "admin";
    canApproveDownloads: boolean;
  };
}

export const authenticate = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "No token provided" });
    }

    const token = authHeader.split(" ")[1];

    try {
      const decoded = jwt.verify(token, JWT_SECRET) as {
        id: number;
        email: string;
        role: "super_admin" | "admin";
      };

      if (decoded.id === 0) {
        if (!process.env.SUPER_ADMIN_EMAIL || decoded.email !== process.env.SUPER_ADMIN_EMAIL) {
          return res.status(401).json({ success: false, message: "Invalid or expired token" });
        }
        req.user = {
          id: 0,
          email: process.env.SUPER_ADMIN_EMAIL,
          role: "super_admin",
          canApproveDownloads: true,
        };
        return next();
      }

      const admin = await db.query.registeredAdmins.findFirst({
        where: eq(registeredAdmins.id, decoded.id),
      });

      if (!admin) {
        return res.status(401).json({ success: false, message: "Admin account no longer exists" });
      }

      if (!admin.isActive) {
        return res.status(403).json({ success: false, message: "Admin account has been deactivated" });
      }

      req.user = {
        id: admin.id,
        email: admin.email,
        role: admin.role,
        canApproveDownloads: admin.canApproveDownloads,
      };

      next();
    } catch (jwtError: any) {
      if (jwtError.name === "TokenExpiredError") {
        return res.status(401).json({ success: false, message: "Session expired. Please sign in again.", code: "SESSION_EXPIRED" });
      }
      return res.status(401).json({ success: false, message: "Invalid or expired token" });
    }
  } catch (error) {
    return res.status(401).json({ success: false, message: "Authentication failed" });
  }
};

export const authorize = (...allowedRoles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Unauthorized" });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Forbidden: Insufficient permissions" });
    }
    next();
  };
};

export const authorizeDownloadApproval = (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
  if (req.user.role === "super_admin" || req.user.canApproveDownloads) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "You do not have permission to approve or reject downloads",
  });
};