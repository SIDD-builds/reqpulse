'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { Writable } = require('node:stream');
const express = require('express');
const reqpulse = require('../src/index.js');

/** A writable stream that collects log lines in memory. */
function memoryStream() {
  const lines = [];
  const stream = new Writable({
    write(chunk, _enc, cb) {
      lines.push(chunk.toString().trim());
      cb();
    },
  });
  stream.lines = lines;
  return stream;
}

/** Start a server on a random port, run fn(baseUrl), then close. */
async function withServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise((r) => server.listen(0, r));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

const tick = () => new Promise((r) => setImmediate(r));

describe('reqpulse with plain node:http', () => {
  test('logs method, url, status in tiny format', async () => {
    const stream = memoryStream();
    const logger = reqpulse({ format: 'tiny', stream });
    await withServer(
      (req, res) => logger(req, res, () => res.end('ok')),
      async (base) => {
        await fetch(`${base}/hello`);
        await tick();
      }
    );
    assert.equal(stream.lines.length, 1);
    assert.match(stream.lines[0], /^GET \/hello 200 \d+(\.\d+)?m?s$/);
  });

  test('adds X-Response-Time header by default', async () => {
    const logger = reqpulse({ silent: true });
    await withServer(
      (req, res) => logger(req, res, () => res.end('ok')),
      async (base) => {
        const r = await fetch(base);
        assert.match(r.headers.get('x-response-time'), /^\d+\.\d{2}ms$/);
      }
    );
  });

  test('header can be disabled', async () => {
    const logger = reqpulse({ silent: true, responseTimeHeader: false });
    await withServer(
      (req, res) => logger(req, res, () => res.end('ok')),
      async (base) => {
        const r = await fetch(base);
        assert.equal(r.headers.get('x-response-time'), null);
      }
    );
  });

  test('json format produces parseable entries', async () => {
    const stream = memoryStream();
    const logger = reqpulse({ format: 'json', stream });
    await withServer(
      (req, res) => logger(req, res, () => {
        res.statusCode = 404;
        res.end();
      }),
      async (base) => {
        await fetch(`${base}/nope`);
        await tick();
      }
    );
    const entry = JSON.parse(stream.lines[0]);
    assert.equal(entry.method, 'GET');
    assert.equal(entry.url, '/nope');
    assert.equal(entry.status, 404);
    assert.equal(typeof entry.durationMs, 'number');
    assert.equal(entry.slow, false);
  });
});

describe('reqpulse with Express', () => {
  function makeApp(logger) {
    const app = express();
    app.use(logger);
    app.get('/', (req, res) => res.send('home'));
    app.get('/users/:id', (req, res) => res.json({ id: req.params.id }));
    app.get('/slow', (req, res) => setTimeout(() => res.send('slow'), 60));
    app.get('/boom', () => {
      throw new Error('boom');
    });
    app.use((err, req, res, _next) => res.status(500).send('error'));
    return app;
  }

  test('logs routes with params and collects stats', async () => {
    const stream = memoryStream();
    const logger = reqpulse({ format: 'tiny', stream });
    await withServer(makeApp(logger), async (base) => {
      await fetch(`${base}/`);
      await fetch(`${base}/users/42`);
      await fetch(`${base}/missing`);
      await fetch(`${base}/boom`);
      await tick();
    });

    assert.equal(stream.lines.length, 4);
    assert.match(stream.lines[1], /^GET \/users\/42 200/);

    const s = logger.stats();
    assert.equal(s.total, 4);
    assert.deepEqual(s.byStatus, { '2xx': 2, '4xx': 1, '5xx': 1 });
    assert.deepEqual(s.byMethod, { GET: 4 });
    assert.ok(s.avgDurationMs >= 0);
  });

  test('emits request, slow and serverError events', async () => {
    const logger = reqpulse({ silent: true, slowThreshold: 50 });
    const seen = { request: 0, slow: [], serverError: [] };
    logger.events.on('request', () => seen.request++);
    logger.events.on('slow', (e) => seen.slow.push(e.url));
    logger.events.on('serverError', (e) => seen.serverError.push(e.status));

    await withServer(makeApp(logger), async (base) => {
      await fetch(`${base}/`);
      await fetch(`${base}/slow`);
      await fetch(`${base}/boom`);
      await tick();
    });

    assert.equal(seen.request, 3);
    assert.deepEqual(seen.slow, ['/slow']);
    assert.deepEqual(seen.serverError, [500]);
    assert.equal(logger.stats().slow, 1);
  });

  test('skip() suppresses log lines but still counts stats', async () => {
    const stream = memoryStream();
    const logger = reqpulse({ format: 'tiny', stream, skip: (req) => req.url === '/' });
    await withServer(makeApp(logger), async (base) => {
      await fetch(`${base}/`);
      await fetch(`${base}/users/1`);
      await tick();
    });
    assert.equal(stream.lines.length, 1);
    assert.equal(logger.stats().total, 2);
  });

  test('custom format function and reset()', async () => {
    const stream = memoryStream();
    const logger = reqpulse({ stream, format: (e) => `[${e.status}] ${e.url}` });
    await withServer(makeApp(logger), async (base) => {
      await fetch(`${base}/users/7`);
      await tick();
    });
    assert.deepEqual(stream.lines, ['[200] /users/7']);
    logger.reset();
    assert.equal(logger.stats().total, 0);
  });
});

describe('options validation & helpers', () => {
  test('throws on unknown format', () => {
    assert.throws(() => reqpulse({ format: 'fancy' }), /unknown format/);
  });

  test('throws on bad slowThreshold', () => {
    assert.throws(() => reqpulse({ slowThreshold: -1 }), /slowThreshold/);
  });

  test('dev format has no ANSI codes when color is false', async () => {
    const stream = memoryStream();
    const logger = reqpulse({ stream, color: false });
    await withServer(
      (req, res) => logger(req, res, () => res.end()),
      async (base) => {
        await fetch(base);
        await tick();
      }
    );
    assert.doesNotMatch(stream.lines[0], /\x1b\[/);
    assert.match(stream.lines[0], /GET\s+\/ 200/);
  });

  test('formatDuration', () => {
    assert.equal(reqpulse.formatDuration(0.5), '0.50ms');
    assert.equal(reqpulse.formatDuration(12.34), '12.3ms');
    assert.equal(reqpulse.formatDuration(1500), '1.50s');
  });

  test('named and default exports point to the same function', () => {
    assert.equal(reqpulse.reqpulse, reqpulse);
    assert.equal(reqpulse.default, reqpulse);
  });
});
