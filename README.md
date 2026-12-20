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

Set `NEXT_PUBLIC_SITE_URL=https://restaurant.smartprozen.com` before `npm run build`.
Next.js bakes `NEXT_PUBLIC_*` values into the build, so set it at build time, not only at runtime.

## Deploy to cPanel

Live host details:

- Domain: `restaurant.smartprozen.com`
- cPanel app root: `/home/smartpr2/restaurant.smartprozen.com`
- Passenger app name: `restaurant-smartprozen`
- Node binary (Node 22): `/opt/alt/alt-nodejs22/root/usr/bin/node`
- Startup file: `server.js`
- Database file: `data/restaurant.db` (relative to the app root)

### 1. Build locally

Set the site URL and build with Node 22:

```bash
NEXT_PUBLIC_SITE_URL=https://restaurant.smartprozen.com npm run build
npx tsc --noEmit
```

### 2. Package the build

Include the `.next` folder, `public`, `src` and the config files. Do not exclude `node_modules`
globally: the tarball must keep the `.next/node_modules/better-sqlite3-*` symlink that points to
`../../node_modules/better-sqlite3`.

```bash
tar -czf restaurant-build.tar.gz \
  --exclude=.next/cache --exclude=.next/diagnostics --exclude=.next/types \
  --exclude=.next/trace --exclude=.next/trace-build --exclude=.next/turbopack \
  .next public src package.json package-lock.json next.config.ts tsconfig.json \
  server.js .env.example README.md
```

The tarball does not contain `node_modules/`, `data/`, `.htaccess` or `tmp/`.

### 3. Upload and extract

1. In cPanel File Manager, upload `restaurant-build.tar.gz` to `/home/smartpr2`.
2. Extract it into `/home/smartpr2/restaurant.smartprozen.com` (overwrite older files).
3. Remove the tarball after extraction.

Extraction overwrites `.next`, `public`, `src` and config files. It does not touch `data/`,
`node_modules/`, `.htaccess` or `tmp/`.

### 4. Dependencies

Install production dependencies with Node 22, for example with `npm ci --omit=dev` from the
cPanel terminal or the `Setup Node.js App` Run NPM Install button. `better-sqlite3` needs the
Node 22 Linux build.

If NPM install is blocked on the account (thread or process limit), copy the `node_modules`
folder from another Node 22 app on the same server (for example `shohel.smartprozen.com`).
Versions in `package-lock.json` must match. After copying, check that
`.next/node_modules/better-sqlite3-*` resolves to `../../node_modules/better-sqlite3`.

### 5. Passenger app

Create or check the subdomain `restaurant.smartprozen.com` with document root
`/home/smartpr2/restaurant.smartprozen.com`.

In cPanel **Setup Node.js App**, use:

- Node.js version: 22
- Application mode: Production
- Application root: `/home/smartpr2/restaurant.smartprozen.com`
- Application URL: `restaurant.smartprozen.com`
- Application startup file: `server.js`
- Application enabled: yes

### 6. Environment values

Set these in cPanel **Setup Node.js App** → Edit → Environment variables (or in `.env.local`):

| Variable | Value | Notes |
| --- | --- | --- |
| `NODE_ENV` | `production` | Production build |
| `NEXT_PUBLIC_SITE_URL` | `https://restaurant.smartprozen.com` | Set at build time too |
| `AUTH_SECRET` | long random value | Signs admin sessions and order access cookies; use `openssl rand -hex 32` |
| `COOKIE_SECURE` | `true` | Cookies are HTTPS only |
| `ALLOWED_ORIGINS` | `restaurant.smartprozen.com` | Host name allowed for admin server actions |
| `UV_THREADPOOL_SIZE` | `1` | Keeps Node threads low on shared hosting |
| `NODE_OPTIONS` | `--v8-pool-size=1` | Keeps V8 threads low on shared hosting |
| `DATABASE_PATH` | optional | Defaults to `data/restaurant.db` in the app root |

Changing `AUTH_SECRET` signs out every admin and makes existing order-page access cookies stop
working. `PORT` and `HOSTNAME` are read by `server.js`; Passenger sets `PORT`, and `HOSTNAME`
defaults to `0.0.0.0`. Do not commit real secrets to the repository.

### 7. `.htaccess` in the app root

Create `/home/smartpr2/restaurant.smartprozen.com/.htaccess` with:

```apache
PassengerEnabled on
PassengerAppType node
PassengerStartupFile server.js
PassengerNodejs /opt/alt/alt-nodejs22/root/usr/bin/node
PassengerBaseURI /
PassengerAppRoot /home/smartpr2/restaurant.smartprozen.com
```

### 8. Permissions and data

- App directory, `.next`, `tmp` and `data`: mode `0755` (readable by the app user).
- `data/` must be writable and persistent. The SQLite file `data/restaurant.db` (plus `-wal`
  and `-shm` files) is created and seeded on first run. Never delete `data/` during a deploy.
- Keep existing `data/` on the server when you redeploy.

### 9. Restart the app

Restart Passenger with one of these:

- cPanel **Setup Node.js App** → Restart, or
- create or update `tmp/restart.txt` in the app root (for example `touch tmp/restart.txt`, or save
  any new content to the file through File Manager).

### 10. Verify the deploy

```bash
curl -I https://restaurant.smartprozen.com/
curl -I https://restaurant.smartprozen.com/menu
curl -I https://restaurant.smartprozen.com/checkout
curl -I https://restaurant.smartprozen.com/track
curl -I https://restaurant.smartprozen.com/admin/login
curl -I https://restaurant.smartprozen.com/admin
```

Expected: `/`, `/menu`, `/checkout`, `/track` and `/admin/login` return `200`. `/admin` returns
`307` with `Location: https://restaurant.smartprozen.com/admin/login`.

Then open the site, place no real order, and check that the storefront menu matches the admin
Menu page. Check that other sites on the server, such as `https://shohel.smartprozen.com/`,
still return `200`.

### Deploying an update

1. Run `npx tsc --noEmit` and `npm run build` locally with
   `NEXT_PUBLIC_SITE_URL=https://restaurant.smartprozen.com`.
2. Rebuild the tarball and extract it into the app root as in steps 2 and 3.
3. Do not upload or overwrite `node_modules/`, `data/`, `.htaccess` or `tmp/`.
4. Restart the app (step 9) and run the checks in step 10.
