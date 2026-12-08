'use strict';

const { EventEmitter } = require('node:events');

const COLORS = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  magenta: '\x1b[35m',
};

/**
 * Pick a colour for an HTTP status code.
 * 2xx green, 3xx cyan, 4xx yellow, 5xx red.
 */
function statusColor(status) {
  if (status >= 500) return COLORS.red;
  if (status >= 400) return COLORS.yellow;
  if (status >= 300) return COLORS.cyan;
  return COLORS.green;
}

/** Format milliseconds nicely: 0.42ms, 12.3ms, 1.24s */
function formatDuration(ms) {
  if (ms < 1) return `${ms.toFixed(2)}ms`;
  if (ms < 1000) return `${ms.toFixed(1)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

const FORMATS = {
  dev(entry, useColor) {
    const c = useColor ? COLORS : new Proxy({}, { get: () => '' });
    const slow = entry.slow ? ` ${c.magenta}SLOW${c.reset}` : '';
    return (
      `${c.dim}${entry.timestamp}${c.reset} ` +
      `${entry.method.padEnd(6)} ${entry.url} ` +
      `${useColor ? statusColor(entry.status) : ''}${entry.status}${c.reset} ` +
      `${c.dim}${formatDuration(entry.durationMs)}${c.reset}${slow}`
    );
  },
  tiny(entry) {
    return `${entry.method} ${entry.url} ${entry.status} ${formatDuration(entry.durationMs)}`;
  },
  json(entry) {
    return JSON.stringify(entry);
  },
};

/**
 * Create a request-logging middleware.
 *
 * @param {object}   [options]
 * @param {'dev'|'tiny'|'json'|Function} [options.format='dev']  Built-in format name or (entry) => string
 * @param {{write: Function}} [options.stream=process.stdout]   Where log lines go (any writable stream)
 * @param {Function} [options.skip]          (req, res) => boolean — return true to skip logging
 * @param {number}   [options.slowThreshold=1000]  Requests slower than this (ms) are flagged slow
 * @param {boolean}  [options.responseTimeHeader=true]  Add X-Response-Time header
 * @param {boolean}  [options.color]          Force colours on/off (default: auto-detect TTY)
 * @param {boolean}  [options.silent=false]   Don't write logs; only emit events / collect stats
 * @returns {Function & {events: EventEmitter, stats: Function, reset: Function}}
 */
function reqpulse(options = {}) {
  const {
    format = 'dev',
    stream = process.stdout,
    skip = null,
    slowThreshold = 1000,
    responseTimeHeader = true,
    silent = false,
  } = options;

  const formatter = typeof format === 'function' ? format : FORMATS[format];
  if (!formatter) {
    throw new TypeError(
      `reqpulse: unknown format "${format}". Use one of: ${Object.keys(FORMATS).join(', ')} or a function.`
    );
  }
  if (typeof slowThreshold !== 'number' || slowThreshold < 0) {
    throw new TypeError('reqpulse: slowThreshold must be a non-negative number');
  }

  const useColor = options.color !== undefined ? Boolean(options.color) : Boolean(stream && stream.isTTY);
  const events = new EventEmitter();

  let stats = createEmptyStats();

  function middleware(req, res, next) {
    const start = process.hrtime.bigint();

    // Must set header before the response is sent, so wrap writeHead.
    if (responseTimeHeader) {
      const originalWriteHead = res.writeHead;
      res.writeHead = function writeHeadWithTiming(...args) {
        if (!res.headersSent) {
          const ms = Number(process.hrtime.bigint() - start) / 1e6;
          res.setHeader('X-Response-Time', `${ms.toFixed(2)}ms`);
        }
        return originalWriteHead.apply(this, args);
      };
    }

    let done = false;
    const onDone = (aborted) => {
      if (done) return;
      done = true;

      const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
      const entry = {
        timestamp: new Date().toISOString(),
        method: req.method,
        url: req.originalUrl || req.url,
        status: aborted ? 499 : res.statusCode,
        durationMs: Math.round(durationMs * 100) / 100,
        slow: durationMs >= slowThreshold,
        aborted,
        contentLength: Number(res.getHeader('content-length')) || null,
        userAgent: req.headers['user-agent'] || null,
      };

      record(entry);
      events.emit('request', entry);
      if (entry.slow) events.emit('slow', entry);
      if (entry.status >= 500) events.emit('serverError', entry);

      if (silent || (skip && skip(req, res))) return;
      try {
        stream.write(formatter(entry, useColor) + '\n');
      } catch (err) {
        events.emit('logError', err);
      }
    };

    res.on('finish', () => onDone(false));
    res.on('close', () => onDone(!res.writableFinished));

    if (typeof next === 'function') next();
  }

  function record(entry) {
    stats.total += 1;
    stats.totalDurationMs += entry.durationMs;
    stats.maxDurationMs = Math.max(stats.maxDurationMs, entry.durationMs);
    if (entry.slow) stats.slow += 1;
    const bucket = `${Math.floor(entry.status / 100)}xx`;
    stats.byStatus[bucket] = (stats.byStatus[bucket] || 0) + 1;
    stats.byMethod[entry.method] = (stats.byMethod[entry.method] || 0) + 1;
  }

  middleware.events = events;
  middleware.stats = () => ({
    total: stats.total,
    slow: stats.slow,
    avgDurationMs: stats.total ? Math.round((stats.totalDurationMs / stats.total) * 100) / 100 : 0,
    maxDurationMs: stats.maxDurationMs,
    byStatus: { ...stats.byStatus },
    byMethod: { ...stats.byMethod },
  });
  middleware.reset = () => {
    stats = createEmptyStats();
  };

  return middleware;
}

function createEmptyStats() {
  return { total: 0, slow: 0, totalDurationMs: 0, maxDurationMs: 0, byStatus: {}, byMethod: {} };
}

module.exports = reqpulse;
module.exports.reqpulse = reqpulse;
module.exports.default = reqpulse;
module.exports.formatDuration = formatDuration;
module.exports.FORMATS = Object.freeze(Object.keys(FORMATS));
