import type { Request, Response } from "express";
import {
  QuoteActionError,
  cancelQuoteForUser,
  editDraftQuoteForUser,
  findQuoteDetailsForUser,
  removeQuoteForUser,
} from "../repositories/quote-actions.repository.js";

const validId = (value: unknown): value is string =>
  typeof value === "string" && /^[1-9]\d*$/.test(value);

function respondError(res: Response, error: unknown) {
  if (error instanceof QuoteActionError) {
    res.status(error.httpStatus).json({ message: error.message });
    return;
  }
  console.error("Quote management error:", error);
  res.status(500).json({ message: "Internal server error" });
}

function getAuthUser(res: Response): string | null {
  const userId = res.locals.userId;
  return typeof userId === "string" ? userId : null;
}

export const getQuoteDetails = async (req: Request, res: Response) => {
  const userId = getAuthUser(res);
  if (!userId) { res.status(401).json({ message: "Unauthorized" }); return; }
  if (!validId(req.params.id)) { res.status(400).json({ message: "Invalid quote ID" }); return; }
  try {
    const quote = await findQuoteDetailsForUser(userId, req.params.id);
    res.json({ quote });
  } catch (error) {
    respondError(res, error);
  }
};

export const updateQuote = async (req: Request, res: Response) => {
  const userId = getAuthUser(res);
  if (!userId) { res.status(401).json({ message: "Unauthorized" }); return; }
  if (!validId(req.params.id)) { res.status(400).json({ message: "Invalid quote ID" }); return; }

  const { clientId, items } = req.body ?? {};
  if (!validId(clientId) || !Array.isArray(items) || items.length < 1 || items.length > 50) {
    res.status(400).json({ message: "Invalid quote data" });
    return;
  }
  const validated: { serviceId: string; quantity: number; expectedUnitPrice: string }[] = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        !validId(item.serviceId) ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 || item.quantity > 10000 ||
        typeof item.expectedUnitPrice !== "string" ||
        !/^\d{1,10}\.\d{2}$/.test(item.expectedUnitPrice)) {
      res.status(400).json({ message: "Invalid quote item" });
      return;
    }
    validated.push({
      serviceId: item.serviceId,
      quantity: item.quantity,
      expectedUnitPrice: item.expectedUnitPrice,
    });
  }
  try {
    const quote = await editDraftQuoteForUser(userId, req.params.id, {
      clientId, items: validated,
    });
    res.json({ message: "Quote updated", quote });
  } catch (error) {
    respondError(res, error);
  }
};

export const cancelQuote = async (req: Request, res: Response) => {
  const userId = getAuthUser(res);
  if (!userId) { res.status(401).json({ message: "Unauthorized" }); return; }
  if (!validId(req.params.id)) { res.status(400).json({ message: "Invalid quote ID" }); return; }
  try {
    const quote = await cancelQuoteForUser(userId, req.params.id);
    res.json({ message: "Quote cancelled", quote });
  } catch (error) {
    respondError(res, error);
  }
};

export const deleteQuote = async (req: Request, res: Response) => {
  const userId = getAuthUser(res);
  if (!userId) { res.status(401).json({ message: "Unauthorized" }); return; }
  if (!validId(req.params.id)) { res.status(400).json({ message: "Invalid quote ID" }); return; }
  try {
    const result = await removeQuoteForUser(userId, req.params.id);
    res.json({ message: "Quote deleted from workspace", ...result });
  } catch (error) {
    respondError(res, error);
  }
};
