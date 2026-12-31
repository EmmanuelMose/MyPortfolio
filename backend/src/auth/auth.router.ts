import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  registerController,
  loginController,
  loginTotpOnlyController,
  verifyTotpController,
  setupTotpController,
  verifyTotpSetupController,
  forgotPasswordController,
  verifyResetCodeController,
  resetPasswordController,
  getMeController,
  verifyAccountController,
} from "./auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const authRouter = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts. Try again later." },
});

const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many attempts. Try again later." },
});

authRouter.post("/register", registerController);
authRouter.post("/verify-account", verifyAccountController);
authRouter.post("/login", loginLimiter, loginController);
authRouter.post("/login-totp-only", loginLimiter, loginTotpOnlyController);
authRouter.post("/verify-totp", loginLimiter, verifyTotpController);
authRouter.post("/totp/setup", authenticate, setupTotpController);
authRouter.post("/totp/verify-setup", authenticate, verifyTotpSetupController);
authRouter.post("/forgot-password", otpLimiter, forgotPasswordController);
authRouter.post("/verify-reset-code", otpLimiter, verifyResetCodeController);
authRouter.post("/reset-password", resetPasswordController);
authRouter.get("/me", authenticate, getMeController);

export default authRouter;