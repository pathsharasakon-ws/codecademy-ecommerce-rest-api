# E-Commerce REST API

A complete, production-structured RESTful API for an E-Commerce platform built with **Node.js**, **Express**, **PostgreSQL**, and **Passport.js**, documented with **Swagger / OpenAPI 3.0**.

---

## Key Features

- **User Authentication & Session Management:** Secure registration with `bcrypt` password hashing and session-based authentication using `passport-local` and `express-session`.
- **Product Catalog Management (CRUD):** Full create, read, update, and delete operations with case-insensitive search filtering (`ILIKE`) and stock tracking.
- **User Profile Management:** Retrieve, update (with automatic re-hashing on password change), and delete user accounts while keeping sensitive password hashes excluded from responses.
- **Persistent Shopping Cart:** Authenticated cart management supporting item additions, automatic quantity merging, item updates, and removals.
- **Transactional Checkout Flow:** Atomic checkout process powered by PostgreSQL transactions (`BEGIN` / `COMMIT` / `ROLLBACK`) that validates inventory stock, creates order records, logs line items, deducts product stock, and clears the cart.
- **Order History & Receipts:** Authenticated endpoints for viewing past orders and itemized order receipts.
- **Interactive API Documentation:** Full OpenAPI 3.0 specification served via Swagger UI at `/api-docs`.

---

## Tech Stack

- **Runtime & Framework:** Node.js, Express.js
- **Database:** PostgreSQL (`pg` connection pooling & transactions)
- **Authentication & Security:** Passport.js (`passport-local`), `express-session`, `bcrypt`, `dotenv`
- **Documentation:** Swagger UI (`swagger-ui-express`), OpenAPI 3.0 (`yamljs`)

---

## Database Schema

The PostgreSQL database consists of 6 relational tables:

1. **`users`** — Stores user credentials (`email`, hashed `password`) and profile details (`first_name`, `last_name`).
2. **`products`** — Stores product catalog items (`name`, `price`, `description`, `stock`).
3. **`carts`** — Links each user (`user_id`) to an active shopping cart.
4. **`cart_items`** — Junction table tracking products (`product_id`) and quantities (`qty`) inside a cart (`cart_id`).
5. **`orders`** — Stores completed order headers (`user_id`, `total`, `status`, `created_at`).
6. **`order_items`** — Stores historical line items (`order_id`, `product_id`, `qty`, `price` at time of purchase).

---

## Getting Started

### Prerequisites
- Node.js (v18+ recommended)
- PostgreSQL installed and running locally

### Installation & Setup

1. **Clone the repository**
   ```bash
   git clone [https://github.com/pathsharasakon-ws/codecademy-ecommerce-rest-api.git](https://github.com/pathsharasakon-ws/codecademy-ecommerce-rest-api.git)
   cd codecademy-ecommerce-rest-api

2. **Install dependencies**
   ```bash
   npm install

3. **Configure environment variables**
Create a .env file in the root directory and add your PostgreSQL and session credentials:
   Code snippet
        PORT=3000
        PGHOST=localhost
        PGPORT=5432
        PGDATABASE=ecommerce_api
        PGUSER=your_postgres_username
        PGPASSWORD=your_postgres_password
        SESSION_SECRET=your_super_secret_session_key

4. **Initialize the PostgreSQL database**
Create the ecommerce_api database and run the schema setup script (db/schema.sql or your SQL table definitions).

5. **Start the server**
    ```bash
    node index.js

The API will run at http://localhost:3000 and Swagger UI will be available at http://localhost:3000/api-docs

## API Endpoints Overview
Authentication (/api/auth)
Base URL: `http://localhost:3000`  
Interactive Swagger UI: `http://localhost:3000/api-docs`

---

## 🔐 1. Authentication (`/api/auth`)

| Method | Endpoint | Description | Request Body (JSON) | Auth Required |
| :--- | :--- | :--- | :--- | :---: |
| `POST` | `/api/auth/register` | Register a new user account | `{ "email", "password", "first_name"?, "last_name"? }` | No |
| `POST` | `/api/auth/login` | Log in with email & password (sets session cookie) | `{ "email", "password" }` | No |
| `POST` | `/api/auth/logout` | Log out and destroy current session | — | Yes |

---

## 📦 2. Products (`/api/products`)

| Method | Endpoint | Description | Request Body / Query | Auth Required |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/products` | Retrieve all products (supports optional search filter) | Query: `?search=keyword` | No |
| `GET` | `/api/products/:productId` | Retrieve details of a single product by ID | — | No |
| `POST` | `/api/products` | Create a new product | `{ "name", "price", "description"?, "stock"? }` | No |
| `PUT` | `/api/products/:productId` | Update an existing product by ID | `{ "name"?, "price"?, "description"?, "stock"? }` | No |
| `DELETE` | `/api/products/:productId` | Delete a product by ID | — | No |

---

## 👤 3. Users (`/api/users`)

| Method | Endpoint | Description | Request Body (JSON) | Auth Required |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/users` | Retrieve all registered users (excludes passwords) | — | No |
| `GET` | `/api/users/:userId` | Retrieve a user profile by ID | — | No |
| `PUT` | `/api/users/:userId` | Update user profile (re-hashes password if provided) | `{ "email"?, "password"?, "first_name"?, "last_name"? }` | No |
| `DELETE` | `/api/users/:userId` | Delete a user account by ID | — | No |

---

## 🛒 4. Shopping Cart & Checkout (`/api/cart`)

> **Note:** All `/api/cart` endpoints require an active authenticated session (`401 Unauthorized` if not logged in).

| Method | Endpoint | Description | Request Body (JSON) | Auth Required |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/cart` | View current logged-in user's cart items & calculated total | — | Yes |
| `POST` | `/api/cart` | Create or retrieve the active cart for logged-in user | — | Yes |
| `POST` | `/api/cart/items` | Add a product to the cart (merges quantity if item exists) | `{ "product_id", "qty"? }` | Yes |
| `PUT` | `/api/cart/items/:cartItemId` | Update item quantity (`qty <= 0` removes the item) | `{ "qty" }` | Yes |
| `DELETE` | `/api/cart/items/:cartItemId` | Remove a specific item from the cart | — | Yes |
| `POST` | `/api/cart/checkout` | Validate stock, create order, deduct stock & clear cart | — | Yes |

---

## 🧾 5. Orders (`/api/orders`)

> **Note:** All `/api/orders` endpoints require an active authenticated session and return only orders belonging to the logged-in user.

| Method | Endpoint | Description | Request Body (JSON) | Auth Required |
| :--- | :--- | :--- | :--- | :---: |
| `GET` | `/api/orders` | Retrieve order history for the logged-in user | — | Yes |
| `GET` | `/api/orders/:orderId` | Retrieve detailed order receipt with line items by ID | — | Yes |

---

## 🩺 6. System & Documentation

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :---: |
| `GET` | `/` | API status health check | No |
| `GET` | `/db/health` | PostgreSQL database connectivity check | No |
| `GET` | `/api-docs` | Interactive Swagger / OpenAPI 3.0 documentation | No |

---

## 📊 Common HTTP Status Codes

| Status Code | Meaning | Typical Scenario |
| :--- | :--- | :--- |
| `200 OK` | Request succeeded | Successful `GET`, `PUT`, `DELETE`, or `POST /login` |
| `201 Created` | Resource created | Successful registration, product creation, cart addition, or checkout |
| `400 Bad Request` | Invalid input or state | Missing required fields, empty cart checkout, or insufficient stock |
| `401 Unauthorized` | Authentication required | Invalid login credentials or accessing `/cart` / `/orders` without logging in |
| `404 Not Found` | Resource not found | Requested `productId`, `userId`, `cartItemId`, or `orderId` does not exist |
| `409 Conflict` | Duplicate resource | Registering or updating with an email that already exists |
| `500 Internal Server Error` | Server/database error | Unexpected runtime or SQL query failure |
"""
---

