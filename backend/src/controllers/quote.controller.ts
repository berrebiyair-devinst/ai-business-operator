
import type { Request, Response } from "express";
import { createQuoteForUser } from "../repositories/quote.repository.js";
import { findQuotesByUserId } from "../repositories/quote.repository.js";
const isValidId = (value: unknown): value is string => {
  return typeof value === "string" && /^[1-9]\d*$/.test(value);
};

export const createQuote = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;
    const { clientId, items } = req.body ?? {};

    // 1. Vérifier l'authentification
    if (typeof userId !== "string") {
      res.status(500).json({ message: "Authentication context missing" });
      return;
    }

    // 2. Vérifier le client et les lignes du devis
    if (
      !isValidId(clientId) ||
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50
    ) {
      res.status(400).json({ message: "Invalid quote data" });
      return;
    }

    const validatedItems: {
      serviceId: string;
      quantity: number;
    }[] = [];

    for (const item of items) {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        res.status(400).json({ message: "Invalid quote item" });
        return;
      }

      const { serviceId, quantity } = item;

      if (
        !isValidId(serviceId) ||
        typeof quantity !== "number" ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > 10000
      ) {
        res.status(400).json({ message: "Invalid quote item" });
        return;
      }

      validatedItems.push({ serviceId, quantity });
    }

    // 3. Créer le devis dans PostgreSQL
    const quote = await createQuoteForUser(userId, {
      clientId,
      items: validatedItems,
    });

    // 4. Renvoyer le devis créé
    res.status(201).json({
      message: "Quote created successfully",
      quote,
    });

  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message === "Client not found" ||
        error.message === "Service not found"
      ) {
        res.status(404).json({ message: error.message });
        return;
      }

      if (
        error.message === "Invalid quantity" ||
        error.message === "Invalid quote total"
      ) {
        res.status(400).json({ message: error.message });
        return;
      }
    }

    console.error("Create quote error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getQuotes = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;

    if (typeof userId !== "string") {
      res.status(500).json({
        message: "Authentication context missing"
      });
      return;
    }

    const quotes = await findQuotesByUserId(userId);

    res.status(200).json({ quotes });

  } catch (error) {
    console.error("Get quotes error:", error);

    res.status(500).json({
      message: "Internal server error"
    });
  }
};
