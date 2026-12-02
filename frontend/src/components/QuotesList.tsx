
import { useEffect, useState } from "react";
import { RefreshCw, FileText } from "lucide-react";
import "./QuotesList.css";

type Quote = {
  id: string;
  client_name: string;
  status: string;
  total_price: string;
  created_at: string;
};

type Props = {
  token: string;
  preview?: boolean;
};

const statusLabels: Record<string, string> = {
  draft: "Draft",
  sent: "Sent",
  accepted: "Accepted",
  rejected: "Rejected",
};

const formatPrice = (value: string) => {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "ILS",
  }).format(Number(value));
};

const formatDate = (value: string) => {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
};

export default function QuotesList({
  token,
  preview = false,
}: Props) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadQuotes() {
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
          throw new Error(
            response.status === 401
              ? "Session expired. Please sign in again."
              : "Unable to load quotes."
          );
        }

        const data = await response.json();

        if (!controller.signal.aborted) {
          setQuotes(
            Array.isArray(data.quotes)
              ? data.quotes
              : []
          );
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load quotes."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadQuotes();

    return () => controller.abort();
  }, [token, refreshKey]);

  const visibleQuotes = preview
    ? quotes.slice(0, 5)
    : quotes;

  return (
    <section className="quotes-section">
      <div className="quotes-header">
        <div>
          <h2>
            {preview ? "Recent quotes" : "All quotes"}
          </h2>
          <p>
            {preview
              ? "Your latest customer quotes."
              : "Manage your customer quotes."}
          </p>
        </div>

        <button
          type="button"
          className="quotes-refresh"
          onClick={() => setRefreshKey((key) => key + 1)}
          disabled={loading}
        >
          <RefreshCw size={15} strokeWidth={1.8} />
          Refresh
        </button>
      </div>

      {loading && (
        <p className="quotes-message">
          Loading quotes...
        </p>
      )}

      {error && (
        <p className="quotes-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && quotes.length === 0 && (
        <div className="quotes-empty">
          <FileText size={28} strokeWidth={1.5} />
          <h3>No quotes yet</h3>
          <p>
            Quotes you create will appear here.
          </p>
        </div>
      )}

      {!loading && !error && quotes.length > 0 && (
        <div className="quotes-table-container">
          <table className="quotes-table">
            <thead>
              <tr>
                <th>QUOTE</th>
                <th>CLIENT</th>
                <th>DATE</th>
                <th>STATUS</th>
                <th className="quotes-amount">
                  AMOUNT
                </th>
              </tr>
            </thead>

            <tbody>
              {visibleQuotes.map((quote) => (
                <tr key={quote.id}>
                  <td className="quotes-id">
                    #{quote.id.padStart(4, "0")}
                  </td>

                  <td className="quotes-client">
                    {quote.client_name}
                  </td>

                  <td className="quotes-date">
                    {formatDate(quote.created_at)}
                  </td>

                  <td>
                    <span
                      className={`quotes-status status-${
                        ["draft", "sent", "accepted", "rejected"]
                          .includes(quote.status)
                          ? quote.status
                          : "draft"
                      }`}
                    >
                      {statusLabels[quote.status] ?? quote.status}
                    </span>
                  </td>

                  <td className="quotes-amount">
                    {formatPrice(quote.total_price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
