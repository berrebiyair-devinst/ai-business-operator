
import { findClientsByUserId } from "../repositories/client.repository.js";
import { findServicesByUserId } from "../repositories/service.repository.js";

export async function prepareQuoteForUser(
  userId: string,
  clientName: string,
  serviceName: string,
  quantity: number = 1
) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000) {
    throw new Error("Invalid quantity");
  }

  const [clients, services] = await Promise.all([
    findClientsByUserId(userId),
    findServicesByUserId(userId),
  ]);

  const normalize = (value: string) => value.trim().toLowerCase();

  const matchingClients = clients.filter(
    (client) => normalize(client.name) === normalize(clientName)
  );

  if (matchingClients.length !== 1) {
    return {
      status: "needs_clarification",
      message: matchingClients.length === 0
        ? "Client not found"
        : "Multiple clients found",
    };
  }

  const matchingServices = services.filter(
    (service) => normalize(service.name) === normalize(serviceName)
  );

  if (matchingServices.length !== 1) {
    return {
      status: "needs_clarification",
      message: matchingServices.length === 0
        ? "Service not found"
        : "Multiple services found",
    };
  }

  const client = matchingClients[0];
  const service = matchingServices[0];

  // PostgreSQL NUMERIC est renvoyé sous forme de chaîne.
  const price = String(service.price);

  if (!/^\d+(\.\d{1,2})?$/.test(price)) {
    throw new Error("Invalid service price");
  }

  const [whole, fraction = ""] = price.split(".");

  // Calcul en centimes pour éviter les erreurs de décimales.
  const unitCents =
    BigInt(whole) * 100n +
    BigInt(fraction.padEnd(2, "0"));

  const totalCents = unitCents * BigInt(quantity);

  if (totalCents > 999999999999n) {
    throw new Error("Quote total exceeds allowed limit");
  }

  const totalPrice =
    `${totalCents / 100n}.` +
    `${totalCents % 100n}`.padStart(2, "0");

  return {
    status: "ready",
    draft: {
      clientId: String(client.id),
      clientName: client.name,
      serviceId: String(service.id),
      serviceName: service.name,
      quantity,
      unitPrice: price,
      totalPrice,
      currency: "ILS",
    },
    saved: false,
  };
}
