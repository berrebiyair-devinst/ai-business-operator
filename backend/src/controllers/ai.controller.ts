import type { Request, Response } from "express";
import { generateQuotePreview } from "../services/ai-quote.service.js";

export type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

export const prepareAiQuote = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;
    const { message, history = [] } = req.body ?? {};

    if (typeof userId !== "string") {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 1000
    ) {
      res.status(400).json({ message: "Invalid message" });
      return;
    }

    // Browser-supplied history is untrusted. Bound its size and structure.
    if (
      !Array.isArray(history) ||
      history.length > 10 ||
      history.length % 2 !== 0 ||
      !history.every((turn: unknown, index: number) => {
        if (!turn || typeof turn !== "object") return false;
        const item = turn as Record<string, unknown>;
        return (
          item.role === (index % 2 === 0 ? "user" : "assistant") &&
          typeof item.content === "string" &&
          item.content.trim().length > 0 &&
          item.content.length <= 1000
        );
      })
    ) {
      res.status(400).json({ message: "Invalid conversation history" });
      return;
    }

    const result = await generateQuotePreview(
      userId,
      message.trim(),
      history as ChatTurn[]
    );

    res.status(200).json(result);
  } catch (error) {
    console.error("AI quote error:", error);
    res.status(502).json({ message: "AI service unavailable" });
  }
};
