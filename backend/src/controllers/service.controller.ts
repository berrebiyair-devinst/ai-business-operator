
import type { Request, Response } from "express";
import {
  findServicesByUserId,
  createServiceForUser,
} from "../repositories/service.repository.js";

// Récupérer les prestations de l'utilisateur
export const getServices = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;

    if (typeof userId !== "string") {
      res.status(500).json({ message: "Authentication context missing" });
      return;
    }

    const services = await findServicesByUserId(userId);

    res.status(200).json({ services });
  } catch (error) {
    console.error("Get services error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Créer une prestation
export const createService = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;
    const { name, description, price } = req.body ?? {};

    if (typeof userId !== "string") {
      res.status(500).json({ message: "Authentication context missing" });
      return;
    }

    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 120 ||
      (description != null && typeof description !== "string") ||
      (typeof description === "string" && description.length > 1000) ||
      typeof price !== "string" ||
      !/^\d{1,10}(\.\d{1,2})?$/.test(price)
    ) {
      res.status(400).json({ message: "Invalid service data" });
      return;
    }

    const service = await createServiceForUser(userId, {
      name: name.trim(),
      description: description?.trim() || null,
      price,
    });

    res.status(201).json({
      message: "Service created successfully",
      service,
    });
  } catch (error) {
    console.error("Create service error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
