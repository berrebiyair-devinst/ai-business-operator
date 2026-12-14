
import { createHash } from "node:crypto";
import { pool } from "../config/db.js";

type QuoteItemInput = {
  serviceId: string;
  quantity: number;
  expectedUnitPrice: string;
};

type CreateQuoteInput = {
  clientId: string;
  items: QuoteItemInput[];
  idempotencyKey: string;
};

export const createQuoteForUser = async (
  userId: string,
  data: CreateQuoteInput
) => {
  const db = await pool.connect();

  // Empreinte de la demande : permet de détecter
  // si une même clé est utilisée avec d'autres données.
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        clientId: data.clientId,
        items: data.items.map((item) => ({
          serviceId: item.serviceId,
          quantity: item.quantity,
          expectedUnitPrice: item.expectedUnitPrice,
        })),
      })
    )
    .digest("hex");

  try {
    await db.query("BEGIN");

    // Empêcher deux requêtes simultanées avec la même clé
    // de créer deux devis.
    await db.query(
      `SELECT pg_advisory_xact_lock(
        hashtextextended($1::text, 0)
      )`,
      [`quote:${userId}:${data.idempotencyKey}`]
    );

    // 1. Rechercher une confirmation déjà effectuée
    const existingResult = await db.query(
      `SELECT *
       FROM quotes
       WHERE user_id = $1
         AND idempotency_key = $2`,
      [userId, data.idempotencyKey]
    );

    const existingQuote = existingResult.rows[0];

    if (existingQuote) {
      // Même clé, mais contenu différent : conflit
      if (existingQuote.request_fingerprint !== fingerprint) {
        throw new Error("Idempotency key conflict");
      }

      // Même demande : récupérer les lignes du devis existant
      const existingItems = await db.query(
        `SELECT *
         FROM quote_items
         WHERE quote_id = $1
         ORDER BY id`,
        [existingQuote.id]
      );

      await db.query("COMMIT");

      return {
        ...existingQuote,
        items: existingItems.rows,
        replayed: true,
      };
    }

    // 2. Vérifier que le client appartient à l'utilisateur
    const clientResult = await db.query(
      `SELECT id
       FROM clients
       WHERE id = $1
         AND user_id = $2
         AND is_archived = FALSE`,
      [data.clientId, userId]
    );

    if (clientResult.rows.length === 0) {
      throw new Error("Client not found");
    }

    const quoteItems = [];
    let totalCents = 0n;

    // 3. Vérifier les prestations et calculer le total
    for (const item of data.items) {
      if (
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 10000
      ) {
        throw new Error("Invalid quantity");
      }

      const serviceResult = await db.query(
        `SELECT id, name, price
         FROM services
         WHERE id = $1
           AND user_id = $2
           AND is_active = TRUE
         FOR SHARE`,
        [item.serviceId, userId]
      );

      const service = serviceResult.rows[0];

      if (!service) {
        throw new Error("Service not found");
      }

      // Vérifier que le prix accepté n'a pas changé
      if (
        String(service.price) !== item.expectedUnitPrice
      ) {
        throw new Error("Price changed");
      }

      // Convertir le prix PostgreSQL en centimes
      const price = String(service.price);

      if (!/^\d{1,10}\.\d{2}$/.test(price)) {
        throw new Error("Invalid service price");
      }

      const [whole, fraction] = price.split(".");

      const unitCents =
        BigInt(whole) * 100n + BigInt(fraction);

      totalCents += unitCents * BigInt(item.quantity);

      quoteItems.push({
        serviceId: service.id,
        serviceName: service.name,
        quantity: item.quantity,
        unitPrice: price,
      });
    }

    if (
      quoteItems.length === 0 ||
      totalCents > 999999999999n
    ) {
      throw new Error("Invalid quote total");
    }

    const totalPrice =
      `${totalCents / 100n}.` +
      `${String(totalCents % 100n).padStart(2, "0")}`;

    // 4. Enregistrer le devis avec sa clé d'idempotence
    const quoteResult = await db.query(
      `INSERT INTO quotes
       (
         user_id,
         client_id,
         total_price,
         idempotency_key,
         request_fingerprint
       )
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [
        userId,
        data.clientId,
        totalPrice,
        data.idempotencyKey,
        fingerprint,
      ]
    );

    const quote = quoteResult.rows[0];
    const savedItems = [];

    // 5. Enregistrer les lignes du devis
    for (const item of quoteItems) {
      const result = await db.query(
        `INSERT INTO quote_items
         (
           quote_id,
           service_id,
           service_name,
           quantity,
           unit_price
         )
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [
          quote.id,
          item.serviceId,
          item.serviceName,
          item.quantity,
          item.unitPrice,
        ]
      );

      savedItems.push(result.rows[0]);
    }

    await db.query("COMMIT");

    return {
      ...quote,
      items: savedItems,
      replayed: false,
    };

  } catch (error) {
    await db.query("ROLLBACK");
    throw error;

  } finally {
    db.release();
  }
};

// GET /api/quotes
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
     AND q.deleted_at IS NULL
     ORDER BY q.created_at DESC, q.id DESC
     LIMIT 50`,
    [userId]
  );

  return result.rows;
};
