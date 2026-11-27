
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";

import {
  getServices,
  createService,
} from "../controllers/service.controller.js";

const router = Router();

router.get("/", requireAuth, getServices);
router.post("/", requireAuth, createService);

export default router;
