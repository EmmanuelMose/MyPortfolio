import jwt from "jsonwebtoken";
import db from "../Drizzle/db.js";
import { registeredAdmins } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";

const JWT_SECRET = process.env.JWT_SECRET!;

export type SocketUser = {
  id: number;
  email: string;
  role: "super_admin" | "admin";
  firstName: string;
  lastName: string;
};

export const socketAuthMiddleware = async (socket: any, next: (err?: Error) => void) => {
  try {
    const token =
      socket.handshake?.auth?.token ||
      (typeof socket.handshake?.headers?.authorization === "string" &&
        socket.handshake.headers.authorization.startsWith("Bearer ") &&
        socket.handshake.headers.authorization.slice(7));

    if (!token) {
      return next(new Error("No token provided"));
    }

    let decoded: any;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch {
      return next(new Error("Invalid or expired token"));
    }

    if (decoded.purpose === "totp_pending") {
      return next(new Error("TOTP verification required"));
    }

    if (decoded.id === 0) {
      if (!process.env.SUPER_ADMIN_EMAIL || decoded.email !== process.env.SUPER_ADMIN_EMAIL) {
        return next(new Error("Invalid token"));
      }
      if (process.env.SUPER_ADMIN_TOTP_ENABLED === "true" && !decoded.totpVerified) {
        return next(new Error("TOTP verification required"));
      }
      socket.user = {
        id: 0,
        email: process.env.SUPER_ADMIN_EMAIL,
        role: "super_admin",
        firstName: process.env.SUPER_ADMIN_FIRST_NAME || "Super",
        lastName: process.env.SUPER_ADMIN_LAST_NAME || "Admin",
      } as SocketUser;
      return next();
    }

    const admin = await db.query.registeredAdmins.findFirst({
      where: eq(registeredAdmins.id, decoded.id),
    });

    if (!admin) return next(new Error("Admin no longer exists"));
    if (!admin.isActive) return next(new Error("Account is deactivated"));

    socket.user = {
      id: admin.id,
      email: admin.email,
      role: admin.role,
      firstName: admin.firstName,
      lastName: admin.lastName,
    } as SocketUser;

    next();
  } catch {
    next(new Error("Authentication failed"));
  }
};