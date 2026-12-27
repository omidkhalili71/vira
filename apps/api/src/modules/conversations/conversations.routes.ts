import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import {
  addGroupMemberController,
  createDirect,
  createGroup,
  getConversations,
  hideDirectConversationController,
  leaveGroupController,
  removeGroupMemberController,
  transferOwnershipController,
} from "./conversations.controller.js";

const router = Router();

router.use(authenticate);

router.get("/", getConversations);
router.post("/direct", createDirect);
router.post("/group", createGroup);
router.post("/:conversationId/members", addGroupMemberController);
router.delete("/:conversationId/members", removeGroupMemberController);
router.delete("/:conversationId/leave", leaveGroupController);
router.patch("/:conversationId/ownership", transferOwnershipController);
router.delete("/:conversationId", hideDirectConversationController);

export default router;
