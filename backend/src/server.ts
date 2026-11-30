
import express from "express";
import healthRouter from "./routes/health.routes.js";
import clientRouter from "./routes/client.routes.js";
import authRouter from "./routes/auth.routes.js";
import serviceRouter from "./routes/service.routes.js";
import quoteRouter from "./routes/quote.routes.js";
import aiRouter from "./routes/ai.routes.js";

const app = express();
const PORT = 3000;

app.use(express.json());

app.use("/api", healthRouter);
app.use("/api/clients", clientRouter);
app.use("/api/auth", authRouter);
app.use("/api/services", serviceRouter);
app.use("/api/quotes", quoteRouter);
app.use("/api/ai", aiRouter);

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
