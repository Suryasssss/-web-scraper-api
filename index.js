import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { extractContent, extractSEO, extractContacts } from './src/extractor.js';

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.API_KEY || null;
const TIMEOUT = parseInt(process.env.REQUEST_TIMEOUT_MS || '15000', 10);
const RATE_LIMIT_WINDOW = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '60000', 10);
const RATE_LIMIT_MAX = parseInt(process.env.RATE_LIMIT_PER_MINUTE || '60', 10);

// ─── Middleware ───

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: RATE_LIMIT_WINDOW,
  max: RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Rate limit exceeded. Please try again later.' },
});
app.use('/api/', limiter);

// Optional API key authentication
function authMiddleware(req, res, next) {
  if (!API_KEY) return next();
  const key = req.headers['x-api-key'] || req.query.api_key;
  if (key !== API_KEY) {
    return res.status(401).json({
      error: 'Unauthorized. Provide a valid API key via x-api-key header or ?api_key= query parameter.',
    });
  }
  next();
}

app.use('/api/', authMiddleware);

// ─── Routes ───

app.get('/', (req, res) => {
  res.json({
    name: 'Web Scraper API',
    version: '1.0.0',
    status: 'running',
    endpoints: {
      extract: 'POST /api/extract - Extract clean article content from a URL',
      seo: 'POST /api/seo - Extract SEO metadata from a URL',
      contacts: 'POST /api/contacts - Extract contact info from a URL',
      batch: 'POST /api/batch - Extract from multiple URLs at once',
    },
    docs: 'See README.md for full documentation',
  });
});

app.post('/api/extract', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'Missing required field: url' });
    }
    validateUrl(url);
    const result = await extractContent(url, TIMEOUT);
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/seo', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'Missing required field: url' });
    }
    validateUrl(url);
    const result = await extractSEO(url, TIMEOUT);
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/contacts', async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) {
      return res.status(400).json({ error: 'Missing required field: url' });
    }
    validateUrl(url);
    const result = await extractContacts(url, TIMEOUT);
    res.json(result);
  } catch (err) {
    handleError(res, err);
  }
});

app.post('/api/batch', async (req, res) => {
  try {
    const { urls, type } = req.body;
    if (!urls || !Array.isArray(urls) || urls.length === 0) {
      return res.status(400).json({ error: 'Missing required field: urls (array of strings)' });
    }
    if (urls.length > 50) {
      return res.status(400).json({ error: 'Maximum 50 URLs per batch request' });
    }

    // Validate all URLs first
    for (const url of urls) {
      try { validateUrl(url); }
      catch (err) { return res.status(400).json({ error: err.message }); }
    }

    const extractType = type || 'extract';
    const results = await Promise.allSettled(
      urls.map(url => {
        if (extractType === 'seo') return extractSEO(url, TIMEOUT);
        if (extractType === 'contacts') return extractContacts(url, TIMEOUT);
        return extractContent(url, TIMEOUT);
      })
    );

    const data = results.map((r, i) => {
      if (r.status === 'fulfilled') return r.value;
      return {
        success: false,
        status: 'error',
        url: urls[i],
        error: r.reason?.message || 'Unknown error',
      };
    });

    const succeeded = data.filter(d => d.status === 'ok').length;
    const failed = data.filter(d => d.status === 'error').length;

    res.json({
      success: true,
      total: urls.length,
      succeeded,
      failed,
      data,
    });
  } catch (err) {
    handleError(res, err);
  }
});

// ─── Helpers ───

function validateUrl(url) {
  if (typeof url !== 'string' || url.trim().length === 0) {
    throw new Error('URL must be a non-empty string');
  }
  try {
    const parsed = new URL(url.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('URL must use HTTP or HTTPS protocol');
    }
  } catch (err) {
    if (err.message.includes('URL must use')) throw err;
    throw new Error('Invalid URL format: ' + url);
  }
}

function handleError(res, err) {
  console.error('[API Error]', err.message);
  const status =
    err.message.includes('timed out') ? 408 :
    err.message.includes('Invalid URL') || err.message.includes('URL must') ? 400 :
    err.message.includes('HTTP 4') ? 400 :
    err.message.includes('HTTP 5') ? 502 :
    500;
  res.status(status).json({
    success: false,
    status: 'error',
    error: err.message,
    tip: err.message.includes('timed out')
      ? 'The page took too long to respond. Try a different URL or increase REQUEST_TIMEOUT_MS.'
      : 'Make sure the URL is accessible and try again.',
  });
}

app.listen(PORT, () => {
  console.log('');
  console.log('  =========================================');
  console.log('    Web Scraper API v1.0.0');
  console.log('    Clean, structured data extraction');
  console.log('  =========================================');
  console.log('');
  console.log('  Server:   http://localhost:' + PORT);
  console.log('  Health:   GET  http://localhost:' + PORT + '/');
  console.log('  Extract:  POST /api/extract  { "url": "..." }');
  console.log('  SEO:      POST /api/seo      { "url": "..." }');
  console.log('  Contacts: POST /api/contacts  { "url": "..." }');
  console.log('  Batch:    POST /api/batch     { "urls": [...], "type": "..." }');
  console.log('');
  console.log('  Rate limit: ' + RATE_LIMIT_MAX + ' req/min per IP');
  if (API_KEY) console.log('  Auth:      API key required (x-api-key header)');
  console.log('');
});
