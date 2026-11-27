import { Request, Response } from "express";
import {
  registerService,
  loginService,
  forgotPasswordService,
  verifyResetCodeService,
  resetPasswordService,
  getMeService,
  verifyAccountService,
} from "./auth.service.js";
import { AuthRequest } from "../middleware/auth.middleware.js";

export const registerController = async (req: Request, res: Response) => {
  try {
    const { email, password, firstName, middleName, lastName, phoneNumber } = req.body;

    if (!email || !password || !firstName || !lastName || !phoneNumber) {
      return res.status(400).json({
        success: false,
        message: "email, password, firstName, lastName, and phoneNumber are required",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address" });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
    }

    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
      return res.status(400).json({
        success: false,
        message: "Password must include uppercase, lowercase, and a number",
      });
    }

    const phoneRegex = /^[+\d][\d\s\-().]{6,}$/;
    if (!phoneRegex.test(phoneNumber)) {
      return res.status(400).json({ success: false, message: "Enter a valid phone number" });
    }

    const result = await registerService({
      email,
      password,
      firstName,
      middleName,
      lastName,
      phoneNumber,
      ipAddress: req.ip || "unknown",
    });

    res.status(201).json({
      success: true,
      data: result,
      message: "Registration received. Check your email for a verification code.",
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Registration failed" });
  }
};

export const verifyAccountController = async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;

    if (!email || !code) {
      return res.status(400).json({ success: false, message: "email and code are required" });
    }

    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, message: "Verification code must be 6 digits" });
    }

    await verifyAccountService(email, code);
    res.json({ success: true, message: "Account verified successfully. You can now sign in." });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Verification failed" });
  }
};

export const loginController = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "email and password are required" });
    }

    const data = await loginService(email, password, req.ip || "unknown");
    res.json({ success: true, ...data });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Login failed" });
  }
};

export const forgotPasswordController = async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: "email is required" });

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ success: false, message: "Enter a valid email address" });
    }

    await forgotPasswordService(email);
    res.json({ success: true, message: "Password reset code sent to your email" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to send reset code" });
  }
};

export const verifyResetCodeController = async (req: Request, res: Response) => {
  try {
    const { email, code } = req.body;
    if (!email || !code) {
      return res.status(400).json({ success: false, message: "email and code are required" });
    }
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ success: false, message: "Reset code must be 6 digits" });
    }

    await verifyResetCodeService(email, code);
    res.json({ success: true, message: "Code verified successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Invalid or expired code" });
  }
};

export const resetPasswordController = async (req: Request, res: Response) => {
  try {
    const { email, newPassword } = req.body;
    if (!email || !newPassword) {
      return res.status(400).json({ success: false, message: "email and newPassword are required" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ success: false, message: "Password must be at least 8 characters" });
    }
    if (!/[A-Z]/.test(newPassword) || !/[a-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: "Password must include uppercase, lowercase, and a number",
      });
    }

    await resetPasswordService(email, newPassword);
    res.json({ success: true, message: "Password reset successfully" });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to reset password" });
  }
};

export const getMeController = async (req: AuthRequest, res: Response) => {
  try {
    const id = req.user!.id;
    const admin = await getMeService(id);
    res.json({ success: true, data: admin });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to fetch profile" });
  }
};