'use strict';

// Run with: node examples/plain-http.js
const http = require('node:http');
const reqpulse = require('../src/index.js'); // in your project: require('@siddd18/reqpulse')

const logger = reqpulse({ format: 'tiny' });

http
  .createServer((req, res) => {
    logger(req, res, () => {
      res.setHeader('Content-Type', 'text/plain');
      res.end(`You hit ${req.url}\n`);
    });
  })
  .listen(3000, () => console.log('Plain http server → http://localhost:3000'));
