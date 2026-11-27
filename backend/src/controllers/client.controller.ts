
import type { Request, Response } from "express";
import { findClientsByUserId } from "../repositories/client.repository.js";
import { createClientForUser } from "../repositories/client.repository.js";
import {updateClientNameForUser} from "../repositories/client.repository.js";
import {archiveClientForUser} from "../repositories/client.repository.js";

export const getClients = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;

    if (typeof userId !== "string") {
      res.status(500).json({ message: "Authentication context missing" });
      return;
    }

    const clients = await findClientsByUserId(userId);

    res.status(200).json({ clients });

  } catch (error) {
    console.error("Error fetching clients:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const createClient = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;
    const { name, email, phone, company } = req.body ?? {};

    if (typeof userId !== "string") {
      res.status(500).json({ message: "Authentication context missing" });
      return;
    }

    // Validation des informations
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 120 ||
      [email, phone, company].some(
        value => value != null && typeof value !== "string"
      )
    ) {
      res.status(400).json({ message: "Invalid client data" });
      return;
    }

    const cleanEmail = email?.trim() || null;
    const cleanPhone = phone?.trim() || null;
    const cleanCompany = company?.trim() || null;

    if (
      (cleanEmail && (
        cleanEmail.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)
      )) ||
      (cleanPhone && cleanPhone.length > 40) ||
      (cleanCompany && cleanCompany.length > 150)
    ) {
      res.status(400).json({ message: "Invalid client data" });
      return;
    }

    const client = await createClientForUser(userId, {
      name: name.trim(),
      email: cleanEmail,
      phone: cleanPhone,
      company: cleanCompany
    });

    res.status(201).json({
      message: "Client created successfully",
      client
    });

  } catch (error) {
    console.error("Create client error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};


export const updateClient = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;
    const clientId = req.params.id;
    const { name } = req.body ?? {};

    if (typeof userId !== "string") {
      res.status(500).json({ message: "Authentication context missing" });
      return;
    }

    if (
      typeof clientId !== "string" ||
      !/^[1-9]\d*$/.test(clientId) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 120
    ) {
      res.status(400).json({ message: "Invalid client data" });
      return;
    }

    const client = await updateClientNameForUser(
      userId,
      clientId,
      name.trim()
    );

    if (!client) {
      res.status(404).json({ message: "Client not found" });
      return;
    }

    res.status(200).json({
      message: "Client updated successfully",
      client
    });

  } catch (error) {
    console.error("Update client error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};


export const archiveClient = async (req: Request, res: Response) => {
  try {
    const userId = res.locals.userId;
    const clientId = req.params.id;

    if (typeof userId !== "string") {
      res.status(500).json({ message: "Authentication context missing" });
      return;
    }

    if (
      typeof clientId !== "string" ||
      !/^[1-9]\d*$/.test(clientId)
    ) {
      res.status(400).json({ message: "Invalid client ID" });
      return;
    }

    const client = await archiveClientForUser(userId, clientId);

    if (!client) {
      res.status(404).json({ message: "Client not found" });
      return;
    }

    res.status(200).json({
      message: "Client archived successfully",
      client
    });
  } catch (error) {
    console.error("Archive client error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
