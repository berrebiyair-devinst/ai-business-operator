
import { useState } from "react";
import type { FormEvent } from "react";

type QuoteDraft = {
  clientId: string;
  clientName: string;
  serviceId: string;
  serviceName: string;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
  currency: string;
};

type AiResponse = {
  message: string;
  preparation: {
    status: string;
    draft?: QuoteDraft;
    saved?: boolean;
    message?: string;
  };
};

type Props = {
  token: string;
};

export default function AiQuoteAssistant({ token }: Props) {
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<AiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

const [confirming, setConfirming] = useState(false);

const [confirmedQuote, setConfirmedQuote] = useState<{
  id: string;
  totalPrice: string;
} | null>(null);


  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!message.trim() || loading) return;

    setLoading(true);
    setError("");
    setResult(null);
    setConfirmedQuote(null);

    try {
      const response = await fetch("/api/ai/prepare-quote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: message.trim(),
        }),
      });

      if (!response.ok) {
        if (response.status === 401) {
          throw new Error("Session expirée. Reconnecte-toi.");
        }

        throw new Error("Impossible de préparer le devis.");
      }

      const data: AiResponse = await response.json();

      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Une erreur est survenue."
      );
    } finally {
      setLoading(false);
    }
  }

async function handleConfirmQuote() {
  const draft = result?.preparation.draft;

  if (
    !draft ||
    result?.preparation.status !== "ready" ||
    confirming ||
    confirmedQuote
  ) {
    return;
  }

  setConfirming(true);
  setError("");

  try {
    const response = await fetch("/api/quotes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        clientId: draft.clientId,
        items: [
          {
            serviceId: draft.serviceId,
            quantity: draft.quantity,
          },
        ],
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Impossible d'enregistrer le devis."
      );
    }

    setConfirmedQuote({
      id: data.quote.id,
      totalPrice: data.quote.total_price,
    });

  } catch (err) {
    setError(
      err instanceof Error
        ? err.message
        : "Une erreur est survenue."
    );
  } finally {
    setConfirming(false);
  }
}

  const draft =
    result?.preparation.status === "ready"
      ? result.preparation.draft
      : undefined;

  return (
    <section>
      <h2>Assistant IA</h2>

      <p>Décris le devis que tu souhaites préparer.</p>

      <form onSubmit={handleSubmit}>
        <textarea
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Prépare un devis pour Noam Levi..."
          maxLength={1000}
          rows={4}
          style={{ width: "100%", maxWidth: 600 }}
        />

        <div>
          <button
            type="submit"
            disabled={loading || !message.trim()}
          >
            {loading ? "Gemini réfléchit..." : "Préparer le devis"}
          </button>
        </div>
      </form>

      {error && <p role="alert">{error}</p>}

      {draft && (
        <div>
          <h3>Devis préparé</h3>

          <p><strong>Client :</strong> {draft.clientName}</p>

          <p>
            <strong>Prestation :</strong> {draft.serviceName}
          </p>

          <p><strong>Quantité :</strong> {draft.quantity}</p>

          <p>
            <strong>Prix unitaire :</strong>{" "}
            {draft.unitPrice} ₪
          </p>

          <h3>Total : {draft.totalPrice} ₪</h3>

          <p>

{confirmedQuote ? (
  <p role="status">
    ✅ Devis #{confirmedQuote.id} enregistré !
    <br />
    Total enregistré : {confirmedQuote.totalPrice} ₪
  </p>
) : (
  <>
    <p>
      Brouillon uniquement — ce devis n'est pas enregistré.
    </p>

    <button
      type="button"
      onClick={handleConfirmQuote}
      disabled={confirming}
    >
      {confirming
        ? "Enregistrement..."
        : "Confirmer et enregistrer le devis"}
    </button>
  </>
)}

          </p>
        </div>
      )}

      {result && !draft && (
        <div>
          <h3>Réponse de l'assistant</h3>

          <p style={{ whiteSpace: "pre-wrap" }}>
            {result.message}
          </p>
        </div>
      )}
    </section>
  );
}
