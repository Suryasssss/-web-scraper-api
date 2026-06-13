# Web Scraper API 🕸️

Clean, structured data extraction from any URL. Turn any webpage into structured JSON.

> **Build once, sell forever.** Deploy this API on your own server or use it as a ready-made product for your clients.

## Features

- **📄 Content Extraction** — Extract clean article text, title, author, and publish date from any webpage using Mozilla's Readability engine
- **🔍 SEO Analysis** — Extract meta tags, Open Graph data, canonical URLs, heading structure, and link counts
- **📞 Contact Finder** — Automatically discover email addresses, phone numbers, and social media profiles
- **⚡ Batch Processing** — Extract data from up to 50 URLs in a single request
- **🔒 API Key Auth** — Optional security layer to protect your endpoint
- **🌐 Smart Timeouts** — Automatic timeout handling for unresponsive pages

## Quick Start

### 1. Install

```bash
npm install
cp .env.example .env
```

### 2. Start

```bash
npm start
# Server runs on http://localhost:3000
```

### 3. Use It

```bash
# Extract article content
curl -X POST http://localhost:3000/api/extract \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/article"}'

# Extract SEO metadata
curl -X POST http://localhost:3000/api/seo \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com"}'

# Find contact info
curl -X POST http://localhost:3000/api/contacts \
  -H "Content-Type: application/json" \
  -d '{"url": "https://example.com/contact"}'

# Batch extract
curl -X POST http://localhost:3000/api/batch \
  -H "Content-Type: application/json" \
  -d '{"urls": ["https://example.com/1", "https://example.com/2"], "type": "extract"}'
```

## API Reference

### POST `/api/extract`
Extract clean article content from a URL.

**Request:**
```json
{
  "url": "https://example.com/article"
}
```

**Response:**
```json
{
  "success": true,
  "url": "https://example.com/article",
  "title": "Article Title",
  "author": "John Doe",
  "content": "<html>...</html>",
  "textContent": "Clean readable text...",
  "excerpt": "Brief description...",
  "length": 5432,
  "siteName": "Example Site",
  "publishedDate": "2025-01-15T10:00:00Z",
  "wordCount": 845
}
```

### POST `/api/seo`
Extract SEO metadata.

**Response:**
```json
{
  "success": true,
  "url": "https://example.com",
  "title": "Page Title",
  "description": "Meta description",
  "keywords": "keyword1, keyword2",
  "ogImage": "https://example.com/image.jpg",
  "h1Tags": ["Main Heading"],
  "links": { "internal": 15, "external": 8 }
}
```

### POST `/api/contacts`
Find contact information.

**Response:**
```json
{
  "success": true,
  "url": "https://example.com",
  "emails": ["contact@example.com"],
  "phones": ["+1-555-123-4567"],
  "socialMedia": {
    "linkedin": ["https://linkedin.com/company/example"],
    "twitter": ["https://twitter.com/example"]
  }
}
```

### POST `/api/batch`
Process multiple URLs at once.

**Request:**
```json
{
  "urls": ["https://example.com/1", "https://example.com/2"],
  "type": "extract"
}
```

**Types:** `extract` (default), `seo`, `contacts`

## Use Cases

| Industry | Use Case |
|----------|----------|
| **Content Marketing** | Extract articles for analysis, republishing, or curation |
| **SEO Agencies** | Audit client sites for meta tags, headings, and structure |
| **Lead Generation** | Scrape contact pages for emails and phone numbers |
| **AI Training** | Collect clean web content for LLM training datasets |
| **Research** | Batch-export data from multiple sources for analysis |
| **Competitive Intel** | Monitor competitor websites for content changes |

## Deployment

### Deploy to Railway (1-click)

```bash
npm install
```

Set `PORT` to the platform's port and deploy.

### Deploy to Render

Same process — this is a standard Node.js Express app.

### Deploy to Apify

This API can be wrapped as an Apify Actor for the Apify Store marketplace.

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | Server port |
| `API_KEY` | (none) | If set, all requests must include `x-api-key` header |
| `REQUEST_TIMEOUT_MS` | `15000` | Max milliseconds to wait for a page to load |
| `MAX_CONTENT_LENGTH` | `500000` | Max response size in bytes |

## Pricing Ideas

| Tier | Price | Requests |
|------|-------|----------|
| Free | $0 | 100/month |
| Basic | $19/mo | 5,000/month |
| Pro | $49/mo | 50,000/month |
| Enterprise | $199/mo | Unlimited |

## License

MIT — use it, sell it, modify it. This is a product you can white-label and resell.
