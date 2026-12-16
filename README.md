# AI Business Operator

**A full-stack SaaS MVP for service businesses, with an AI-assisted quotation workflow.**

AI Business Operator helps independent professionals organize their clients, maintain a catalogue of services and prices, and create and manage quotations from a single workspace. Its conversational assistant, **Lia**, uses Google Gemini to turn a natural-language request into a quotation draft grounded in the user's own business data.

**[Live application](https://ai-business-operator1.onrender.com)** · **[Source code](https://github.com/berrebiyair-devinst/ai-business-operator)**

> Built as a solo final project for a Full-Stack Development bootcamp. This is a working portfolio MVP, not a billing or payments platform.

## Features

- **User authentication:** register and sign in with JWT-based authentication and hashed passwords.
- **Client management:** create, view, update and archive customer records.
- **Service catalogue:** create services with descriptions and prices in Israeli shekels (ILS).
- **Quotation management:** prepare, save, list and inspect quotations; edit drafts, cancel eligible quotations and soft-delete drafts or cancelled quotations.
- **Lia — AI quotation assistant:** describe a customer and a service in natural language; Lia identifies matching records and prepares a quotation for review.
- **Human approval:** an AI-generated quotation is a preview until the user explicitly confirms it. The AI cannot directly save a quote.
- **User-specific data:** authenticated API operations use the user ID from the verified JWT and filter database records by account.

## How Lia works

1. The user creates a client and adds priced services to their catalogue.
2. They ask Lia, for example: *“Prepare a quote for Noam Levi for one Website Development service.”*
3. Gemini calls the server-side `prepare_quote` function.
4. The backend checks the authenticated user's client and service records, retrieves the price from PostgreSQL, and calculates the total in application code.
5. Lia presents a draft, or asks for clarification if the client or service cannot be identified unambiguously.
6. **Only after confirmation** does the app submit the quote for saving.

Prices are not invented by the language model. Quote items preserve a snapshot of the service name and unit price, so existing quotations do not silently change when catalogue prices are updated.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, CSS, Lucide icons |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL (`pg`) |
| Authentication | JSON Web Tokens (JWT), bcrypt |
| AI integration | Google Gemini (`@google/genai`) with function calling |
| Hosting | Render — Node.js web service and PostgreSQL |
| Version control | Git and GitHub |

## Architecture

```text
Browser (React + TypeScript)
         |
         | HTTP / REST API, JWT
         v
Express API (Node.js + TypeScript)
  |       |                 |
  |       |                 +--> Google Gemini
  |       |                       |
  |       |                prepare_quote tool call
  |       |                       |
  |       +--> Business logic <---+
  |                |
  +----------> Repositories
                   |
               PostgreSQL
             users / clients /
          services / quotes / quote_items
```

The backend separates routes, controllers, services, repositories and authentication middleware. Sensitive operations are executed on the server, not delegated to the model. Quote modifications use PostgreSQL transactions; deleting a quotation from the workspace uses a `deleted_at` timestamp rather than permanently removing its database record.

## Project structure

```text
ai-business-operator/
├── frontend/
│   └── src/
│       ├── components/      # Clients, services, quotes and Lia UI
│       ├── layout/          # Application navigation and shell
│       └── App.tsx
├── backend/
│   └── src/
│       ├── config/          # PostgreSQL connection
│       ├── controllers/     # Request handling
│       ├── middlewares/     # JWT verification
│       ├── repositories/    # Database queries
│       ├── routes/          # REST endpoints
│       ├── services/        # Business logic and AI integration
│       └── server.ts
└── database/
    ├── schema.sql
    └── migrations/
        └── 20261209_quote_management.sql
```

## Run locally

### Requirements

- Node.js 24+ and npm
- PostgreSQL 18 (matching the committed database dump)
- A Google Gemini API key to use Lia

### 1. Clone and install

```bash
git clone https://github.com/berrebiyair-devinst/ai-business-operator.git
cd ai-business-operator
npm ci --prefix backend
npm ci --prefix frontend
```

### 2. Create the database

Create an empty PostgreSQL database named `ai_business_operator`, then apply the committed schema and quote-management migration:

```bash
createdb -U postgres ai_business_operator
psql -U postgres -d ai_business_operator -f database/schema.sql
psql -U postgres -d ai_business_operator -f database/migrations/20261209_quote_management.sql
```

If PostgreSQL is running on a non-default port, add `-p YOUR_PORT` to these commands.

### 3. Configure the backend

Create `backend/.env` with **your own** local credentials:

```dotenv
PORT=3000
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=YOUR_LOCAL_DATABASE_PASSWORD
DB_NAME=ai_business_operator
JWT_SECRET=REPLACE_WITH_A_LONG_RANDOM_SECRET
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
```

Never commit `.env` files, database passwords, JWT secrets or API keys to GitHub.

### 4. Start development servers

In the first terminal:

```bash
npm run dev --prefix backend
```

In a second terminal:

```bash
npm run dev --prefix frontend
```

Open **http://localhost:5173**. Vite proxies `/api` requests to the Express server on port `3000`.

### 5. Build for production

```bash
npm run build --prefix frontend
npm run build --prefix backend
npm start --prefix backend
```

The Express server serves both the REST API and the built React application in production.

## API overview

| Prefix | Purpose |
| --- | --- |
| `/api/auth` | Registration and login |
| `/api/clients` | Client records |
| `/api/services` | Service catalogue |
| `/api/quotes` | Quotation creation, listing and management |
| `/api/ai/prepare-quote` | Generate an AI-assisted quotation preview |

Business-data endpoints require a bearer token; the backend derives the account identity from the validated JWT.

## Validation and deployment

The application has been deployed to Render and its key workflows have been manually exercised: authentication, Lia's quotation preparation, and quote editing, cancellation and deletion. Frontend and backend TypeScript production builds complete successfully.

**Current scope:** a portfolio MVP for managing clients, services and quotations. It does not process payments, issue legally compliant invoices or provide automated end-to-end test coverage.

## Author

**Yair Berrebi** — Full-Stack Developer · React · TypeScript · Node.js · PostgreSQL · AI integration

[GitHub profile](https://github.com/berrebiyair-devinst)
