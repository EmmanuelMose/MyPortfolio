import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import {
  listAdminsController,
  getAdminByIdController,
  inviteAdminController,
  updateAdminController,
  toggleAdminPermissionController,
  toggleAdminActiveController,
  deleteAdminController,
  deleteInviteController,
  resendVerificationController,
} from "./admins.controller.js";

const adminsRouter = Router();

adminsRouter.get("/", authenticate, authorize("super_admin"), listAdminsController);
adminsRouter.post("/invite", authenticate, authorize("super_admin"), inviteAdminController);
adminsRouter.post("/resend-verification", authenticate, authorize("super_admin"), resendVerificationController);
adminsRouter.get("/:id", authenticate, authorize("super_admin"), getAdminByIdController);
adminsRouter.put("/:id", authenticate, authorize("super_admin"), updateAdminController);
adminsRouter.patch("/:id/permissions", authenticate, authorize("super_admin"), toggleAdminPermissionController);
adminsRouter.patch("/:id/status", authenticate, authorize("super_admin"), toggleAdminActiveController);
adminsRouter.delete("/invite/:id", authenticate, authorize("super_admin"), deleteInviteController);
adminsRouter.delete("/:id", authenticate, authorize("super_admin"), deleteAdminController);

export default adminsRouter;