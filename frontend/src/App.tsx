
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import AppShell from "./layout/AppShell";
import type { AppPage } from "./layout/AppShell";

import QuotesList from "./components/QuotesList";
import AiQuoteAssistant from "./components/AiQuoteAssistant";

type Client = {
  id: string;
  name: string;
  email: string | null;
  company: string | null;
};

type Service = {
  id: string;
  name: string;
  description: string | null;
  price: string;
};

type AuthResponse = {
  token?: string;
  user?: {
    id: string;
    name: string;
  };
};

function App() {
  // Authentication
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginLoading, setLoginLoading] = useState(false);

  // Navigation
  const [activePage, setActivePage] =
    useState<AppPage>("overview");

  // Business data
  const [clients, setClients] = useState<Client[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [message, setMessage] = useState("");

  // Add client form
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientCompany, setClientCompany] = useState("");
  const [savingClient, setSavingClient] = useState(false);

  // Load data after login
  useEffect(() => {
    if (!token) return;

    const controller = new AbortController();

    async function loadData() {
      setLoadingData(true);

      try {
        const headers = {
          Authorization: `Bearer ${token}`,
        };

        const [clientsResponse, servicesResponse] =
          await Promise.all([
            fetch("/api/clients", {
              headers,
              signal: controller.signal,
            }),
            fetch("/api/services", {
              headers,
              signal: controller.signal,
            }),
          ]);

        if (!clientsResponse.ok || !servicesResponse.ok) {
          throw new Error("Unable to load business data");
        }

        const clientsData = await clientsResponse.json();
        const servicesData = await servicesResponse.json();

        if (!controller.signal.aborted) {
          setClients(
            Array.isArray(clientsData.clients)
              ? clientsData.clients
              : []
          );

          setServices(
            Array.isArray(servicesData.services)
              ? servicesData.services
              : []
          );
        }
      } catch {
        if (!controller.signal.aborted) {
          setMessage("Unable to load business data.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingData(false);
        }
      }
    }

    void loadData();

    return () => controller.abort();
  }, [token]);

  // Login
  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoginLoading(true);
    setMessage("");

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const data: AuthResponse = await response.json();

      if (!response.ok || !data.token) {
        throw new Error("Invalid email or password.");
      }

      setToken(data.token);
      setPassword("");
      setActivePage("overview");
      setMessage("");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Login failed."
      );
    } finally {
      setLoginLoading(false);
    }
  }

  // Logout
  function handleLogout() {
    setToken(null);
    setClients([]);
    setServices([]);
    setPassword("");
    setMessage("");
    setActivePage("overview");
  }

  // Create client
  async function handleCreateClient(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!token || savingClient || !clientName.trim()) {
      return;
    }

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

      if (!response.ok) {
        throw new Error("Unable to create client.");
      }

      const data = await response.json();

      if (!data.client) {
        throw new Error("Missing client data.");
      }

      setClients((previous) => [
        ...previous,
        data.client,
      ]);

      setClientName("");
      setClientEmail("");
      setClientCompany("");

      setMessage("Client created successfully.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to create client."
      );
    } finally {
      setSavingClient(false);
    }
  }

  // Archive client
  async function handleArchiveClient(clientId: string) {
    if (!token) return;

    const confirmed = window.confirm(
      "Archive this client?"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(
        `/api/clients/${clientId}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) {
        throw new Error("Unable to archive client.");
      }

      setClients((previous) =>
        previous.filter((client) => client.id !== clientId)
      );

      setMessage("Client archived successfully.");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to archive client."
      );
    }
  }

  const formatPrice = (value: string) =>
    new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency: "ILS",
    }).format(Number(value));

  // Login page
  if (!token) {
    return (
      <div className="bo-auth-page">
        <form
          className="bo-auth-card"
          onSubmit={handleLogin}
        >
          <div className="bo-auth-brand">
            <span className="bo-auth-mark">AB</span>
            <strong>Business Operator</strong>
          </div>

          <h1>Welcome back</h1>
          <p>Sign in to your workspace.</p>

          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            autoComplete="email"
            required
          />

          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) =>
              setPassword(event.target.value)
            }
            autoComplete="current-password"
            required
          />

          <button type="submit" disabled={loginLoading}>
            {loginLoading ? "Signing in..." : "Sign in"}
          </button>

          {message && <p role="alert">{message}</p>}
        </form>
      </div>
    );
  }

  // Main application
  return (
    <AppShell
      activePage={activePage}
      onNavigate={setActivePage}
      onLogout={handleLogout}
    >
      {message && (
        <div className="bo-notice" role="status">
          {message}
        </div>
      )}

      {/* OVERVIEW */}
      {activePage === "overview" && (
        <div className="bo-page">
          <p className="bo-page-description">
            Your business at a glance.
          </p>

          <div className="bo-kpi-grid">
            <article className="bo-kpi">
              <span>Active clients</span>
              <strong>
                {loadingData ? "—" : clients.length}
              </strong>
            </article>

            <article className="bo-kpi">
              <span>Active services</span>
              <strong>
                {loadingData ? "—" : services.length}
              </strong>
            </article>
          </div>

          <section className="bo-panel">
            <QuotesList token={token} preview />
          </section>
        </div>
      )}

      {/* CLIENTS */}
      {activePage === "clients" && (
        <div className="bo-page">
          <p className="bo-page-description">
            Manage your customer relationships.
          </p>

          <section className="bo-panel">
            <h2>Clients</h2>

            {loadingData ? (
              <p>Loading clients...</p>
            ) : clients.length === 0 ? (
              <p>No active clients.</p>
            ) : (
              <div className="bo-table-wrap">
                <table className="bo-table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Company</th>
                      <th>Email</th>
                      <th>Action</th>
                    </tr>
                  </thead>

                  <tbody>
                    {clients.map((client) => (
                      <tr key={client.id}>
                        <td>{client.name}</td>
                        <td>{client.company || "—"}</td>
                        <td>{client.email || "—"}</td>
                        <td>
                          <button
                            type="button"
                            className="bo-text-button"
                            onClick={() =>
                              handleArchiveClient(client.id)
                            }
                          >
                            Archive
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="bo-panel">
            <h2>Add client</h2>

            <form
              className="bo-form"
              onSubmit={handleCreateClient}
            >
              <label htmlFor="client-name">
                Full name
              </label>
              <input
                id="client-name"
                value={clientName}
                onChange={(event) =>
                  setClientName(event.target.value)
                }
                required
              />

              <label htmlFor="client-email">
                Email
              </label>
              <input
                id="client-email"
                type="email"
                value={clientEmail}
                onChange={(event) =>
                  setClientEmail(event.target.value)
                }
              />

              <label htmlFor="client-company">
                Company
              </label>
              <input
                id="client-company"
                value={clientCompany}
                onChange={(event) =>
                  setClientCompany(event.target.value)
                }
              />

              <button
                type="submit"
                disabled={savingClient || !clientName.trim()}
              >
                {savingClient ? "Saving..." : "Add client"}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* SERVICES */}
      {activePage === "services" && (
        <section className="bo-panel">
          <h2>Service catalog</h2>

          {loadingData ? (
            <p>Loading services...</p>
          ) : services.length === 0 ? (
            <p>No active services found.</p>
          ) : (
            <div className="bo-table-wrap">
              <table className="bo-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Description</th>
                    <th>Price</th>
                  </tr>
                </thead>

                <tbody>
                  {services.map((service) => (
                    <tr key={service.id}>
                      <td>{service.name}</td>
                      <td>{service.description || "—"}</td>
                      <td>{formatPrice(service.price)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* QUOTES */}
      {activePage === "quotes" && (
        <section className="bo-panel">
          <QuotesList token={token} />
        </section>
      )}

      {/* AI ASSISTANT */}
      {activePage === "assistant" && (
        <AiQuoteAssistant token={token} />
      )}
    </AppShell>
  );
}

export default App;
