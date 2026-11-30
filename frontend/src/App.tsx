import { useState, type FormEvent } from "react";
import QuotesList from "./components/QuotesList";
import AiQuoteAssistant from "./components/AiQuoteAssistant";

type Client = {
  id: string;
  name: string;
  email: string | null;
  company: string | null;
};

type LoginResponse = {
  token?: string;
  user?: { name?: string };
};

type ClientsResponse = {
  clients?: Client[];
};

type CreateClientResponse = {
  client?: Client;
};

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState<string | null>(null);
  const [clients, setClients] = useState<Client[]>([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingClients, setLoadingClients] = useState(false);

  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [savingClient, setSavingClient] = useState(false);

  const handleLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data: LoginResponse = await response.json();

      if (!response.ok || typeof data.token !== "string") {
        setMessage("Email ou mot de passe incorrect.");
        return;
      }

      const jwt = data.token;
      setToken(jwt);
      setPassword("");
      setMessage(`Bienvenue ${data.user?.name ?? ""} !`);
      setLoadingClients(true);

      try {
        const clientsResponse = await fetch("/api/clients", {
          headers: { Authorization: `Bearer ${jwt}` },
        });

        if (clientsResponse.status === 401) {
          setToken(null);
          setMessage("Session expirée. Reconnecte-toi.");
          return;
        }

        if (!clientsResponse.ok) {
          setMessage("Connexion réussie, mais chargement des clients impossible.");
          return;
        }

        const clientsData: ClientsResponse = await clientsResponse.json();
        setClients(Array.isArray(clientsData.clients) ? clientsData.clients : []);
      } finally {
        setLoadingClients(false);
      }
    } catch {
      setMessage("Impossible de contacter le serveur.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateClient = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token || savingClient || !clientName.trim()) return;

    setSavingClient(true);
    setMessage("");

    try {
      const response = await fetch("/api/clients", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: clientName.trim(),
          email: clientEmail.trim(),
          company: clientCompany.trim(),
        }),
      });

      if (response.status === 401) {
        setToken(null);
        setClients([]);
        setMessage("Session expirée. Reconnecte-toi.");
        return;
      }

      if (!response.ok) {
        setMessage("Impossible de créer le client.");
        return;
      }

      const data: CreateClientResponse = await response.json();
      const createdClient = data.client;
      if (!createdClient) {
        setMessage("Le serveur n'a pas renvoyé le client créé.");
        return;
      }

      setClients((previousClients) => [...previousClients, createdClient]);
      setClientName("");
      setClientEmail("");
      setClientCompany("");
      setMessage("Client créé avec succès !");
    } catch {
      setMessage("Erreur de connexion au serveur.");
    } finally {
      setSavingClient(false);
    }
  };

  const handleLogout = () => {
    setToken(null);
    setClients([]);
    setPassword("");
    setMessage("Déconnexion réussie.");
  };

  const inputStyle = {
    display: "block",
    width: "100%",
    boxSizing: "border-box" as const,
    padding: 10,
    marginTop: 6,
    marginBottom: 14,
  };
  


const handleArchiveClient = async (clientId: string) => {
  if (!token) return;

  const confirmed = window.confirm(
    "Voulez-vous vraiment archiver ce client ?"
  );

  if (!confirmed) return;

  try {
    const response = await fetch(`/api/clients/${clientId}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (response.status === 401) {
      setToken(null);
      setClients([]);
      setMessage("Session expirée. Reconnecte-toi.");
      return;
    }

    if (!response.ok) {
      setMessage("Impossible d'archiver ce client.");
      return;
    }

    setClients((previousClients) =>
      previousClients.filter((client) => client.id !== clientId)
    );

    setMessage("Client archivé avec succès !");
  } catch {
    setMessage("Erreur de connexion au serveur.");
  }
};


  return (
    <main style={{ maxWidth: 540, margin: "48px auto", padding: 20 }}>
      <h1>AI Business Operator</h1>

      {token ? (
        <section>
          <button type="button" onClick={handleLogout}>
            Se déconnecter
          </button>

          <h2>Mes clients</h2>
          {loadingClients ? (
            <p>Chargement des clients...</p>
          ) : clients.length === 0 ? (
            <p>Aucun client actif pour le moment.</p>
          ) : (
            <ul>
              {clients.map((client) => (
                <li key={client.id}>
                  <strong>{client.name}</strong>
                  {" — "}
                  {client.company ?? "Sans entreprise"}
                  {client.email ? ` (${client.email})` : ""}

<button
  type="button"
  onClick={() => handleArchiveClient(client.id)}
>
  Archiver
</button>

                </li>
              ))}
            </ul>
          )}

          <h2>Ajouter un client</h2>
          <form onSubmit={handleCreateClient}>
            <label htmlFor="client-name">Nom du client</label>
            <input
              id="client-name"
              type="text"
              value={clientName}
              onChange={(event) => setClientName(event.target.value)}
              required
              maxLength={120}
              style={inputStyle}
            />

            <label htmlFor="client-email">Email (facultatif)</label>
            <input
              id="client-email"
              type="email"
              value={clientEmail}
              onChange={(event) => setClientEmail(event.target.value)}
              style={inputStyle}
            />

            <label htmlFor="client-company">Entreprise (facultatif)</label>
            <input
              id="client-company"
              type="text"
              value={clientCompany}
              onChange={(event) => setClientCompany(event.target.value)}
              maxLength={150}
              style={inputStyle}
            />

            <button type="submit" disabled={savingClient || !clientName.trim()}>
              {savingClient ? "Enregistrement..." : "Ajouter le client"}
            </button>
          </form>
          <QuotesList token={token} />
          <AiQuoteAssistant token={token} />
        </section>
      ) : (
        <form onSubmit={handleLogin}>
          <h2>Connexion</h2>

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            style={inputStyle}
          />

          <label htmlFor="password">Mot de passe</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
            style={inputStyle}
          />

          <button type="submit" disabled={loading}>
            {loading ? "Connexion..." : "Se connecter"}
          </button>
        </form>
      )}

      <p role="status">{message}</p>
    </main>
  );
}

export default App;
