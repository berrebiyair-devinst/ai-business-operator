
import { Router } from "express";
import { getClients } from "../controllers/client.controller.js";
import { requireAuth } from "../middlewares/auth.middleware.js";


import { createClient, updateClient, archiveClient} from "../controllers/client.controller.js";


const router = Router();
router.get("/", requireAuth, getClients);
router.post("/", requireAuth, createClient);
router.patch("/:id", requireAuth, updateClient);
router.delete("/:id", requireAuth, archiveClient);
export default router;

