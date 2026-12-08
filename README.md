# reqpulse ⚡

> Zero-dependency request logger + timing middleware for **Express** and plain **Node.js `http`**.

[![npm](https://img.shields.io/npm/v/@siddd18/reqpulse.svg)](https://www.npmjs.com/package/@siddd18/reqpulse)
![license](https://img.shields.io/npm/l/@siddd18/reqpulse.svg)
![node](https://img.shields.io/node/v/@siddd18/reqpulse.svg)
[![CI](https://github.com/SIDD-builds/reqpulse/actions/workflows/ci.yml/badge.svg)](https://github.com/SIDD-builds/reqpulse/actions)
![dependencies](https://img.shields.io/badge/dependencies-0-brightgreen)

Drop it into any Express or Node.js app with **one line** (`app.use(reqpulse())`) to get readable access logs, response-time headers, slow-request alerts and live traffic stats. You don't need Morgan + response-time + custom stats code.

```
2026-12-08T16:55:29.762Z GET    /          200 1.8ms
2026-12-08T16:55:30.568Z GET    /slow      200 801.6ms SLOW
2026-12-08T16:55:30.576Z GET    /missing   404 0.26ms
2026-12-08T16:55:30.582Z GET    /boom      500 0.23ms
```

## Features

- 🎨 **Coloured logs** with status-based colours (2xx green, 3xx cyan, 4xx yellow, 5xx red)
- ⏱️ **High-resolution timing** using `process.hrtime.bigint()`
- 📨 **`X-Response-Time` header** added automatically
- 🐢 **Slow-request detection** with a configurable threshold
- 📡 **Events**: `request`, `slow` and `serverError` via Node's `EventEmitter`
- 📊 **Live stats**: totals, average/max latency, counts by status class and method
- 🧾 **Formats**: `dev`, `tiny`, `json`, or your own function
- 🪶 **Zero dependencies**, with TypeScript types included
- 📦 Works with **CommonJS, ES modules and TypeScript**

## Table of contents

- [Installation](#installation)
- [Quick start (Express)](#quick-start-express)
- [Plain Node.js http](#plain-nodejs-http)
- [ES modules & TypeScript](#es-modules--typescript)
- [Options](#options)
- [Events](#events)
- [Stats](#stats)
- [More examples](#more-examples)
- [CLI demo](#cli-demo)
- [How it works](#how-it-works)
- [Versioning](#versioning)
- [Contributing](#contributing)

## Installation

**Requirements:** Node.js 18 or newer. Express is optional (any 4.x or 5.x works).

```bash
npm install @siddd18/reqpulse
# or
yarn add @siddd18/reqpulse
# or
pnpm add @siddd18/reqpulse
```

## Quick start (Express)

```js
const express = require('express');
const reqpulse = require('@siddd18/reqpulse');

const app = express();
const logger = reqpulse({ slowThreshold: 300 });

app.use(logger);

app.get('/', (req, res) => res.send('Hello!'));
app.get('/stats', (req, res) => res.json(logger.stats()));

app.listen(3000);
```

## Plain Node.js `http`

```js
const http = require('node:http');
const reqpulse = require('@siddd18/reqpulse');

const logger = reqpulse({ format: 'tiny' });

http.createServer((req, res) => {
  logger(req, res, () => res.end('ok'));
}).listen(3000);
```

## ES modules & TypeScript

```js
// ESM
import express from 'express';
import reqpulse from '@siddd18/reqpulse';

const app = express();
app.use(reqpulse({ format: 'json' }));
```

```ts
// TypeScript: types ship with the package, so you don't need @types/reqpulse
import reqpulse, { LogEntry } from '@siddd18/reqpulse'; // needs "esModuleInterop": true

const logger = reqpulse({ slowThreshold: 200 });
logger.events.on('slow', (e: LogEntry) => console.warn(e.url, e.durationMs));
```

## Options

| Option               | Type                               | Default          | Description                                                      |
| -------------------- | ---------------------------------- | ---------------- | ---------------------------------------------------------------- |
| `format`             | `'dev' \| 'tiny' \| 'json' \| fn`  | `'dev'`          | Log line format. A function gets `(entry, useColor)` and returns a string. |
| `stream`             | writable stream                    | `process.stdout` | Where log lines are written (e.g. `fs.createWriteStream('access.log')`). |
| `skip`               | `(req, res) => boolean`            | none             | Return `true` to skip writing a line (stats still count it).     |
| `slowThreshold`      | `number` (ms)                      | `1000`           | Requests at or above this are flagged `slow`.                    |
| `responseTimeHeader` | `boolean`                          | `true`           | Adds an `X-Response-Time` header.                                |
| `color`              | `boolean`                          | auto (TTY)       | Turns colours on or off.                                         |
| `silent`             | `boolean`                          | `false`          | Writes no logs; events and stats still work.                     |

## Events

```js
logger.events.on('request', (entry) => { /* every request */ });
logger.events.on('slow', (entry) => console.warn('slow!', entry.url, entry.durationMs));
logger.events.on('serverError', (entry) => alertTeam(entry)); // status >= 500
```

Every `entry` looks like this:

```json
{
  "timestamp": "2026-12-08T16:55:30.568Z",
  "method": "GET",
  "url": "/slow",
  "status": 200,
  "durationMs": 801.6,
  "slow": true,
  "aborted": false,
  "contentLength": 18,
  "userAgent": "curl/8.5.0"
}
```

## Stats

```js
logger.stats();
// {
//   total: 4, slow: 1, avgDurationMs: 200.98, maxDurationMs: 801.65,
//   byStatus: { '2xx': 2, '4xx': 1, '5xx': 1 },
//   byMethod: { GET: 4 }
// }

logger.reset(); // clear the counters
```

## More examples

**Log to a file as JSON and skip health checks**

```js
const fs = require('node:fs');
app.use(reqpulse({
  format: 'json',
  stream: fs.createWriteStream('access.log', { flags: 'a' }),
  skip: (req) => req.url === '/health',
}));
```

**Use your own log format**

```js
app.use(reqpulse({
  format: (e) => `[${e.status}] ${e.method} ${e.url} (${e.durationMs}ms)`,
}));
```

**Expose a metrics endpoint**

```js
const logger = reqpulse({ silent: true }); // no logs, only stats
app.use(logger);
app.get('/metrics', (req, res) => res.json(logger.stats()));
```

You can run the full examples in the [`examples/`](./examples) folder:

| File | Shows |
| ---- | ----- |
| [`express-app.js`](./examples/express-app.js) | Express app with events and a `/stats` route |
| [`plain-http.js`](./examples/plain-http.js) | Plain `node:http` server, no framework |
| [`file-logging.js`](./examples/file-logging.js) | JSON logs written to a file, with `skip` |
| [`esm-app.mjs`](./examples/esm-app.mjs) | ES module `import` syntax |

## CLI demo

To see it working without writing any code:

```bash
npx @siddd18/reqpulse --port 3000 --format dev --slow 500
```

Then visit `/`, `/slow`, `/missing`, `/boom` and `/stats`.

## How it works

1. The middleware records a start time with `process.hrtime.bigint()` and calls `next()`.
2. It wraps `res.writeHead` so it can set `X-Response-Time` just before the headers are sent.
3. It listens for the response's `finish` event (or `close`, if the client aborts) to work out the duration.
4. It builds a log entry, updates the stats, emits events, and writes the formatted line to the stream.

## Versioning

reqpulse follows [Semantic Versioning](https://semver.org/) (`MAJOR.MINOR.PATCH`):

- **PATCH** (`1.0.x`): bug fixes that change no behaviour you rely on
- **MINOR** (`1.x.0`): new options or features that stay backwards compatible
- **MAJOR** (`x.0.0`): breaking changes to the API or log entry shape

Every release is listed in the [CHANGELOG](./CHANGELOG.md) and tagged on GitHub (for example `v1.0.0`).

## Contributing

```bash
git clone https://github.com/SIDD-builds/reqpulse.git
cd reqpulse
npm install
npm test          # runs the node:test suite (CJS + ESM)
npm run demo      # starts the CLI demo server
npm run example   # starts the Express example app
```

Issues and pull requests are welcome. Please add a test for any change you make and note it under `[Unreleased]` in the CHANGELOG.

## License

MIT © Siddhanth Shiraguppi
