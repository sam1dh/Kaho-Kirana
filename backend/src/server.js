import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { createStore } from './store/index.js';
import { buildRouter } from './routes.js';
import { llmInfo } from './llm.js';
import { sttInfo } from './stt.js';
import { ttsInfo } from './tts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.disable('x-powered-by');
app.use(cors({ origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true }));
app.use(express.json({ limit: '1mb' }));

const store = await createStore();
app.use('/api', buildRouter(store));

// Serve the built PWA from the same service (one Render web service, one URL, no CORS).
const dist = path.resolve(__dirname, '../../frontend/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, { maxAge: '1h', index: false }));
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.use((err, req, res, next) => {
  if (!err.expose) console.error(err);
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'Server error', code: err.code });
});

const port = Number(process.env.PORT || 8787);
app.listen(port, () => {
  console.log(`Kaho Kirana API on :${port} | store=${store.kind} | llm=${llmInfo()} | stt=${sttInfo()} | tts=${ttsInfo()}`);
});
