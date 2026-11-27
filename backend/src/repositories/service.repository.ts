
import { pool } from "../config/db.js";

type CreateServiceInput = {
  name: string;
  description?: string | null;
  price: string;
};

// Récupérer les prestations actives d'un utilisateur
export const findServicesByUserId = async (userId: string) => {
  const result = await pool.query(
    `SELECT id, name, description, price, is_active
     FROM services
     WHERE user_id = $1 AND is_active = TRUE
     ORDER BY id DESC`,
    [userId]
  );

  return result.rows;
};

// Créer une prestation pour un utilisateur
export const createServiceForUser = async (
  userId: string,
  data: CreateServiceInput
) => {
  const result = await pool.query(
    `INSERT INTO services (user_id, name, description, price)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, description, price, is_active`,
    [
      userId,
      data.name,
      data.description ?? null,
      data.price
    ]
  );

  return result.rows[0];
};
