
import { pool } from "../config/db.js";

export const findClientsByUserId = async (userId: string) => {
  const result = await pool.query(
    "SELECT id, name, email, company FROM clients WHERE user_id = $1 AND is_archived = FALSE",
    [userId]
  );

  return result.rows;
};


type CreateClientInput = {
  name: string;
  email?: string | null;
  phone?: string | null;
  company?: string | null;
};

export const createClientForUser = async (
  userId: string,
  data: CreateClientInput
) => {
  const result = await pool.query(
    `INSERT INTO clients (user_id, name, email, phone, company)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      userId,
      data.name,
      data.email ?? null,
      data.phone ?? null,
      data.company ?? null
    ]
  );

  return result.rows[0];
};

export const updateClientNameForUser = async (
  userId: string,
  clientId: string,
  name: string
) => {
  const result = await pool.query(
    `UPDATE clients
     SET name = $1
     WHERE id = $2
       AND user_id = $3
       AND is_archived = FALSE
     RETURNING *`,
    [name, clientId, userId]
  );

  return result.rows[0] ?? null;
};


export const archiveClientForUser = async (
  userId: string,
  clientId: string
) => {
  const result = await pool.query(
    `UPDATE clients
     SET is_archived = TRUE
     WHERE id = $1
       AND user_id = $2
       AND is_archived = FALSE
     RETURNING id, name, is_archived`,
    [clientId, userId]
  );

  return result.rows[0] ?? null;
};
