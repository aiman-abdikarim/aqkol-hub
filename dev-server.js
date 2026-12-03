// Local dev server: serves the static site and runs api/lead.js like Vercel does.
// Usage:  node --env-file=.env dev-server.js   →  http://localhost:8080
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const leadHandler = require('./api/lead.js');

const ROOT = __dirname;
const PORT = Number(process.env.PORT) || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
};

// Minimal Vercel-style res.status().json() helpers
function withHelpers(res) {
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(obj)); return res; };
  return res;
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === '/api/lead') return leadHandler(req, withHelpers(res));

  const file = path.join(ROOT, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname));
  if (!file.startsWith(ROOT + path.sep) || /[\\/]\.|[\\/](api|node_modules)[\\/]|\.env/.test(file.slice(ROOT.length))) {
    res.statusCode = 404; return res.end('Not found');
  }
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end('Not found'); }
    res.setHeader('Content-Type', TYPES[path.extname(file)] || 'application/octet-stream');
    res.end(data);
  });
}).listen(PORT, () => console.log(`Aqkol Hub dev server: http://localhost:${PORT}`));
