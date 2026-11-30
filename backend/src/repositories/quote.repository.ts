
import { pool } from "../config/db.js";

type QuoteItemInput = {
  serviceId: string;
  quantity: number;
};

type CreateQuoteInput = {
  clientId: string;
  items: QuoteItemInput[];
};

export const createQuoteForUser = async (
  userId: string,
  data: CreateQuoteInput
) => {
  const db = await pool.connect();

  try {
    await db.query("BEGIN");

    // Vérifier que le client appartient à l'utilisateur
    const clientResult = await db.query(
      `SELECT id FROM clients
       WHERE id = $1 AND user_id = $2
       AND is_archived = FALSE`,
      [data.clientId, userId]
    );

    if (clientResult.rows.length === 0) {
      throw new Error("Client not found");
    }

    const quoteItems = [];
    let totalCents = 0n;

    // Récupérer les prestations et calculer le total
    for (const item of data.items) {
      if (!Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > 10000) {
        throw new Error("Invalid quantity");
      }

      const serviceResult = await db.query(
        `SELECT id, name, price FROM services
         WHERE id = $1 AND user_id = $2
         AND is_active = TRUE`,
        [item.serviceId, userId]
      );

      const service = serviceResult.rows[0];

      if (!service) {
        throw new Error("Service not found");
      }

      // PostgreSQL NUMERIC(12,2) retourne un prix comme "2500.00"
      const [whole, fraction] = String(service.price).split(".");
      const unitCents = BigInt(whole) * 100n + BigInt(fraction);

      totalCents += unitCents * BigInt(item.quantity);

      quoteItems.push({
        serviceId: service.id,
        serviceName: service.name,
        quantity: item.quantity,
        unitPrice: service.price
      });
    }

    if (quoteItems.length === 0 ||
        totalCents > 999999999999n) {
      throw new Error("Invalid quote total");
    }

    // Convertir les centimes en montant décimal précis
    const totalPrice =
      `${totalCents / 100n}.${String(totalCents % 100n).padStart(2, "0")}`;

    // Créer le devis
    const quoteResult = await db.query(
      `INSERT INTO quotes (user_id, client_id, total_price)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [userId, data.clientId, totalPrice]
    );

    const quote = quoteResult.rows[0];
    const savedItems = [];

    // Enregistrer chaque ligne du devis
    for (const item of quoteItems) {
      const result = await db.query(
        `INSERT INTO quote_items
         (quote_id, service_id, service_name, quantity, unit_price)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          quote.id,
          item.serviceId,
          item.serviceName,
          item.quantity,
          item.unitPrice
        ]
      );

      savedItems.push(result.rows[0]);
    }

    await db.query("COMMIT");

    return { ...quote, items: savedItems };

  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
};


export const findQuotesByUserId = async (userId: string) => {
  const result = await pool.query(
    `SELECT
       q.id,
       q.client_id,
       c.name AS client_name,
       q.status,
       q.total_price,
       q.created_at
     FROM quotes q
     JOIN clients c ON c.id = q.client_id
     WHERE q.user_id = $1
       AND c.user_id = $1
     ORDER BY q.created_at DESC, q.id DESC
     LIMIT 50`,
    [userId]
  );

  return result.rows;
};
