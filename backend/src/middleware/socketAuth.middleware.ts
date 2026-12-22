import jwt from "jsonwebtoken";
import db from "../Drizzle/db.js";
import { registeredAdmins, visitors } from "../Drizzle/schema.js";
import { eq } from "drizzle-orm";

const JWT_SECRET = process.env.JWT_SECRET!;

export type SocketUser = {
  id: number;
  email?: string;
  role: "super_admin" | "admin" | "visitor";
  firstName?: string;
  lastName?: string;
  username?: string;
};

export const socketAuthMiddleware = async (
  socket: any,
  next: (err?: Error) => void
) => {
  try {
    const rawToken =
      socket.handshake?.auth?.visitorToken ||
      socket.handshake?.auth?.token ||
      (typeof socket.handshake?.headers?.authorization === "string" &&
      socket.handshake.headers.authorization.startsWith("Bearer ")
        ? socket.handshake.headers.authorization.slice(7)
        : "");

    if (!rawToken) return next(new Error("No token provided"));

    let jwtPayload: any = null;
    try {
      jwtPayload = jwt.verify(rawToken, JWT_SECRET);
    } catch {
      jwtPayload = null;
    }

    if (jwtPayload) {
      if (jwtPayload.purpose === "totp_pending") {
        return next(new Error("TOTP verification required"));
      }

      if (jwtPayload.id === 0) {
        if (
          !process.env.SUPER_ADMIN_EMAIL ||
          jwtPayload.email !== process.env.SUPER_ADMIN_EMAIL
        ) {
          return next(new Error("Invalid token"));
        }
        if (process.env.SUPER_ADMIN_TOTP_ENABLED === "true" && !jwtPayload.totpVerified) {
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
        where: eq(registeredAdmins.id, jwtPayload.id),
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
      return next();
    }

    const visitor = await db.query.visitors.findFirst({
      where: eq(visitors.visitorToken, rawToken),
    });
    if (!visitor) return next(new Error("Invalid visitor token"));

    socket.user = {
      id: visitor.id,
      email: visitor.email,
      role: "visitor",
      username: visitor.username || visitor.email,
    } as SocketUser;

    await db
      .update(visitors)
      .set({ lastSeenAt: new Date() })
      .where(eq(visitors.id, visitor.id));

    next();
  } catch {
    next(new Error("Authentication failed"));
  }
};