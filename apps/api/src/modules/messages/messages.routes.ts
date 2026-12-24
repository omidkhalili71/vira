import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";

import {
  createMessage,
  listMessages,
  updateMessage,
  removeMessage,
} from "./messages.controller.js";

const router = Router({ mergeParams: true });

router.use(authenticate);

router.get("/", listMessages);
router.post("/", createMessage);

router.patch("/:messageId", updateMessage);
router.delete("/:messageId", removeMessage);

export default router;