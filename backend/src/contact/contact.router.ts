import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import {
  createContactController,
  getAllContactsController,
  getContactByIdController,
  updateContactStatusController,
  deleteContactController,
  getContactThreadController,
  replyToContactController,
  deleteContactMessageController,
} from "./contact.controller.js";

const contactRouter = Router();

contactRouter.post("/", createContactController);

contactRouter.get("/", authenticate, authorize("super_admin", "admin"), getAllContactsController);
contactRouter.get("/:id", authenticate, authorize("super_admin", "admin"), getContactByIdController);
contactRouter.get("/:id/thread", authenticate, authorize("super_admin", "admin"), getContactThreadController);
contactRouter.post("/:id/reply", authenticate, authorize("super_admin", "admin"), replyToContactController);
contactRouter.patch("/:id/status", authenticate, authorize("super_admin", "admin"), updateContactStatusController);
contactRouter.delete("/:id", authenticate, authorize("super_admin"), deleteContactController);
contactRouter.delete(
  "/messages/:messageId",
  authenticate,
  authorize("super_admin"),
  deleteContactMessageController
);

export default contactRouter;