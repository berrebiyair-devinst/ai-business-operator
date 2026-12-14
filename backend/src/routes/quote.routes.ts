
import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { createQuote, getQuotes } from "../controllers/quote.controller.js";



import { getQuoteDetails, updateQuote, cancelQuote, deleteQuote } from "../controllers/quote-actions.controller.js";
const router = Router();

router.post("/", requireAuth, createQuote);
router.get("/", requireAuth, getQuotes);
router.get("/:id", requireAuth, getQuoteDetails);
router.patch("/:id", requireAuth, updateQuote);
router.post("/:id/cancel", requireAuth, cancelQuote);
router.delete("/:id", requireAuth, deleteQuote);
export default router;
