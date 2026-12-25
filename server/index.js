const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');
const compression = require('compression');

const { initDB, all, get } = require('./db');
const { seedDatabase } = require('./seed');
const authRoutes = require('./routes/auth');
const menuRoutes = require('./routes/menu');
const { router: ordersRoutes } = require('./routes/orders');
const adminRoutes = require('./routes/admin');

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function getBaseUrl(req) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/+$/, '');
  const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').split(',')[0].trim();
  return `${proto}://${req.get('host')}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(str) {
  return escapeHtml(str);
}

async function startServer() {
  await initDB();
  seedDatabase();

  const app = express();
  app.set('trust proxy', 1);

  // Security & performance middleware
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:', 'http:'],
          connectSrc: ["'self'"],
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use(
    session({
      name: 'am.sid',
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production' && Boolean(process.env.RENDER),
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
      },
    })
  );

  // Health check for Render
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      brand: 'AM Online Food Ordering',
      timestamp: new Date().toISOString(),
    });
  });

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api', menuRoutes);
  app.use('/api/orders', ordersRoutes);
  app.use('/api/admin', adminRoutes);

  // Dynamic robots.txt for Googlebot & Bingbot
  app.get('/robots.txt', (req, res) => {
    const baseUrl = getBaseUrl(req);
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        'Disallow: /admin',
        'Disallow: /admin.html',
        'Disallow: /orders',
        'Disallow: /orders.html',
        '',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  // Dynamic XML sitemap covering storefront, blogs hub, and all published blog posts
  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = getBaseUrl(req);
    const today = new Date().toISOString().slice(0, 10);
    const blogs = all('SELECT slug, published_at FROM blogs WHERE is_published = 1 ORDER BY published_at DESC');

    const urls = [
      { loc: `${baseUrl}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
      { loc: `${baseUrl}/blogs`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
      ...blogs.map((b) => ({
        loc: `${baseUrl}/blogs/${encodeURIComponent(b.slug)}`,
        lastmod: (b.published_at || today).slice(0, 10),
        changefreq: 'monthly',
        priority: '0.8',
      })),
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${escapeXml(u.loc)}</loc>
    <lastmod>${escapeXml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

    res.type('application/xml').send(xml);
  });

  // Server-rendered SEO route for individual blog post: /blogs/:slug
  app.get('/blogs/:slug', (req, res) => {
    const blog = get('SELECT * FROM blogs WHERE slug = ? AND is_published = 1', [req.params.slug]);
    if (!blog) {
      return res.status(404).sendFile(path.join(PUBLIC_DIR, 'blogs.html'));
    }

    const baseUrl = getBaseUrl(req);
    const canonicalUrl = `${baseUrl}/blogs/${blog.slug}`;
    const absoluteImg = blog.cover_image.startsWith('http')
      ? blog.cover_image
      : `${baseUrl}${blog.cover_image}`;
    const related = all(
      'SELECT slug, title, excerpt, cover_image, category, read_time FROM blogs WHERE is_published = 1 AND slug != ? ORDER BY published_at DESC LIMIT 2',
      [blog.slug]
    );

    const jsonLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BlogPosting',
      headline: blog.title,
      description: blog.meta_description,
      image: [absoluteImg],
      datePublished: blog.published_at,
      dateModified: blog.published_at,
      author: {
        '@type': 'Organization',
        name: blog.author,
      },
      publisher: {
        '@type': 'Organization',
        name: 'AM Artisan Meals',
        logo: {
          '@type': 'ImageObject',
          url: `${baseUrl}/images/am-logo.svg`,
        },
      },
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
    });

    const breadcrumbLd = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${baseUrl}/` },
        { '@type': 'ListItem', position: 2, name: 'Tech Blog', item: `${baseUrl}/blogs` },
        { '@type': 'ListItem', position: 3, name: blog.title, item: canonicalUrl },
      ],
    });

    const relatedHtml = related
      .map(
        (r) => `
        <a href="/blogs/${escapeHtml(r.slug)}" class="group block rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
          <div class="aspect-video overflow-hidden bg-stone-100 dark:bg-zinc-800">
            <img src="${escapeHtml(r.cover_image)}" alt="${escapeHtml(r.title)}" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy">
          </div>
          <div class="p-5">
            <span class="inline-block text-xs font-semibold uppercase tracking-wider text-orange-600 dark:text-orange-400">${escapeHtml(r.category)}</span>
            <h3 class="mt-2 font-display text-lg font-bold text-zinc-900 dark:text-zinc-50 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">${escapeHtml(r.title)}</h3>
            <p class="mt-2 text-sm text-stone-600 dark:text-zinc-400 line-clamp-2">${escapeHtml(r.excerpt)}</p>
          </div>
        </a>`
      )
      .join('\n');

    const html = `<!DOCTYPE html>
<html lang="en" class="scroll-smooth">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(blog.meta_title)}</title>
  <meta name="description" content="${escapeHtml(blog.meta_description)}">
  <meta name="keywords" content="${escapeHtml(blog.meta_keywords)}">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="AM Artisan Meals">
  <meta property="og:title" content="${escapeHtml(blog.meta_title)}">
  <meta property="og:description" content="${escapeHtml(blog.meta_description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(absoluteImg)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(blog.meta_title)}">
  <meta name="twitter:description" content="${escapeHtml(blog.meta_description)}">
  <meta name="twitter:image" content="${escapeHtml(absoluteImg)}">
  <link rel="icon" type="image/svg+xml" href="/images/favicon.svg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
  <script>
    (function(){
      try {
        if (localStorage.getItem('am_theme') === 'dark') {
          document.documentElement.classList.add('dark');
        }
      } catch(e){}
    })();
  </script>
  <link rel="stylesheet" href="/css/output.css">
  <script type="application/ld+json">${jsonLd}</script>
  <script type="application/ld+json">${breadcrumbLd}</script>
</head>
<body class="bg-cream text-zinc-900 dark:bg-obsidian dark:text-zinc-100 transition-colors duration-300 antialiased">
  <header class="sticky top-0 z-40 border-b border-stone-200/80 dark:border-zinc-800/80 bg-cream/90 dark:bg-obsidian/90 backdrop-blur-md">
    <div class="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
      <a href="/" class="flex items-center gap-2.5 group">
        <span class="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow-md shadow-orange-500/20 group-hover:scale-105 transition-transform">
          <svg class="w-6 h-6" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <path d="M11 33.5L17.8 14.5H21L24 24.3L27 14.5H30.2L37 33.5H32.8L28.6 20.8L25.5 30.6H22.5L19.4 20.8L15.2 33.5H11Z" fill="#FFF"/>
            <circle cx="24" cy="10.2" r="2.4" fill="#FEF3C7"/>
          </svg>
        </span>
        <div class="leading-tight">
          <div class="font-display font-bold text-lg tracking-tight">AM</div>
          <div class="text-[10px] font-semibold tracking-[0.16em] text-orange-600 dark:text-orange-400">TECH BLOG</div>
        </div>
      </a>
      <nav class="flex items-center gap-2 sm:gap-5 text-sm font-semibold">
        <a href="/" class="text-stone-600 hover:text-orange-600 dark:text-zinc-300 dark:hover:text-orange-400 transition-colors">Menu</a>
        <a href="/blogs" class="text-orange-600 dark:text-orange-400">All Blogs</a>
        <a href="/orders" class="hidden sm:inline text-stone-600 hover:text-orange-600 dark:text-zinc-300 dark:hover:text-orange-400 transition-colors">Orders</a>
        <button id="themeToggle" type="button" aria-label="Toggle light and dark theme" class="p-2 rounded-xl border border-stone-200 dark:border-zinc-700 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors">
          <svg class="w-4 h-4 dark:hidden" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>
          <svg class="w-4 h-4 hidden dark:block text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path stroke-linecap="round" d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32l1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32l1.41-1.41"/></svg>
        </button>
      </nav>
    </div>
  </header>

  <main class="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
    <nav aria-label="Breadcrumb" class="text-xs sm:text-sm text-stone-500 dark:text-zinc-400 mb-6 flex items-center gap-2 flex-wrap">
      <a href="/" class="hover:text-orange-600">Home</a>
      <span>/</span>
      <a href="/blogs" class="hover:text-orange-600">Blogs</a>
      <span>/</span>
      <span class="text-zinc-800 dark:text-zinc-200 font-medium">${escapeHtml(blog.category)}</span>
    </nav>

    <article class="animate-fade-up">
      <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">${escapeHtml(blog.category)}</span>
      <h1 class="mt-4 font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight text-zinc-900 dark:text-white">${escapeHtml(blog.title)}</h1>
      <div class="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-600 dark:text-zinc-400">
        <span class="font-semibold text-zinc-800 dark:text-zinc-200">${escapeHtml(blog.author)}</span>
        <span>•</span>
        <time datetime="${escapeHtml(blog.published_at)}">${escapeHtml((blog.published_at || '').slice(0, 10))}</time>
        <span>•</span>
        <span>${escapeHtml(blog.read_time)}</span>
      </div>

      <figure class="mt-8 rounded-3xl overflow-hidden border border-stone-200 dark:border-zinc-800 shadow-lg bg-stone-100 dark:bg-zinc-900">
        <img src="${escapeHtml(blog.cover_image)}" alt="${escapeHtml(blog.title)}" class="w-full aspect-video object-cover">
      </figure>

      <div class="blog-prose mt-10 text-base sm:text-lg leading-relaxed space-y-5">
        ${blog.content_html}
      </div>

      <div class="mt-12 p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-orange-500 to-red-600 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 shadow-xl shadow-orange-500/20">
        <div>
          <h2 class="font-display text-2xl font-bold">Hungry after reading?</h2>
          <p class="mt-1 text-orange-50">Order fresh wood-fired pizza, biryani, burgers &amp; desserts with coupon <strong>AMWELCOME20</strong>.</p>
        </div>
        <a href="/" class="shrink-0 px-6 py-3 rounded-xl bg-white text-orange-600 font-bold hover:bg-orange-50 transition-colors shadow-sm">Order Now →</a>
      </div>
    </article>

    ${
      related.length
        ? `<section class="mt-16 pt-10 border-t border-stone-200 dark:border-zinc-800">
            <h2 class="font-display text-2xl font-bold mb-6">More Technical Reads</h2>
            <div class="grid sm:grid-cols-2 gap-6">${relatedHtml}</div>
          </section>`
        : ''
    }
  </main>

  <footer class="border-t border-stone-200 dark:border-zinc-800 py-8 text-center text-sm text-stone-500 dark:text-zinc-400">
    © ${new Date().getFullYear()} AM Artisan Meals · Built with Node.js, SQLite &amp; Tailwind CSS · <a href="/sitemap.xml" class="hover:text-orange-600 underline">Sitemap</a>
  </footer>
  <script src="/js/theme.js"></script>
</body>
</html>`;

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.send(html);
  });

  // Clean HTML page routes
  app.get('/blogs', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'blogs.html')));
  app.get('/orders', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'orders.html')));
  app.get('/admin', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'admin.html')));

  // Static assets
  app.use(express.static(PUBLIC_DIR, { maxAge: '1h', etag: true }));

  // Express 5 catch-all fallback for non-API routes
  app.use((req, res) => {
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found.' });
    }
    return res.status(404).sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  // Global error handler
  app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    if (req.path.startsWith('/api/')) {
      return res.status(500).json({ error: 'Internal server error.' });
    }
    return res.status(500).send('Something went wrong. Please try again.');
  });

  app.listen(PORT, HOST, () => {
    console.log(`AM Online Food Ordering server running at http://localhost:${PORT}`);
    console.log(`Admin default login -> email: admin@gmail.com | password: Admin@123`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
