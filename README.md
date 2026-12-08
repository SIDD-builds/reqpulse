# reqpulse ⚡

> Zero-dependency request logger + timing middleware for **Express** and plain **Node.js `http`**.

[![npm](https://img.shields.io/npm/v/reqpulse.svg)](https://www.npmjs.com/package/reqpulse)
![license](https://img.shields.io/npm/l/reqpulse.svg)
![node](https://img.shields.io/node/v/reqpulse.svg)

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

## Install

```bash
npm install reqpulse
```

## Quick start (Express)

```js
const express = require('express');
const reqpulse = require('reqpulse');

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
const reqpulse = require('reqpulse');

const logger = reqpulse({ format: 'tiny' });

http.createServer((req, res) => {
  logger(req, res, () => res.end('ok'));
}).listen(3000);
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

## CLI demo

To see it working without writing any code:

```bash
npx reqpulse --port 3000 --format dev --slow 500
```

Then visit `/`, `/slow`, `/missing`, `/boom` and `/stats`.

## How it works

1. The middleware records a start time with `process.hrtime.bigint()` and calls `next()`.
2. It wraps `res.writeHead` so it can set `X-Response-Time` just before the headers are sent.
3. It listens for the response's `finish` event (or `close`, if the client aborts) to work out the duration.
4. It builds a log entry, updates the stats, emits events, and writes the formatted line to the stream.

## Development

```bash
npm test          # runs the node:test suite (13 tests)
npm run demo      # starts the CLI demo server
npm run example   # starts the Express example app
```

## License

MIT © Siddhanth Shiraguppi
