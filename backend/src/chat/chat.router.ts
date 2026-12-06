import { Router } from "express";
import { authenticate, authorize } from "../middleware/auth.middleware.js";
import {
  listChatUsersController,
  startConversationController,
  listConversationsController,
  listAllAdminConversationsController,
  listMessagesController,
  markReadController,
  editMessageController,
  deleteConversationController,
} from "./chat.controller.js";

const chatRouter = Router();

chatRouter.get("/users", authenticate, authorize("super_admin", "admin"), listChatUsersController);
chatRouter.get("/conversations", authenticate, authorize("super_admin", "admin"), listConversationsController);
chatRouter.get("/conversations/all", authenticate, authorize("super_admin"), listAllAdminConversationsController);
chatRouter.post("/conversations/with/:userId", authenticate, authorize("super_admin", "admin"), startConversationController);
chatRouter.get("/conversations/:id/messages", authenticate, authorize("super_admin", "admin"), listMessagesController);
chatRouter.post("/conversations/:id/read", authenticate, authorize("super_admin", "admin"), markReadController);
chatRouter.patch("/messages/:messageId", authenticate, authorize("super_admin", "admin"), editMessageController);
chatRouter.delete("/conversations/:id", authenticate, authorize("super_admin"), deleteConversationController);

export default chatRouter;