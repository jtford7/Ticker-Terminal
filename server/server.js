import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApiRequest } from './api.js';

// Node/Express entry point (Render, Fly, Docker, local dev). All /api/*
// route logic lives in server/api.js, shared with the Cloudflare Worker
// (worker/index.js) -- this file only adapts Express <-> web Request/Response
// and serves the built client.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 8787;

app.use('/api', async (req, res, next) => {
  try {
    const url = new URL(req.originalUrl, `http://${req.headers.host || 'localhost'}`);
    const response = await handleApiRequest(new Request(url, { method: req.method }), process.env);
    if (!response) return next();
    res.status(response.status);
    response.headers.forEach((value, key) => res.set(key, value));
    res.send(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    next(err);
  }
});

// Static hosting for the built client (production).
const distDir = path.join(__dirname, '..', 'dist');
app.use(express.static(distDir));
app.get(/^(?!\/api).*/, (req, res, next) => {
  res.sendFile(path.join(distDir, 'index.html'), (err) => {
    if (err) next();
  });
});

app.listen(PORT, () => {
  console.log(`[ticker-terminal] server listening on :${PORT}`);
});
