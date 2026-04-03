# Finance Data Processing and Access Control Backend

A RESTful backend for a finance dashboard system with role-based access control, financial record management, and summary analytics.

## Stack

- **Runtime:** Node.js
- **Framework:** Express 5
- **Database:** SQLite (via `better-sqlite3`) — file-based, zero setup
- **Auth:** JWT (Bearer token)
- **Validation:** express-validator

## Setup

```bash
yarn install
yarn start
# or for auto-reload during development:
yarn dev
```

Server runs at `http://localhost:3000`

A default **admin** account is seeded automatically on first run:
- Email: `admin@finance.com`
- Password: `admin123`

---

## Roles & Permissions

| Action                        | Viewer | Analyst | Admin |
|-------------------------------|--------|---------|-------|
| Login / Register              | ✅     | ✅      | ✅    |
| View records                  | ✅     | ✅      | ✅    |
| View dashboard summaries      | ✅     | ✅      | ✅    |
| Create / Update records       | ❌     | ✅      | ✅    |
| Delete records (soft)         | ❌     | ❌      | ✅    |
| Manage users                  | ❌     | ❌      | ✅    |

---

## API Reference

All protected routes require:
```
Authorization: Bearer <token>
```

### Auth

| Method | Endpoint             | Description              | Auth |
|--------|----------------------|--------------------------|------|
| POST   | `/api/auth/register` | Register a new user      | No   |
| POST   | `/api/auth/login`    | Login and receive token  | No   |

**POST /api/auth/register**
```json
{
  "name": "Jane Doe",
  "email": "jane@example.com",
  "password": "secret123",
  "role": "analyst"
}
```

**POST /api/auth/login**
```json
{
  "email": "admin@finance.com",
  "password": "admin123"
}
```
Response: `{ "token": "...", "user": { ... } }`

---

### Users (Admin only)

| Method | Endpoint         | Description         |
|--------|------------------|---------------------|
| GET    | `/api/users`     | List all users      |
| GET    | `/api/users/:id` | Get user by ID      |
| PATCH  | `/api/users/:id` | Update role/status  |
| DELETE | `/api/users/:id` | Delete a user       |

**PATCH /api/users/:id**
```json
{
  "role": "analyst",
  "status": "inactive"
}
```

---

### Financial Records

| Method | Endpoint            | Description                    | Roles           |
|--------|---------------------|--------------------------------|-----------------|
| GET    | `/api/records`      | List records (with filters)    | All             |
| GET    | `/api/records/:id`  | Get single record              | All             |
| POST   | `/api/records`      | Create a record                | Admin, Analyst  |
| PATCH  | `/api/records/:id`  | Update a record                | Admin, Analyst  |
| DELETE | `/api/records/:id`  | Soft delete a record           | Admin           |

**GET /api/records** — Query params:
- `type` — `income` or `expense`
- `category` — e.g. `salary`
- `date_from` / `date_to` — ISO date strings e.g. `2024-01-01`
- `page` (default: 1), `limit` (default: 20, max: 100)

**POST /api/records**
```json
{
  "amount": 5000.00,
  "type": "income",
  "category": "salary",
  "date": "2024-06-01",
  "notes": "June salary"
}
```

---

### Dashboard

| Method | Endpoint                    | Description                        | Roles |
|--------|-----------------------------|------------------------------------|-------|
| GET    | `/api/dashboard/summary`    | Total income, expenses, net balance| All   |
| GET    | `/api/dashboard/by-category`| Category-wise totals               | All   |
| GET    | `/api/dashboard/trends`     | Monthly or weekly trends           | All   |
| GET    | `/api/dashboard/recent`     | Last 10 transactions               | All   |

**GET /api/dashboard/trends** — Query params:
- `period` — `monthly` (default) or `weekly`

---

## Project Structure

```
├── server.js               # Entry point, Express app setup
├── src/
│   ├── db.js               # SQLite setup, schema, seed
│   ├── middleware/
│   │   └── auth.js         # JWT authenticate + role authorize
│   └── routes/
│       ├── auth.js         # /api/auth
│       ├── users.js        # /api/users
│       ├── records.js      # /api/records
│       └── dashboard.js    # /api/dashboard
├── package.json
└── finance.db              # Auto-created SQLite file on first run
```

---

## Assumptions & Tradeoffs

- **SQLite** was chosen for zero-config simplicity. Swap to PostgreSQL/MySQL by replacing `better-sqlite3` with an ORM like Prisma or Knex.
- **Soft delete** is used for records (`deleted = 1`) so data is never permanently lost unless explicitly purged.
- **Role assignment on register** is open for simplicity. In production, only admins should be able to assign elevated roles.
- **JWT expiry** is set to 24 hours. No refresh token mechanism is implemented (out of scope).
- **No rate limiting** is implemented, but can be added via `express-rate-limit`.
- `node --watch` is used for dev mode (Node 18+), avoiding a `nodemon` dependency.
