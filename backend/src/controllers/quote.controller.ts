
import type { Request, Response } from "express";

import {
  createQuoteForUser,
  findQuotesByUserId,
} from "../repositories/quote.repository.js";

// Vérifier les identifiants PostgreSQL
const isValidId = (value: unknown): value is string => {
  return typeof value === "string" && /^[1-9]\d*$/.test(value);
};

// Vérifier une clé UUID v4
const isValidUUID = (value: unknown): value is string => {
  return (
    typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value
    )
  );
};

// POST /api/quotes
export const createQuote = async (
  req: Request,
  res: Response
) => {
  try {
    const userId = res.locals.userId;

    const {
      clientId,
      items,
      idempotencyKey,
    } = req.body ?? {};

    // 1. Vérifier l'authentification
    if (typeof userId !== "string") {
      res.status(500).json({
        message: "Authentication context missing",
      });
      return;
    }

    // 2. Vérifier les données du devis
    if (
      !isValidId(clientId) ||
      !Array.isArray(items) ||
      items.length === 0 ||
      items.length > 50 ||
      !isValidUUID(idempotencyKey)
    ) {
      res.status(400).json({
        message: "Invalid quote data or idempotency key",
      });
      return;
    }

    const validatedItems: {
      serviceId: string;
      quantity: number;
      expectedUnitPrice: string;
    }[] = [];

    // 3. Valider chaque prestation
    for (const item of items) {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
      ) {
        res.status(400).json({
          message: "Invalid quote item",
        });
        return;
      }

      const {
        serviceId,
        quantity,
        expectedUnitPrice,
      } = item;

      if (
        !isValidId(serviceId) ||
        typeof quantity !== "number" ||
        !Number.isSafeInteger(quantity) ||
        quantity < 1 ||
        quantity > 10000 ||
        typeof expectedUnitPrice !== "string" ||
        !/^\d{1,10}\.\d{2}$/.test(expectedUnitPrice)
      ) {
        res.status(400).json({
          message: "Invalid quote item",
        });
        return;
      }

      validatedItems.push({
        serviceId,
        quantity,
        expectedUnitPrice,
      });
    }

    // 4. Enregistrer ou retrouver un devis existant
    const quote = await createQuoteForUser(userId, {
      clientId,
      items: validatedItems,
      idempotencyKey,
    });

    // 201 = nouveau devis
    // 200 = confirmation déjà traitée
    res.status(quote.replayed ? 200 : 201).json({
      message: quote.replayed
        ? "Quote already exists"
        : "Quote created successfully",
      quote,
    });

  } catch (error) {
    if (error instanceof Error) {
      // Client ou prestation introuvable
      if (
        error.message === "Client not found" ||
        error.message === "Service not found"
      ) {
        res.status(404).json({
          message: error.message,
        });
        return;
      }

      // Prix modifié depuis la préparation
      if (error.message === "Price changed") {
        res.status(409).json({
          message:
            "Price changed. Please prepare the quote again.",
        });
        return;
      }

      // Même clé utilisée pour une demande différente
      if (error.message === "Idempotency key conflict") {
        res.status(409).json({
          message:
            "This confirmation key was already used for a different quote.",
        });
        return;
      }

      // Données incorrectes
      if (
        error.message === "Invalid quantity" ||
        error.message === "Invalid quote total" ||
        error.message === "Invalid service price"
      ) {
        res.status(400).json({
          message: error.message,
        });
        return;
      }
    }

    console.error("Create quote error:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
};

// GET /api/quotes
export const getQuotes = async (
  req: Request,
  res: Response
) => {
  try {
    const userId = res.locals.userId;

    if (typeof userId !== "string") {
      res.status(500).json({
        message: "Authentication context missing",
      });
      return;
    }

    const quotes = await findQuotesByUserId(userId);

    res.status(200).json({ quotes });

  } catch (error) {
    console.error("Get quotes error:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
};
