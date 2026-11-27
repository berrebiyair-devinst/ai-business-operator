
import type { Request, Response } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import {
  findUserByEmail,
  createUser
} from "../repositories/auth.repository.js";

export const register = async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body ?? {};

    // 1. Vérifier les types des données
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      res.status(400).json({ message: "Invalid input" });
      return;
    }

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    // 2. Valider les données
    if (
      cleanName.length < 2 ||
      cleanName.length > 100 ||
      cleanEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
      password.length < 12 ||
      Buffer.byteLength(password, "utf8") > 72
    ) {
      res.status(400).json({ message: "Invalid registration data" });
      return;
    }

    // 3. Vérifier si l'email existe déjà
    const existingUser = await findUserByEmail(cleanEmail);

    if (existingUser) {
      res.status(409).json({ message: "Email already registered" });
      return;
    }

    // 4. Hacher le mot de passe
    const passwordHash = await bcrypt.hash(password, 12);

    // 5. Enregistrer l'utilisateur
    const user = await createUser(
      cleanName,
      cleanEmail,
      passwordHash
    );

    // 6. Répondre sans exposer le mot de passe
    res.status(201).json({
      message: "User registered successfully",
      user
    });

  } catch (error) {
   
    if (
      error !== null &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "23505"
    ) {
      res.status(409).json({ message: "Email already registered" });
      return;
    }

    console.error("Registration error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};



export const login = async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body ?? {};

    // 1. Valider les données reçues
    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      res.status(400).json({ message: "Email and password are required" });
      return;
    }

    // 2. Rechercher l'utilisateur
    const user = await findUserByEmail(email.trim().toLowerCase());

    // 3. Vérifier le mot de passe
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      res.status(401).json({ message: "Invalid credentials" });
      return;
    }

    // 4. Récupérer notre clé secrète
    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      console.error("JWT_SECRET is missing");
      res.status(500).json({ message: "Server configuration error" });
      return;
    }

    // 5. Générer un JWT
    const token = jwt.sign({}, jwtSecret, {
      subject: String(user.id),
      expiresIn: "1h"
    });

    // 6. Répondre au frontend
    res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email
      }
    });

  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
