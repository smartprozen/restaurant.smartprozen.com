// Entry file for cPanel "Setup Node.js App" (Phusion Passenger).
// Passenger sets PORT and starts this file. Keep dev mode off for production.
const { createServer } = require('http');
const next = require('next');

const port = Number(process.env.PORT) || 3000;
const hostname = process.env.HOSTNAME || '0.0.0.0';
const app = next({ dev: false, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  createServer((req, res) => handle(req, res)).listen(port, hostname, () => {
    console.log(`Restaurant app listening on ${hostname}:${port}`);
  });
});
