import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import {
  listChatUsersController,
  listChatUsersForVisitorController,
  requestVisitorOtpController,
  verifyVisitorOtpController,
  setVisitorUsernameController,
  getVisitorMeController,
  startConversationController,
  startVisitorConversationController,
  listConversationsController,
  listVisitorConversationsController,
  listAllAdminConversationsController,
  listMessagesController,
  listVisitorMessagesController,
  markReadController,
  markVisitorReadController,
  editMessageController,
  deleteConversationController,
} from "./chat.controller.js";

const chatRouter = Router();

chatRouter.post("/visitor/request-code", requestVisitorOtpController);
chatRouter.post("/visitor/verify-code", verifyVisitorOtpController);
chatRouter.post("/visitor/username", setVisitorUsernameController);
chatRouter.get("/visitor/me", getVisitorMeController);
chatRouter.get("/visitor/admins", listChatUsersForVisitorController);
chatRouter.get("/visitor/conversations", listVisitorConversationsController);
chatRouter.post("/visitor/conversations/with/:adminId", startVisitorConversationController);
chatRouter.get("/visitor/conversations/:id/messages", listVisitorMessagesController);
chatRouter.post("/visitor/conversations/:id/read", markVisitorReadController);

chatRouter.get("/users", authenticate, authorize("super_admin", "admin"), listChatUsersController);
chatRouter.get("/conversations", authenticate, authorize("super_admin", "admin"), listConversationsController);
chatRouter.get("/conversations/all", authenticate, authorize("super_admin"), listAllAdminConversationsController);
chatRouter.post("/conversations/with/:userId", authenticate, authorize("super_admin", "admin"), startConversationController);
chatRouter.get("/conversations/:id/messages", authenticate, authorize("super_admin", "admin"), listMessagesController);
chatRouter.post("/conversations/:id/read", authenticate, authorize("super_admin", "admin"), markReadController);
chatRouter.patch("/messages/:messageId", authenticate, authorize("super_admin", "admin"), editMessageController);
chatRouter.delete("/conversations/:id", authenticate, authorize("super_admin"), deleteConversationController);

export default chatRouter;