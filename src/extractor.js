import { JSDOM } from 'jsdom';
import { Readability } from '@mozilla/readability';

const HTTP_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-US,en;q=0.5',
};

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: HTTP_HEADERS,
    });

    if (!response.ok) {
      // Retry once on 429 or 5xx
      if (response.status === 429 || response.status >= 500) {
        await new Promise(r => setTimeout(r, 1000));
        const retry = await fetch(url, { signal: controller.signal, headers: HTTP_HEADERS });
        if (!retry.ok) {
          throw new Error(`HTTP ${retry.status}: ${retry.statusText}`);
        }
        return retry;
      }
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return response;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new Error('Request timed out after ' + timeoutMs + 'ms');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export async function extractContent(url, timeoutMs = 15000) {
  const response = await fetchWithTimeout(url, timeoutMs);
  const html = await response.text();
  const dom = new JSDOM(html, { url });
  const reader = new Readability(dom.window.document);
  const article = reader.parse();

  return {
    success: true,
    status: 'ok',
    url,
    title: article?.title || getMetaContent(dom.window.document, 'og:title') || '',
    author: article?.byline || getMetaContent(dom.window.document, 'author') || null,
    content: article?.content || '',
    textContent: article?.textContent?.trim() || '',
    excerpt: article?.excerpt || getMetaContent(dom.window.document, 'description') || '',
    length: article?.textContent?.length || 0,
    siteName: getMetaContent(dom.window.document, 'og:site_name') || new URL(url).hostname,
    publishedDate: article?.publishedTime || getMetaContent(dom.window.document, 'article:published_time') || null,
    wordCount: article?.textContent ? article.textContent.split(/\s+/).filter(Boolean).length : 0,
  };
}

export async function extractSEO(url, timeoutMs = 15000) {
  const response = await fetchWithTimeout(url, timeoutMs);
  const html = await response.text();
  const dom = new JSDOM(html, { url });
  const doc = dom.window.document;
  const baseUrl = new URL(url);

  return {
    success: true,
    status: 'ok',
    url,
    title: getMetaContent(doc, 'og:title') || doc.title || '',
    description: getMetaContent(doc, 'description') || '',
    keywords: getMetaContent(doc, 'keywords') || '',
    ogImage: getMetaContent(doc, 'og:image') || null,
    ogType: getMetaContent(doc, 'og:type') || null,
    canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || url,
    favicon: doc.querySelector('link[rel="icon"]')?.getAttribute('href') ||
             doc.querySelector('link[rel="shortcut icon"]')?.getAttribute('href') || null,
    robots: getMetaContent(doc, 'robots') || null,
    language: doc.documentElement.getAttribute('lang') || null,
    h1Tags: Array.from(doc.querySelectorAll('h1')).map(h => h.textContent?.trim()).filter(Boolean),
    h2Tags: Array.from(doc.querySelectorAll('h2')).map(h => h.textContent?.trim()).filter(Boolean),
    links: countLinks(doc, url, baseUrl),
  };
}

export async function extractContacts(url, timeoutMs = 15000) {
  const response = await fetchWithTimeout(url, timeoutMs);
  const html = await response.text();
  const text = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');

  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const emails = [...new Set(text.match(emailRegex) || [])];

  const phoneRegex = /(?:\+\d{1,3}[\s.-]?)?\(?\d{2,4}\)?[\s.-]?\d{3,4}[\s.-]?\d{3,4}/g;
  const phones = [...new Set((text.match(phoneRegex) || []).filter(p => p.length >= 7))];

  const socialPatterns = {
    linkedin: /linkedin\.com\/[a-zA-Z0-9_-]+/g,
    twitter: /twitter\.com\/[a-zA-Z0-9_-]+|x\.com\/[a-zA-Z0-9_-]+/g,
    github: /github\.com\/[a-zA-Z0-9_-]+/g,
    facebook: /facebook\.com\/[a-zA-Z0-9_-]+/g,
  };

  const social = {};
  for (const [platform, pattern] of Object.entries(socialPatterns)) {
    const matches = text.match(pattern);
    if (matches) {
      social[platform] = [...new Set(matches)].map(m => 'https://' + m);
    }
  }

  return {
    success: true,
    status: 'ok',
    url,
    emails: emails.slice(0, 50),
    phones: phones.slice(0, 20),
    socialMedia: social,
  };
}

function getMetaContent(doc, name) {
  const selectors = [
    `meta[name="${name}"]`,
    `meta[property="${name}"]`,
    `meta[itemprop="${name}"]`,
  ];
  for (const selector of selectors) {
    const el = doc.querySelector(selector);
    if (el?.getAttribute('content')) return el.getAttribute('content');
  }
  return null;
}

function countLinks(doc, pageUrl, baseUrl) {
  let internal = 0;
  let external = 0;

  for (const a of doc.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href').trim();
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) continue;

    // Protocol-relative URL
    if (href.startsWith('//')) {
      if (href.slice(2).startsWith(baseUrl.hostname)) {
        internal++;
      } else {
        external++;
      }
      continue;
    }

    // Absolute URL
    if (href.startsWith('http://') || href.startsWith('https://')) {
      if (href.startsWith(pageUrl) || href.includes(baseUrl.hostname)) {
        internal++;
      } else {
        external++;
      }
      continue;
    }

    // Relative URL (starts with / or .)
    if (href.startsWith('/') || href.startsWith('./') || href.startsWith('../') || !href.includes('://')) {
      internal++;
      continue;
    }

    external++;
  }

  return { internal, external };
}
