
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";

import healthRouter from "./routes/health.routes.js";
import clientRouter from "./routes/client.routes.js";
import authRouter from "./routes/auth.routes.js";
import serviceRouter from "./routes/service.routes.js";
import quoteRouter from "./routes/quote.routes.js";
import aiRouter from "./routes/ai.routes.js";

const app = express();

const PORT = Number(process.env.PORT || 3000);

app.use(express.json());

// API routes
app.use("/api", healthRouter);
app.use("/api/clients", clientRouter);
app.use("/api/auth", authRouter);
app.use("/api/services", serviceRouter);
app.use("/api/quotes", quoteRouter);
app.use("/api/ai", aiRouter);

// Production React frontend
const frontendDist = fileURLToPath(
  new URL("../../frontend/dist/", import.meta.url)
);

app.use(express.static(frontendDist));

// React fallback for browser navigation
app.use((req, res, next) => {
  if (
    req.method !== "GET" ||
    req.path === "/api" ||
    req.path.startsWith("/api/")
  ) {
    next();
    return;
  }

  res.sendFile(
    path.join(frontendDist, "index.html"),
    (error) => {
      if (error) next(error);
    }
  );
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port ${PORT}`);
});
