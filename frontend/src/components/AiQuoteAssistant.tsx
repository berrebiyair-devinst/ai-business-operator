import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  FileText,
  LoaderCircle,
  MessageSquareText,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import "./AiQuoteAssistant.css";

type ChatTurn = {
  role: "user" | "assistant";
  content: string;
};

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

type Props = { token: string };

const formatPrice = (price: string, currency = "ILS") =>
  new Intl.NumberFormat("en-IL", {
    style: "currency",
    currency,
  }).format(Number(price));

export default function AiQuoteAssistant({ token }: Props) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [result, setResult] = useState<AiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [confirmedQuote, setConfirmedQuote] = useState<{
    id: string;
    totalPrice: string;
  } | null>(null);
  const confirmationKeyRef = useRef<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = chatScrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [messages, loading]);

  const draft = result?.preparation.status === "ready"
    ? result.preparation.draft
    : undefined;

  function newConversation() {
    if (loading || confirming) return;
    setInput("");
    setMessages([]);
    setResult(null);
    setConfirmedQuote(null);
    setError("");
    confirmationKeyRef.current = null;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = input.trim();
    if (!prompt || loading || confirming || confirmedQuote) return;

    setLoading(true);
    setError("");
    setResult(null);
    confirmationKeyRef.current = null;

    try {
      const response = await fetch("/api/ai/prepare-quote", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: prompt,
          history: messages.slice(-10),
        }),
      });

      const data: AiResponse & { message: string } = await response.json();
      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? "Session expirée. Reconnecte-toi."
            : data.message || "Impossible de préparer le devis."
        );
      }

      if (!data.preparation) {
        throw new Error("Réponse de l'assistant incomplète.");
      }

      const reply = data.message?.trim() || "Peux-tu préciser ta demande ?";
      setMessages((previous) => [
        ...previous,
        { role: "user", content: prompt },
        { role: "assistant", content: reply },
      ]);
      setInput("");
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmQuote() {
    if (!draft || confirming || loading || confirmedQuote) return;
    setConfirming(true);
    setError("");

    if (!confirmationKeyRef.current) {
      confirmationKeyRef.current = crypto.randomUUID();
    }
    const idempotencyKey = confirmationKeyRef.current;

    try {
      const response = await fetch("/api/quotes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          clientId: draft.clientId,
          idempotencyKey,
          items: [{
            serviceId: draft.serviceId,
            quantity: draft.quantity,
            expectedUnitPrice: draft.unitPrice,
          }],
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          response.status === 401
            ? "Session expirée. Reconnecte-toi."
            : data.message || "Impossible d'enregistrer le devis."
        );
      }
      if (!data.quote?.id || !data.quote?.total_price) {
        throw new Error("Réponse de confirmation invalide.");
      }
      setConfirmedQuote({
        id: String(data.quote.id),
        totalPrice: String(data.quote.total_price),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.");
    } finally {
      setConfirming(false);
    }
  }

  return (
    <div className="qa">
      <div className="qa-intro">
        <h2>Quote Assistant</h2>
        <p>Discute avec l'assistant pour préparer un devis avec ton catalogue.</p>
      </div>

      <div className="qa-grid">
        <section className="qa-card">
          <div className="qa-chat-heading">
            <div className="qa-card-heading">
              <div className="qa-icon"><MessageSquareText size={19} /></div>
              <div>
                <h3>Conversation</h3>
                <p>Les réponses courtes gardent le contexte.</p>
              </div>
            </div>
            <button type="button" className="qa-reset" onClick={newConversation}
              disabled={loading || confirming}>
              <RotateCcw size={14} /> Nouvelle
            </button>
          </div>

          <div ref={chatScrollRef} className="qa-chat-messages" aria-live="polite">
            {messages.length === 0 && (
              <div className="qa-chat-empty">
                <p>Exemple : « Prépare un devis pour David Cohen pour un site web. »</p>
                <p>L'assistant te posera une question si une information manque.</p>
              </div>
            )}
            {messages.map((turn, index) => (
              <div key={index} className={`qa-chat-bubble qa-chat-${turn.role}`}>
                <span>{turn.role === "user" ? "Vous" : "Assistant"}</span>
                <p>{turn.content}</p>
              </div>
            ))}
            {loading && <p className="qa-chat-loading"><LoaderCircle size={15} className="qa-spinner" /> Gemini réfléchit...</p>}
          </div>

          <form className="qa-form qa-chat-composer" onSubmit={handleSubmit}>
            <label htmlFor="qa-chat-input">Votre message</label>
            <textarea id="qa-chat-input" rows={3} maxLength={1000}
              value={input} onChange={(event) => setInput(event.target.value)}
              placeholder={messages.length ? "Répondez à l'assistant..." : "Décrivez le devis à préparer..."}
              disabled={loading || confirming || Boolean(confirmedQuote)} />
            <div className="qa-form-footer">
              <span>{input.length} / 1000</span>
              <button className="qa-primary" type="submit"
                disabled={loading || confirming || Boolean(confirmedQuote) || !input.trim()}>
                {loading ? <LoaderCircle size={16} className="qa-spinner" /> : <ArrowRight size={16} />}
                {loading ? "Envoi..." : "Envoyer"}
              </button>
            </div>
          </form>
          <div className="qa-info">
            <ShieldCheck size={17} />
            <p>Les prix proviennent de PostgreSQL. Rien n'est enregistré sans ton accord.</p>
          </div>
        </section>

        <section className="qa-card qa-preview">
          <div className="qa-preview-heading">
            <div>
              <h3>Quote preview</h3>
              <p>Vérifie le devis avant de l'enregistrer.</p>
            </div>
            {draft && !confirmedQuote && <span className="qa-status">Draft</span>}
            {confirmedQuote && <span className="qa-status qa-status-success">Saved</span>}
          </div>
          {!draft && (
            <div className="qa-empty">
              <FileText size={30} strokeWidth={1.4} />
              <h4>{result ? "En attente de précision" : "Aucun devis préparé"}</h4>
              <p>{result ? "Réponds à l'assistant à gauche pour continuer." : "Le devis apparaîtra ici lorsque les informations seront complètes."}</p>
            </div>
          )}
          {draft && (
            <div className="qa-summary">
              <div className="qa-detail"><span>CLIENT</span><strong>{draft.clientName}</strong></div>
              <div className="qa-detail"><span>PRESTATION</span><strong>{draft.serviceName}</strong></div>
              <div className="qa-summary-row"><span>Quantité</span><strong>{draft.quantity}</strong></div>
              <div className="qa-summary-row"><span>Prix unitaire</span><strong>{formatPrice(draft.unitPrice, draft.currency)}</strong></div>
              <div className="qa-total"><span>Total</span><strong>{formatPrice(draft.totalPrice, draft.currency)}</strong></div>
              {confirmedQuote ? (
                <div className="qa-success" role="status">
                  <CheckCircle2 size={20} />
                  <div><strong>Devis #{confirmedQuote.id} enregistré</strong>
                    <p>Total : {formatPrice(confirmedQuote.totalPrice, draft.currency)}</p>
                  </div>
                </div>
              ) : (
                <div className="qa-confirmation">
                  <p>Brouillon uniquement — aucun devis n'a encore été enregistré.</p>
                  <button type="button" className="qa-primary qa-confirm"
                    onClick={handleConfirmQuote} disabled={confirming}>
                    {confirming ? <LoaderCircle size={16} className="qa-spinner" /> : <CheckCircle2 size={16} />}
                    {confirming ? "Enregistrement..." : "Confirmer et enregistrer"}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      </div>
      {error && <p className="qa-error" role="alert">{error}</p>}
    </div>
  );
}
