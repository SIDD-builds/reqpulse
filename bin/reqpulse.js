#!/usr/bin/env node
'use strict';

/**
 * reqpulse CLI — spins up a tiny demo server with reqpulse attached,
 * so you can see the logger in action without writing any code.
 *
 *   npx @siddd18/reqpulse                 # demo on port 3000, "dev" format
 *   npx @siddd18/reqpulse --port 8080 --format json --slow 200
 */

const http = require('node:http');
const reqpulse = require('../src/index.js');
const pkg = require('../package.json');

const args = process.argv.slice(2);
const getArg = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i !== -1 && args[i + 1] ? args[i + 1] : fallback;
};

if (args.includes('--help') || args.includes('-h')) {
  console.log(`reqpulse v${pkg.version} — demo server

Usage: reqpulse [--port 3000] [--format dev|tiny|json] [--slow 500]

Routes:
  GET /          200 OK
  GET /slow      responds after ~800ms (flagged SLOW with --slow 500)
  GET /missing   404
  GET /boom      500
  GET /stats     live stats as JSON`);
  process.exit(0);
}
if (args.includes('--version') || args.includes('-v')) {
  console.log(pkg.version);
  process.exit(0);
}

const port = Number(getArg('port', 3000));
const logger = reqpulse({
  format: getArg('format', 'dev'),
  slowThreshold: Number(getArg('slow', 500)),
});

logger.events.on('slow', (e) => console.log(`  ⚠ slow request: ${e.method} ${e.url}`));

const routes = {
  '/': (req, res) => res.end('Hello from reqpulse 👋\n'),
  '/slow': (req, res) => setTimeout(() => res.end('That took a while\n'), 800),
  '/boom': (req, res) => {
    res.statusCode = 500;
    res.end('Something broke\n');
  },
  '/stats': (req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(logger.stats(), null, 2));
  },
};

const server = http.createServer((req, res) => {
  logger(req, res, () => {
    const handler = routes[req.url];
    if (handler) return handler(req, res);
    res.statusCode = 404;
    res.end('Not found\n');
  });
});

server.listen(port, () => {
  console.log(`reqpulse demo running → http://localhost:${port}  (try /, /slow, /missing, /boom, /stats)`);
});
