'use strict';

// Writes JSON log lines to access.log instead of the console.
// Run with: node examples/file-logging.js
const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const reqpulse = require('../src/index.js'); // in your project: require('@siddd18/reqpulse')

const app = express();
const stream = fs.createWriteStream(path.join(__dirname, 'access.log'), { flags: 'a' });

app.use(
  reqpulse({
    format: 'json',
    stream,
    skip: (req) => req.url === '/health', // don't log health checks
  })
);

app.get('/', (req, res) => res.send('Check examples/access.log'));
app.get('/health', (req, res) => res.send('ok'));

app.listen(3000, () => console.log('Logging to examples/access.log → http://localhost:3000'));
