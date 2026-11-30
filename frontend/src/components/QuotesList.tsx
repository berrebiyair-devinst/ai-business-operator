
import { useEffect, useState } from "react";

type Quote = {
  id: string;
  client_name: string;
  status: string;
  total_price: string;
};

type Props = {
  token: string;
};

export default function QuotesList({ token }: Props) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();

    const loadQuotes = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/quotes", {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Impossible de charger les devis");
        }

        const data = (await response.json()) as {
          quotes?: Quote[];
        };

        if (!controller.signal.aborted) {
          setQuotes(Array.isArray(data.quotes) ? data.quotes : []);
        }
      } catch {
        if (!controller.signal.aborted) {
          setError("Erreur lors du chargement des devis.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    void loadQuotes();

    return () => controller.abort();
  }, [token]);

  if (loading) return <p>Chargement des devis...</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <section>
      <h2>Mes devis</h2>

      {quotes.length === 0 ? (
        <p>Aucun devis pour le moment.</p>
      ) : (
        <ul>
          {quotes.map((quote) => (
            <li key={quote.id}>
              <strong>Devis #{quote.id}</strong>
              {" — "}
              {quote.client_name}
              {" — "}
              {quote.total_price} ₪
              {" — "}
              {quote.status}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
