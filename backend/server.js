const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const compression = require('compression');
const multer = require('multer');
const sharp = require('sharp');
const axios = require('axios');
const path = require('path');
const fs = require('fs');
const slugify = require('slugify');
const { SitemapStream, streamToPromise } = require('sitemap');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;
const SITE_URL = process.env.SITE_URL || '';
const CANONICAL_HOST = (process.env.CANONICAL_HOST || '').trim().toLowerCase();
const FORCE_HTTPS = process.env.FORCE_HTTPS === 'true';

// Middleware
app.set('trust proxy', 1);
app.use((req, res, next) => {
  if (process.env.NODE_ENV !== 'production') return next();

  const forwardedProto = (req.headers['x-forwarded-proto'] || req.protocol || 'http')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const rawHost = String(req.headers['x-forwarded-host'] || req.get('host') || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const hostWithoutPort = rawHost.replace(/:\d+$/, '');

  const needsHttpsRedirect = FORCE_HTTPS && forwardedProto !== 'https';
  const needsHostRedirect = CANONICAL_HOST && hostWithoutPort !== CANONICAL_HOST;

  if (!needsHttpsRedirect && !needsHostRedirect) {
    return next();
  }

  const destinationHost = CANONICAL_HOST || hostWithoutPort;
  const destinationProto = FORCE_HTTPS ? 'https' : forwardedProto || 'http';
  return res.redirect(308, `${destinationProto}://${destinationHost}${req.originalUrl}`);
});
app.use(compression({
  level: 6,
  threshold: 1024,
  filter: (req, res) => {
    if (req.headers['x-no-compression']) return false;
    return compression.filter(req, res);
  }
}));
app.use(cors());
app.use(express.json());
// Serve static files - this needs to be accessible via the returned absolute URLs
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  maxAge: '365d',
  immutable: true,
  etag: true,
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
}));

// MongoDB Connection
if (process.env.MONGO_URI) {
  mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB connection error:', err));
}

const Post = require('./models/Post');
const memoryPosts = [];
let memoryIdCounter = 1;

function listPostsFromMemory() {
  return [...memoryPosts].sort(
    (a, b) =>
      new Date(b.updatedAt || b.createdAt).getTime() -
      new Date(a.updatedAt || a.createdAt).getTime()
  );
}

function findMemoryPostById(id) {
  return memoryPosts.find((post) => String(post._id) === String(id));
}

function findMemoryPostBySlug(slug) {
  return memoryPosts.find((post) => post.slug === slug);
}

function normalizeSlug(input, fallback) {
  const base = input || fallback || `post-${Date.now()}`;
  const slug = slugify(base, { lower: true, strict: true }) || `post-${Date.now()}`;
  return slug;
}

function ensureUniqueMemorySlug(baseSlug, ignoreId = '') {
  let candidate = baseSlug;
  let suffix = 2;
  while (
    memoryPosts.some(
      (post) => post.slug === candidate && String(post._id) !== String(ignoreId)
    )
  ) {
    candidate = `${baseSlug}-${suffix++}`;
  }
  return candidate;
}

function createMemoryPost(payload) {
  const now = new Date().toISOString();
  const slugBase = normalizeSlug(payload.slug, payload.title);
  const slug = ensureUniqueMemorySlug(slugBase);

  const post = {
    _id: `mem-${memoryIdCounter++}`,
    title: payload.title || 'Untitled',
    description: payload.description || '',
    slug,
    content: payload.content || '',
    author: payload.author || 'Unknown',
    tags: Array.isArray(payload.tags) ? payload.tags : [],
    image: payload.image || null,
    targetKeyword: payload.targetKeyword || '',
    createdAt: now,
    updatedAt: now
  };

  memoryPosts.unshift(post);
  return post;
}

function updateMemoryPost(id, payload) {
  const existing = findMemoryPostById(id);
  if (!existing) return null;

  const nextPayload = { ...payload };
  if (nextPayload.title && !nextPayload.slug) {
    nextPayload.slug = normalizeSlug('', nextPayload.title);
  }
  if (nextPayload.slug) {
    nextPayload.slug = ensureUniqueMemorySlug(normalizeSlug(nextPayload.slug), id);
  }

  Object.assign(existing, nextPayload, { updatedAt: new Date().toISOString() });
  return existing;
}

function deleteMemoryPost(id) {
  const index = memoryPosts.findIndex((post) => String(post._id) === String(id));
  if (index === -1) return false;
  memoryPosts.splice(index, 1);
  return true;
}

// --- Image Upload Logic ---

const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// Ensure upload directory exists
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

function resolveSiteUrl(req) {
  if (SITE_URL) return SITE_URL.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

function getAbsoluteAssetUrl(url, req) {
  if (!url) return '';
  try {
    return new URL(url, resolveSiteUrl(req)).toString();
  } catch {
    return url;
  }
}

function isDbReady() {
  return mongoose.connection.readyState === 1;
}

function cacheControl(seconds, swrSeconds = 0) {
  const value = swrSeconds > 0
    ? `public, max-age=${seconds}, stale-while-revalidate=${swrSeconds}`
    : `public, max-age=${seconds}`;

  return (_req, res, next) => {
    res.set('Cache-Control', value);
    next();
  };
}

/**
 * Process Image: Convert to WebP, Resize, and Save
 */
async function processAndSaveImage(buffer, titleSlug, req) {
  try {
    // Validate that the buffer is actually an image using Sharp metadata
    const sharpInstance = sharp(buffer);
    const metadata = await sharpInstance.metadata(); 

    if (!metadata.format) {
      throw new Error('Invalid image data');
    }

    const filename = `${titleSlug}-${Date.now()}.webp`;
    const filePath = path.join(UPLOAD_DIR, filename);
    
    // Resize logic: Standardize to max width 1200px
    const info = await sharpInstance
      .resize({ 
        width: Math.min(metadata.width || 1200, 1200), 
        withoutEnlargement: true 
      })
      .webp({ quality: 80 })
      .toFile(filePath);

    // Construct Absolute URL
    const protocol = req.protocol;
    const host = req.get('host');
    const fullUrl = `${protocol}://${host}/uploads/${filename}`;

    return {
      url: fullUrl,
      width: info.width,
      height: info.height
    };
  } catch (error) {
    throw new Error(`Image processing failed: ${error.message}`);
  }
}

function normalizeRemoteUrl(input) {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractImageUrlFromHtml(html, baseUrl) {
  const metaTags = html.match(/<meta\s+[^>]*>/gi) || [];
  const keys = new Set(['og:image', 'twitter:image', 'twitter:image:src']);

  for (const tag of metaTags) {
    const nameMatch = tag.match(/\b(?:property|name)=["']([^"']+)["']/i);
    if (!nameMatch) continue;
    const name = nameMatch[1].toLowerCase();
    if (!keys.has(name)) continue;
    const contentMatch = tag.match(/\bcontent=["']([^"']+)["']/i);
    if (contentMatch) {
      try {
        return new URL(contentMatch[1], baseUrl).toString();
      } catch {
        return contentMatch[1];
      }
    }
  }
  return null;
}

// Endpoint: File Upload
app.post('/api/upload', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) throw new Error('No file provided');

    const titleSlug = slugify(req.body.title || 'blog-image', { lower: true, strict: true });
    const result = await processAndSaveImage(req.file.buffer, titleSlug, req);
    res.json(result);
  } catch (err) {
    console.error('Upload Endpoint Error:', err);
    res.status(500).json({ error: 'Upload failed: ' + err.message });
  }
});

// Endpoint: URL Fetch & Upload
app.post('/api/upload-url', async (req, res) => {
  try {
    const { url, title } = req.body || {};
    const normalizedUrl = normalizeRemoteUrl(url);
    if (!normalizedUrl) throw new Error('Invalid URL. Please provide a full http(s) image link.');

    console.log(`[Backend] Fetching URL: ${normalizedUrl.substring(0, 50)}...`);

    // 1. Fetch remote image with layered headers (some hosts block hotlinking)
    const baseHeaders = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
      'Accept': 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8',
      'Accept-Language': 'en-US,en;q=0.9',
    };
    const buildAttempts = (targetUrl) => {
      const originReferer = (() => {
        try { return new URL(targetUrl).origin + '/'; } catch { return undefined; }
      })();
      return [
        { headers: baseHeaders },
        originReferer ? { headers: { ...baseHeaders, Referer: originReferer } } : null,
        { headers: { ...baseHeaders, Referer: 'https://www.google.com/' } }
      ].filter(Boolean);
    };

    const fetchWithAttempts = async (targetUrl) => {
      let response;
      let lastError;
      const attempts = buildAttempts(targetUrl);
      for (const attempt of attempts) {
        try {
          response = await axios.get(targetUrl, { 
            responseType: 'arraybuffer',
            headers: attempt.headers,
            timeout: 15000, // 15s timeout
            maxRedirects: 5,
            validateStatus: (status) => status >= 200 && status < 400
          });
          break;
        } catch (err) {
          lastError = err;
        }
      }
      if (!response) throw lastError || new Error('Failed to fetch image');
      return response;
    };

    let response = await fetchWithAttempts(normalizedUrl);
    let contentType = (response.headers['content-type'] || '').toLowerCase();
    let buffer = Buffer.from(response.data);

    if (contentType.includes('text/html') || contentType.includes('application/xhtml+xml')) {
      const html = buffer.toString('utf8');
      const extractedUrl = extractImageUrlFromHtml(html, normalizedUrl);
      if (!extractedUrl) {
        throw new Error('URL did not point to an image. Use a direct image link.');
      }
      response = await fetchWithAttempts(extractedUrl);
      contentType = (response.headers['content-type'] || '').toLowerCase();
      buffer = Buffer.from(response.data);
    }

    const isLikelyImage =
      contentType.startsWith('image/') ||
      contentType === 'application/octet-stream' ||
      contentType === 'binary/octet-stream' ||
      contentType === '';
    if (!isLikelyImage) {
      throw new Error(`URL did not return an image (content-type: ${contentType || 'unknown'})`);
    }

    const titleSlug = slugify(title || 'remote-image', { lower: true, strict: true });
    
    // 2. Process directly
    const result = await processAndSaveImage(buffer, titleSlug, req);
    res.json(result);

  } catch (err) {
    const rawUrl = (req.body && typeof req.body.url === 'string') ? req.body.url : '';
    const logUrl = rawUrl ? rawUrl.substring(0, 30) : '<unknown>';
    console.warn(`[Backend] Proxy failed for ${logUrl}... Reason: ${err.message}`);
    // We return 422 to tell the frontend "We couldn't process this, try hotlinking it"
    res.status(422).json({ 
      error: 'Backend could not fetch image. Use client-side fallback.',
      details: err.message 
    });
  }
});

app.get('/api/posts/slug/:slug', cacheControl(120, 600), async (req, res) => {
  try {
    let post;
    if (isDbReady()) {
      post = await Post.findOne({ slug: req.params.slug });
    } else {
      post = findMemoryPostBySlug(req.params.slug);
    }
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/posts/:id', cacheControl(60, 300), async (req, res) => {
  try {
    let post;
    if (isDbReady()) {
      post = await Post.findById(req.params.id);
    } else {
      post = findMemoryPostById(req.params.id);
    }
    if (!post) return res.status(404).json({ error: 'Post not found' });
    res.json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- Sitemap & Basic Routes ---
app.get('/sitemap.xml', async (req, res) => {
    try {
        const siteUrl = resolveSiteUrl(req);
        const smStream = new SitemapStream({ hostname: siteUrl });
        let posts = [];
        if (isDbReady()) {
             posts = await Post.find({}).sort({ updatedAt: -1 });
        } else {
             posts = listPostsFromMemory();
        }
        smStream.write({ url: '/', priority: 1.0, changefreq: 'daily' });
        posts.forEach(post => {
            smStream.write({
                url: `/post/${post.slug}`,
                lastmod: post.updatedAt || post.createdAt,
                changefreq: 'weekly',
                priority: 0.8,
                img: post.image ? [{ url: getAbsoluteAssetUrl(post.image.url, req), title: post.title }] : []
            });
        });
        smStream.end();
        const sitemap = await streamToPromise(smStream);
        res.header('Content-Type', 'application/xml');
        res.set('Cache-Control', 'public, max-age=900, stale-while-revalidate=3600');
        res.send(sitemap);
    } catch (e) {
        res.status(500).end();
    }
});

app.get('/robots.txt', (req, res) => {
    const siteUrl = resolveSiteUrl(req);
    const robots = [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /create',
      'Disallow: /edit',
      `Sitemap: ${siteUrl}/sitemap.xml`,
      `Host: ${new URL(siteUrl).host}`
    ].join('\n');
    res.set('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.type('text/plain').send(robots);
});

app.get('/api/posts', cacheControl(60, 300), async (req, res) => {
    try {
        let posts = [];
        if (isDbReady()) {
          posts = await Post.find().sort({ createdAt: -1 });
        } else {
          posts = listPostsFromMemory();
        }
        res.json(posts);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/posts', async (req, res) => {
    try {
        const payload = { ...req.body };
        if (!payload.slug && payload.title) {
          payload.slug = slugify(payload.title, { lower: true, strict: true });
        }
        let newPost;
        if (isDbReady()) {
          payload.updatedAt = new Date();
          const post = new Post(payload);
          newPost = await post.save();
        } else {
          newPost = createMemoryPost(payload);
        }
        res.status(201).json(newPost);
    } catch (err) {
         res.status(500).json({ error: err.message });
    }
});

app.put('/api/posts/:id', async (req, res) => {
    try {
      const payload = { ...req.body, updatedAt: new Date() };
      let updated;
      if (isDbReady()) {
        updated = await Post.findByIdAndUpdate(req.params.id, payload, {
          new: true,
          runValidators: true
        });
      } else {
        updated = updateMemoryPost(req.params.id, payload);
      }
      if (!updated) return res.status(404).json({ error: 'Post not found' });
      res.json(updated);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
});

app.delete('/api/posts/:id', async (req, res) => {
    try {
      let deleted;
      if (isDbReady()) {
        deleted = await Post.findByIdAndDelete(req.params.id);
      } else {
        deleted = deleteMemoryPost(req.params.id);
      }
      if (!deleted) return res.status(404).json({ error: 'Post not found' });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
