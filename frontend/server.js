// server.js
const express = require('express');
const next = require('next');

const dev = false; // estamos corriendo la build
const app = next({ dev });
const handle = app.getRequestHandler();

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.prepare().then(() => {
  const server = express();

  // proxy simple de variables si quieres
  server.all('*', (req, res) => handle(req, res));

  server.listen(PORT, HOST, () => {
    console.log(`frontend on http://${HOST}:${PORT}`);
  });
});