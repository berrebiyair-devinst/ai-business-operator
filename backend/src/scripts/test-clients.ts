
import { pool } from "../config/db.js";
import { findClientsByUserId } from "../repositories/client.repository.js";

try {
  const clients = await findClientsByUserId("1");

  console.log("Clients retrieved:", clients);
} catch (error) {
  console.error("Error retrieving clients:", error);
} finally {
  await pool.end();
}
