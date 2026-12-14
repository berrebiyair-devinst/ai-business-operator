import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { RefreshCw, FileText, Pencil, Ban, Trash2 } from "lucide-react";
import "./QuotesList.css";

type Quote = {
  id: string;
  client_id: string;
  client_name: string;
  status: string;
  total_price: string;
  created_at: string;
};
type QuoteItem = {
  id: string;
  service_id: string;
  service_name: string;
  quantity: number;
  unit_price: string;
};
type QuoteDetails = Quote & { items: QuoteItem[] };
type Client = { id: string; name: string };
type Service = { id: string; name: string; price: string };
type EditableItem = { serviceId: string; quantity: string };
type Props = { token: string; preview?: boolean };

const labels: Record<string, string> = {
  draft: "Draft", sent: "Sent", accepted: "Accepted",
  rejected: "Rejected", cancelled: "Cancelled",
};
const priceLabel = (value: string) =>
  new Intl.NumberFormat("en-IL", { style: "currency", currency: "ILS" }).format(Number(value));
const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));

export default function QuotesList({ token, preview = false }: Props) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editor, setEditor] = useState<QuoteDetails | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [editClient, setEditClient] = useState("");
  const [editItems, setEditItems] = useState<EditableItem[]>([]);

  function refresh() { setRefreshKey((current) => current + 1); }

  useEffect(() => {
    const controller = new AbortController();
    async function loadQuotes() {
      setLoading(true);
      setError("");
      try {
        const response = await fetch("/api/quotes", {
          headers: { Authorization: `Bearer ${token}` }, signal: controller.signal,
        });
        if (!response.ok) throw new Error(
          response.status === 401 ? "Session expired. Please sign in again." : "Unable to load quotes."
        );
        const data = await response.json();
        if (!controller.signal.aborted) {
          setQuotes(Array.isArray(data.quotes) ? data.quotes : []);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : "Unable to load quotes.");
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadQuotes();
    return () => controller.abort();
  }, [token, refreshKey]);

  async function loadResponse(response: Response) {
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(
      response.status === 401 ? "Session expired. Sign in again." :
      body.message || `Request failed (${response.status})`
    );
    return body;
  }

  async function openEditor(quote: Quote) {
    setBusyId(quote.id);
    setError("");
    setNotice("");
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [detailsResponse, clientsResponse, servicesResponse] = await Promise.all([
        fetch(`/api/quotes/${quote.id}`, { headers }),
        fetch("/api/clients", { headers }),
        fetch("/api/services", { headers }),
      ]);
      const details = await loadResponse(detailsResponse);
      const clientData = await loadResponse(clientsResponse);
      const serviceData = await loadResponse(servicesResponse);
      const quoteDetails: QuoteDetails = details.quote;
      if (quoteDetails.status !== "draft") throw new Error("Only draft quotes can be edited.");
      setClients(Array.isArray(clientData.clients) ? clientData.clients : []);
      setServices(Array.isArray(serviceData.services) ? serviceData.services : []);
      setEditClient(quoteDetails.client_id);
      setEditItems(quoteDetails.items.map((item) => ({
        serviceId: item.service_id, quantity: String(item.quantity),
      })));
      setEditor(quoteDetails);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to open editor.");
    } finally {
      setBusyId(null);
    }
  }

  async function saveEditor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor || busyId) return;
    setError("");
    setNotice("");
    if (!editClient || editItems.length < 1 || editItems.length > 50) {
      setError("Select a client and at least one service.");
      return;
    }
    const items = editItems.map((item) => {
      const service = services.find((service) => service.id === item.serviceId);
      const quantity = Number(item.quantity);
      return {
        serviceId: item.serviceId,
        quantity,
        expectedUnitPrice: service?.price ?? "",
      };
    });
    if (items.some((item) =>
      !item.serviceId || !item.expectedUnitPrice || !Number.isSafeInteger(item.quantity) ||
      item.quantity < 1 || item.quantity > 10000
    )) {
      setError("Choose active services and valid quantities (1–10000).");
      return;
    }
    setBusyId(editor.id);
    try {
      const response = await fetch(`/api/quotes/${editor.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ clientId: editClient, items }),
      });
      await loadResponse(response);
      setEditor(null);
      setNotice(`Quote #${editor.id} updated.`);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update quote.");
    } finally {
      setBusyId(null);
    }
  }

  async function runAction(quote: Quote, action: "cancel" | "delete") {
    const message = action === "cancel"
      ? `Cancel quote #${quote.id}? This keeps it in the history.`
      : `Remove quote #${quote.id} from the list? This cannot be undone from the interface.`;
    if (!window.confirm(message)) return;
    setBusyId(quote.id);
    setError("");
    setNotice("");
    try {
      const response = await fetch(
        action === "cancel" ? `/api/quotes/${quote.id}/cancel` : `/api/quotes/${quote.id}`,
        { method: action === "cancel" ? "POST" : "DELETE", headers: { Authorization: `Bearer ${token}` } }
      );
      await loadResponse(response);
      setNotice(action === "cancel" ? `Quote #${quote.id} cancelled.` : `Quote #${quote.id} removed.`);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to change quote.");
    } finally {
      setBusyId(null);
    }
  }

  const shown = preview ? quotes.slice(0, 5) : quotes;
  return (
    <section className="quotes-section">
      <div className="quotes-header">
        <div>
          <h2>{preview ? "Recent quotes" : "All quotes"}</h2>
          <p>{preview ? "Your latest customer quotes." : "Manage customer quotes and drafts."}</p>
        </div>
        <button type="button" className="quotes-refresh" onClick={refresh} disabled={loading || busyId !== null}>
          <RefreshCw size={15} strokeWidth={1.8}/> Refresh
        </button>
      </div>
      {notice && <p className="qm-notice" role="status">{notice}</p>}
      {error && <p className="quotes-error" role="alert">{error}</p>}
      {loading && <p className="quotes-message">Loading quotes...</p>}
      {!loading && quotes.length === 0 && !error && (
        <div className="quotes-empty"><FileText size={28}/><h3>No quotes yet</h3>
          <p>Quotes you create will appear here.</p></div>
      )}
      {!loading && quotes.length > 0 && (
        <div className="quotes-table-container">
          <table className="quotes-table">
            <thead><tr>
              <th>QUOTE</th><th>CLIENT</th><th>DATE</th><th>STATUS</th>
              <th className="quotes-amount">AMOUNT</th>
              {!preview && <th className="qm-actions-head">ACTIONS</th>}
            </tr></thead>
            <tbody>{shown.map((quote) => (
              <tr key={quote.id}>
                <td className="quotes-id">#{quote.id.padStart(4, "0")}</td>
                <td className="quotes-client">{quote.client_name}</td>
                <td className="quotes-date">{dateLabel(quote.created_at)}</td>
                <td><span className={`quotes-status status-${labels[quote.status] ? quote.status : "draft"}`}>
                  {labels[quote.status] ?? quote.status}
                </span></td>
                <td className="quotes-amount">{priceLabel(quote.total_price)}</td>
                {!preview && (
                  <td className="qm-actions">
                    {quote.status === "draft" && (
                      <button type="button" className="qm-action" onClick={() => void openEditor(quote)}
                        disabled={busyId !== null} title="Edit draft">
                        <Pencil size={14}/> Edit
                      </button>
                    )}
                    {["draft", "sent"].includes(quote.status) && (
                      <button type="button" className="qm-action" onClick={() => void runAction(quote, "cancel")}
                        disabled={busyId !== null} title="Cancel quote"><Ban size={14}/> Cancel</button>
                    )}
                    {["draft", "cancelled"].includes(quote.status) && (
                      <button type="button" className="qm-action qm-danger" onClick={() => void runAction(quote, "delete")}
                        disabled={busyId !== null} title="Remove quote"><Trash2 size={14}/> Delete</button>
                    )}
                  </td>
                )}
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
      {!preview && editor && (
        <div className="qm-editor-backdrop" role="presentation">
          <section className="qm-editor" role="dialog" aria-modal="true" aria-labelledby="qm-editor-title">
            <div className="qm-editor-title">
              <div><h3 id="qm-editor-title">Edit quote #{editor.id}</h3>
                <p>Only saved drafts can be edited. Totals are verified by the server.</p></div>
              <button type="button" className="qm-action" onClick={() => setEditor(null)} disabled={busyId !== null}>Close</button>
            </div>
            <form onSubmit={(event) => void saveEditor(event)}>
              <label htmlFor="qm-client">Client</label>
              <select id="qm-client" required value={editClient} onChange={(event) => setEditClient(event.target.value)}>
                <option value="">Choose client</option>
                {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
              </select>
              <div className="qm-line-heading">Services and quantities</div>
              {editItems.map((item, index) => (
                <div className="qm-line" key={index}>
                  <div>
                    <label htmlFor={`qm-service-${index}`}>Service</label>
                    <select id={`qm-service-${index}`} required value={item.serviceId}
                      onChange={(event) => setEditItems((current) => current.map((row, i) =>
                        i === index ? { ...row, serviceId: event.target.value } : row))}>
                      <option value="">Choose service</option>
                      {services.map((service) => (
                        <option key={service.id} value={service.id}>
                          {service.name} — {priceLabel(service.price)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={`qm-quantity-${index}`}>Quantity</label>
                    <input id={`qm-quantity-${index}`} type="number" min={1} max={10000} step={1} required
                      value={item.quantity}
                      onChange={(event) => setEditItems((current) => current.map((row, i) =>
                        i === index ? { ...row, quantity: event.target.value } : row))}/>
                  </div>
                  <button type="button" className="qm-action qm-danger qm-remove-line"
                    disabled={editItems.length === 1}
                    onClick={() => setEditItems((current) => current.filter((_, i) => i !== index))}>
                    Remove
                  </button>
                </div>
              ))}
              <button type="button" className="qm-action qm-add-line" disabled={editItems.length >= 50}
                onClick={() => setEditItems((current) => [...current, { serviceId: "", quantity: "1" }])}>
                + Add service
              </button>
              <div className="qm-estimate">
                Estimated total (current catalog prices): <strong>{priceLabel(String(editItems.reduce((sum, item) => {
                  const service = services.find((service) => service.id === item.serviceId);
                  return sum + (service ? Number(service.price) * (Number(item.quantity) || 0) : 0);
                }, 0)))}</strong>
              </div>
              <div className="qm-editor-footer">
                <button type="button" className="qm-action" onClick={() => setEditor(null)} disabled={busyId !== null}>Discard</button>
                <button type="submit" className="qm-save" disabled={busyId !== null}>
                  {busyId !== null ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
}
