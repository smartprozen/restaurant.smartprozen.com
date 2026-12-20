# restaurant.smartprozen.com

Restaurant management system with an online food ordering storefront, admin panel and ERP tools.
Built with Next.js, React, TypeScript and SQLite.

## Live site

https://restaurant.smartprozen.com/

## Planned features

- Storefront with menu, categories, search and cart
- Online food ordering: delivery, pickup and dine-in
- Order tracking by order number
- Admin panel for menu, orders, customers and settings
- ERP tools: inventory, suppliers, purchases, expenses and reports
- SQLite database stored in `data/`

## Run locally

```bash
npm install
cp .env.example .env.local
# Set AUTH_SECRET and other values in .env.local
npm run dev
```

Open `http://localhost:3000`.

## Production

```bash
npm run build
npm start
```

On cPanel Node.js hosting, use `server.js` as the application startup file.
Keep `data/` writable and persistent, and set the environment values from `.env.example`.
