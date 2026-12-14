import { pool } from "../config/db.js";

type QuoteItem = {
  serviceId: string;
  quantity: number;
  expectedUnitPrice: string;
};

type EditQuoteInput = {
  clientId: string;
  items: QuoteItem[];
};

export class QuoteActionError extends Error {
  constructor(
    public readonly httpStatus: number,
    message: string
  ) {
    super(message);
    this.name = "QuoteActionError";
  }
}

const notFound = () => new QuoteActionError(404, "Quote not found");
const conflict = (message: string) => new QuoteActionError(409, message);

export async function findQuoteDetailsForUser(userId: string, quoteId: string) {
  const result = await pool.query(
    `SELECT q.id, q.client_id, c.name AS client_name,
            q.status, q.total_price, q.created_at
       FROM quotes q
       JOIN clients c ON c.id = q.client_id AND c.user_id = $1
      WHERE q.id = $2 AND q.user_id = $1 AND q.deleted_at IS NULL`,
    [userId, quoteId]
  );
  if (!result.rows[0]) throw notFound();
  const items = await pool.query(
    `SELECT qi.id, qi.service_id, qi.service_name,
            qi.quantity, qi.unit_price
       FROM quote_items qi
      WHERE qi.quote_id = $1
      ORDER BY qi.id`,
    [quoteId]
  );
  return { ...result.rows[0], items: items.rows };
}

export async function editDraftQuoteForUser(
  userId: string,
  quoteId: string,
  data: EditQuoteInput
) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const current = await db.query(
      `SELECT id, status FROM quotes
        WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
        FOR UPDATE`,
      [quoteId, userId]
    );
    if (!current.rows[0]) throw notFound();
    if (current.rows[0].status !== "draft") {
      throw conflict("Only draft quotes can be edited");
    }

    const client = await db.query(
      `SELECT id FROM clients
        WHERE id = $1 AND user_id = $2 AND is_archived = FALSE`,
      [data.clientId, userId]
    );
    if (!client.rows[0]) {
      throw new QuoteActionError(404, "Client not found");
    }

    let totalCents = 0n;
    const prepared: Array<{
      serviceId: string;
      serviceName: string;
      quantity: number;
      unitPrice: string;
    }> = [];

    for (const item of data.items) {
      const serviceResult = await db.query(
        `SELECT id, name, price FROM services
          WHERE id = $1 AND user_id = $2 AND is_active = TRUE
          FOR SHARE`,
        [item.serviceId, userId]
      );
      const service = serviceResult.rows[0];
      if (!service) throw new QuoteActionError(404, "Service not found");
      const price = String(service.price);
      if (price !== item.expectedUnitPrice) {
        throw conflict("Service price changed. Reload the editor and try again.");
      }
      if (!/^\d{1,10}\.\d{2}$/.test(price)) {
        throw new QuoteActionError(400, "Invalid service price");
      }
      const [whole, cents] = price.split(".");
      totalCents += (BigInt(whole) * 100n + BigInt(cents)) * BigInt(item.quantity);
      prepared.push({
        serviceId: String(service.id),
        serviceName: String(service.name),
        quantity: item.quantity,
        unitPrice: price,
      });
    }

    if (totalCents > 999999999999n) {
      throw new QuoteActionError(400, "Quote total is too large");
    }
    const totalPrice = `${totalCents / 100n}.${String(totalCents % 100n).padStart(2, "0")}`;

    // Delete and reinsert within one transaction: no partially edited quote.
    await db.query("DELETE FROM quote_items WHERE quote_id = $1", [quoteId]);
    for (const item of prepared) {
      await db.query(
        `INSERT INTO quote_items
          (quote_id, service_id, service_name, quantity, unit_price)
         VALUES ($1, $2, $3, $4, $5)`,
        [quoteId, item.serviceId, item.serviceName, item.quantity, item.unitPrice]
      );
    }
    const result = await db.query(
      `UPDATE quotes SET client_id = $3, total_price = $4
        WHERE id = $1 AND user_id = $2
        RETURNING id, client_id, status, total_price`,
      [quoteId, userId, data.clientId, totalPrice]
    );
    await db.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

export async function cancelQuoteForUser(userId: string, quoteId: string) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const existing = await db.query(
      `SELECT status FROM quotes
        WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
        FOR UPDATE`,
      [quoteId, userId]
    );
    if (!existing.rows[0]) throw notFound();
    const status = String(existing.rows[0].status);
    if (status !== "draft" && status !== "sent" && status !== "cancelled") {
      throw conflict("This quote can no longer be cancelled");
    }
    const result = await db.query(
      `UPDATE quotes SET status = 'cancelled'
        WHERE id = $1 AND user_id = $2
        RETURNING id, status`,
      [quoteId, userId]
    );
    await db.query("COMMIT");
    return result.rows[0];
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}

export async function removeQuoteForUser(userId: string, quoteId: string) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const existing = await db.query(
      `SELECT status FROM quotes
        WHERE id = $1 AND user_id = $2 AND deleted_at IS NULL
        FOR UPDATE`,
      [quoteId, userId]
    );
    if (!existing.rows[0]) throw notFound();
    if (!["draft", "cancelled"].includes(String(existing.rows[0].status))) {
      throw conflict("Only draft or cancelled quotes can be deleted");
    }
    await db.query(
      `UPDATE quotes SET deleted_at = NOW()
        WHERE id = $1 AND user_id = $2`,
      [quoteId, userId]
    );
    await db.query("COMMIT");
    return { id: quoteId, deleted: true };
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
