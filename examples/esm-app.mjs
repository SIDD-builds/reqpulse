// ES module usage. Run with: node examples/esm-app.mjs
import express from 'express';
import reqpulse from '../src/index.mjs'; // in your project: import reqpulse from '@siddd18/reqpulse'

const app = express();
const logger = reqpulse({ format: 'dev' });

app.use(logger);
app.get('/', (req, res) => res.send('Hello from ESM!'));
app.get('/stats', (req, res) => res.json(logger.stats()));

app.listen(3000, () => console.log('ESM example → http://localhost:3000'));
