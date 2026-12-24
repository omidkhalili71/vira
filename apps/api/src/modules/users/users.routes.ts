import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { searchUsersController } from "./users.controller.js";

const router = Router();

router.use(authenticate);

router.get("/search", searchUsersController);

export default router;