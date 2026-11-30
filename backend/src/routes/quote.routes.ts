
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { createQuote, getQuotes } from "../controllers/quote.controller.js";



const router = Router();

router.post("/", requireAuth, createQuote);
router.get("/", requireAuth, getQuotes);

export default router;
