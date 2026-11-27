
import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export const requireAuth = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  const token = authHeader.slice(7);
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    res.status(500).json({ message: "Server configuration error" });
    return;
  }

  try {
    const decoded = jwt.verify(token, secret, {
      algorithms: ["HS256"]
    });

    if (typeof decoded === "string" || typeof decoded.sub !== "string") {
      res.status(401).json({ message: "Invalid token" });
      return;
    }

    res.locals.userId = decoded.sub;

    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};
