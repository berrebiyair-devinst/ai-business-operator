
import express from "express";
import healthRouter from "./routes/health.routes.js";
import clientRouter from "./routes/client.routes.js";
import authRouter from "./routes/auth.routes.js";
import serviceRouter from "./routes/service.routes.js";

const app = express();
const PORT = 3000;

app.use(express.json());

app.use("/api", healthRouter);
app.use("/api/clients", clientRouter);
app.use("/api/auth", authRouter);
app.use("/api/services", serviceRouter);


app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
