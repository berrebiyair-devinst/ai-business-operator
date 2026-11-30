
import { Router } from "express";
import { prepareAiQuote } from "../controllers/ai.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";

const router = Router();

router.post("/prepare-quote", requireAuth, prepareAiQuote);

export default router;
