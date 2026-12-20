# restaurant.smartprozen.com

Restaurant management system with an online food ordering storefront, admin panel and ERP tools.
Built with Next.js, React, TypeScript and SQLite.

## Live site

https://restaurant.smartprozen.com/

## Features

- Storefront: home page, menu with categories and search, cart drawer, checkout and order tracking
- Online ordering: delivery, pickup and dine in; cash, bKash and Nagad payment options
- Order status updates and customer tracking page (`/order/[number]`)
- Admin panel (`/admin`):
  - Overview with today's sales, active orders, low stock alerts and top dishes
  - Orders: list, filters, search, order details and status updates
  - Menu: dishes and categories with prices, cost, badges and availability
  - Inventory: stock items, stock adjustments and movement history
  - Suppliers: vendor contact records
  - Purchases: record stock purchases, updates stock and unit cost
  - Expenses: bills and running costs by category
  - Customers: order count, total spent and last order
  - Reports: revenue, food cost, gross profit, net profit, 14-day sales chart and top dishes
  - Settings: restaurant details, storefront text, delivery fee, minimum order and ordering status
- SQLite database stored in `data/` (auto-created and seeded on first run)
- Admin login uses an email and a scrypt password hash stored in the database

## Run locally

```bash
npm install
cp .env.example .env.local
# Set AUTH_SECRET and other values in .env.local
npm run dev
```

Open `http://localhost:3000`.

Admin panel: `http://localhost:3000/admin`

## Production

```bash
npm run build
npm start
```

On cPanel Node.js hosting, use `server.js` as the application startup file.
Keep `data/` writable and persistent, and set the environment values from `.env.example`
(`AUTH_SECRET`, `COOKIE_SECURE=true`, `NEXT_PUBLIC_SITE_URL=https://restaurant.smartprozen.com`,
`ALLOWED_ORIGINS=restaurant.smartprozen.com`).
