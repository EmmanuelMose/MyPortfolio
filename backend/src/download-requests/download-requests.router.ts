import { Router } from "express";
import {
  authenticate,
  authorize,
  authorizeDownloadApproval,
} from "../middleware/auth.middleware.js";
import {
  createDownloadRequestController,
  getAllDownloadRequestsController,
  getDownloadRequestByIdController,
  approveDownloadRequestController,
  rejectDownloadRequestController,
  downloadByTokenController,
  deleteDownloadRequestController,
  superAdminDirectDownloadController,
} from "./download-requests.controller.js";

const downloadRequestsRouter = Router();

downloadRequestsRouter.post("/", createDownloadRequestController);
downloadRequestsRouter.get("/download/:token", downloadByTokenController);

downloadRequestsRouter.get(
  "/direct",
  authenticate,
  authorize("super_admin"),
  superAdminDirectDownloadController
);

downloadRequestsRouter.get(
  "/",
  authenticate,
  authorize("super_admin", "admin"),
  getAllDownloadRequestsController
);
downloadRequestsRouter.get(
  "/:id",
  authenticate,
  authorize("super_admin", "admin"),
  getDownloadRequestByIdController
);

downloadRequestsRouter.patch(
  "/:id/approve",
  authenticate,
  authorizeDownloadApproval,
  approveDownloadRequestController
);
downloadRequestsRouter.patch(
  "/:id/reject",
  authenticate,
  authorizeDownloadApproval,
  rejectDownloadRequestController
);

downloadRequestsRouter.delete(
  "/:id",
  authenticate,
  authorize("super_admin"),
  deleteDownloadRequestController
);

export default downloadRequestsRouter;