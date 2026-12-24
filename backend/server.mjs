import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import { verifyCallerToken } from './firebaseAdmin.mjs';
import {
  GROQ_MODEL,
  runHRAgent,
  runAnalyticsAgent,
  runComplaintTriageAgent,
  runSingleGroqCall,
} from './agent/hrAgent.mjs';

for (const envFile of ['.env', '.env.local']) {
  if (fs.existsSync(envFile)) {
    try {
      process.loadEnvFile(envFile);
    } catch {
      // Ignore if already loaded or unreadable
    }
  }
}

const app = express();
const PORT = Number(process.env.AI_BACKEND_PORT || 8787);

app.use(cors());
app.use(express.json({ limit: '256kb' }));

// Simple per-user/IP rate limiter (30 requests per 60s)
const rateMap = new Map();
function rateLimit(req, res, next) {
  const key = req.caller?.uid || req.ip || 'anon';
  const now = Date.now();
  const entry = rateMap.get(key) || { count: 0, resetAt: now + 60_000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  entry.count += 1;
  rateMap.set(key, entry);
  if (entry.count > 30) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please wait a minute.' });
  }
  next();
}

// Structured request logger
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        method: req.method,
        path: req.path,
        status: res.statusCode,
        durationMs: Date.now() - start,
      })
    );
  });
  next();
});

async function requireAuth(req, res, next) {
  try {
    req.caller = await verifyCallerToken(req.headers.authorization);
    next();
  } catch (err) {
    res.status(err.status || 401).json({ error: err.message || 'Unauthorized' });
  }
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    model: GROQ_MODEL,
    groqConfigured: Boolean(process.env.GROQ_API_KEY),
  });
});

app.post('/api/ai/agent', requireAuth, rateLimit, async (req, res) => {
  const question = String(req.body?.question || '').trim();
  if (!question) {
    return res.status(400).json({ error: 'question is required' });
  }
  try {
    const result = await Promise.race([
      runHRAgent({ question, caller: req.caller }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Agent request timed out')), 25_000)),
    ]);
    res.json({
      ...result,
      disclosure: `Processed by ENKONIX HR Agent (${result.model}, mode=${result.mode}) using read-only permission-checked tools.`,
    });
  } catch (err) {
    console.error('Agent error:', err);
    res.status(500).json({ error: err.message || 'Agent execution failed' });
  }
});

app.post('/api/ai/analyze-agent', requireAuth, rateLimit, async (req, res) => {
  const { feature, employeeId, department, metrics } = req.body || {};
  if (!feature) {
    return res.status(400).json({ error: 'feature is required' });
  }
  try {
    const result = await Promise.race([
      runAnalyticsAgent({ feature, employeeId, department, metrics, caller: req.caller }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Analytics agent timed out')), 25_000)),
    ]);
    res.json({
      ...result,
      disclosure: `Processed by ENKONIX LangChain Analytics Agent (${result.model}, mode=${result.mode}) using read-only permission-checked tools.`,
    });
  } catch (err) {
    console.error('Analytics agent error:', err);
    res.status(500).json({ error: err.message || 'Analytics agent failed' });
  }
});

app.post('/api/ai/sentiment', requireAuth, rateLimit, async (req, res) => {
  const text = String(req.body?.text || req.body?.description || '').trim();
  const subject = String(req.body?.subject || '').trim();
  const employeeId = req.body?.employeeId;
  if (!text && !subject) {
    return res.status(400).json({ error: 'text is required' });
  }
  try {
    const result = await runComplaintTriageAgent({
      subject,
      description: text,
      employeeId,
      caller: req.caller,
    });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message || 'Sentiment agent call failed' });
  }
});

app.post('/api/ai/explain', requireAuth, rateLimit, async (req, res) => {
  const { metric, data, employeeId, department } = req.body || {};
  if (!metric) {
    return res.status(400).json({ error: 'metric is required' });
  }
  try {
    const result = await runAnalyticsAgent({
      feature: metric,
      employeeId,
      department,
      metrics: data,
      caller: req.caller,
    });
    res.json({
      result: result.analysis,
      explanation: result.analysis,
      toolsUsed: result.toolsUsed,
      mode: result.mode,
      model: result.model,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Explain agent call failed' });
  }
});

app.listen(PORT, '127.0.0.1', () => {
  console.log(`ENKONIX AI Backend listening on http://127.0.0.1:${PORT} (model=${GROQ_MODEL})`);
});
