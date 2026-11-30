
import type { Request, Response } from "express";
import { generateQuotePreview } from "../services/ai-quote.service.js";

export const prepareAiQuote = async (
  req: Request,
  res: Response
) => {
  try {
    // Identifiant récupéré depuis le JWT vérifié
    const userId = res.locals.userId;
    const { message } = req.body ?? {};

    if (typeof userId !== "string") {
      res.status(401).json({
        message: "Unauthorized",
      });
      return;
    }

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 1000
    ) {
      res.status(400).json({
        message: "Invalid message",
      });
      return;
    }

    const result = await generateQuotePreview(
      userId,
      message.trim()
    );

    res.status(200).json(result);

  } catch (error) {
    console.error("AI quote error:", error);

    res.status(502).json({
      message: "AI service unavailable",
    });
  }
};
