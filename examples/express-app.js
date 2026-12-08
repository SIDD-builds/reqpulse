'use strict';

// Run with: npm run example   (then open http://localhost:3000)
const express = require('express');
const reqpulse = require('../src/index.js'); // in your project: require('@siddd18/reqpulse')

const app = express();
const logger = reqpulse({ format: 'dev', slowThreshold: 300 });

app.use(logger);

logger.events.on('slow', (e) => console.warn(`⚠ ${e.method} ${e.url} took ${e.durationMs}ms`));
logger.events.on('serverError', (e) => console.error(`✖ ${e.url} returned ${e.status}`));

app.get('/', (req, res) => res.send('Hello!'));
app.get('/users/:id', (req, res) => res.json({ id: req.params.id, name: 'Sid' }));
app.get('/slow', (req, res) => setTimeout(() => res.send('done'), 500));
app.get('/boom', () => {
  throw new Error('boom');
});
app.get('/stats', (req, res) => res.json(logger.stats()));

app.listen(3000, () => console.log('Example app → http://localhost:3000'));
