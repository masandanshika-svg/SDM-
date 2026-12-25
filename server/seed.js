const { hashPassword } = require('./crypto');
const { get, run, transaction } = require('./db');

function slugify(str) {
  return String(str)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function seedDatabase() {
  // 1. Seed default Admin account (admin@gmail.com / Admin@123)
  const adminEmail = 'admin@gmail.com';
  const existingAdmin = get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [adminEmail]);
  if (!existingAdmin) {
    run(
      `INSERT INTO users (name, email, contact, address, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'admin')`,
      [
        'AM Administrator',
        adminEmail,
        '9876543210',
        'AM Kitchen HQ, Main Boulevard, Tech District',
        hashPassword('Admin@123'),
      ]
    );
  }

  // 2. Seed sample demo customer (so orders view looks lively out-of-the-box)
  const demoCustomerEmail = 'aarav@example.com';
  let demoUser = get('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [demoCustomerEmail]);
  if (!demoUser) {
    const info = run(
      `INSERT INTO users (name, email, contact, address, password_hash, role)
       VALUES (?, ?, ?, ?, ?, 'user')`,
      [
        'Aarav Mehta',
        demoCustomerEmail,
        '9812345678',
        '42 Lotus Residency, Park Avenue, Sector 14',
        hashPassword('Welcome@123'),
      ]
    );
    demoUser = { id: info.lastInsertRowid };
  }

  // 3. Seed Categories if empty
  const catCount = get('SELECT COUNT(*) AS cnt FROM categories').cnt;
  if (catCount === 0) {
    const categories = [
      {
        name: 'Artisan Pizzas',
        description: 'Stone-baked sourdough pies topped with San Marzano sauce and fresh herbs.',
        image_url: '/images/dish-pizza.jpg',
        sort_order: 1,
      },
      {
        name: 'Gourmet Burgers',
        description: 'Double-seared smash patties, toasted brioche buns, and house sauces.',
        image_url: '/images/dish-burger.jpg',
        sort_order: 2,
      },
      {
        name: 'Royal Biryani',
        description: 'Slow-cooked saffron basmati layered with aromatic spices and herbs.',
        image_url: '/images/dish-biryani.jpg',
        sort_order: 3,
      },
      {
        name: 'Handcrafted Pasta',
        description: 'Silky Tuscan sauces tossed with al-dente pasta and aged parmesan.',
        image_url: '/images/dish-pasta.jpg',
        sort_order: 4,
      },
      {
        name: 'Decadent Desserts',
        description: 'Warm bakery finishes crafted to pair with every meal.',
        image_url: '/images/dish-dessert.jpg',
        sort_order: 5,
      },
      {
        name: 'Craft Beverages',
        description: 'Sparkling fruit coolers, mocktails, and chilled espresso classics.',
        image_url: '/images/dish-beverage.jpg',
        sort_order: 6,
      },
    ];

    transaction(() => {
      for (const c of categories) {
        run(
          `INSERT INTO categories (name, slug, description, image_url, sort_order, is_active)
           VALUES (?, ?, ?, ?, ?, 1)`,
          [c.name, slugify(c.name), c.description, c.image_url, c.sort_order],
          false
        );
      }
    });
  }

  // 4. Seed Menu Items if empty
  const itemCount = get('SELECT COUNT(*) AS cnt FROM menu_items').cnt;
  if (itemCount === 0) {
    const getCatId = (slug) => {
      const row = get('SELECT id FROM categories WHERE slug = ?', [slug]);
      return row ? row.id : 1;
    };

    const items = [
      {
        category: 'artisan-pizzas',
        name: 'Wood-Fired Margherita Classica',
        description: 'Blistered 48-hour sourdough crust, San Marzano tomatoes, fior di latte mozzarella, extra virgin olive oil, and sweet basil.',
        price: 349,
        original_price: 399,
        image_url: '/images/dish-pizza.jpg',
        is_veg: 1,
        is_featured: 1,
        prep_time: 18,
        rating: 4.9,
      },
      {
        category: 'artisan-pizzas',
        name: 'Truffle Wild Mushroom Pizza',
        description: 'Roasted cremini & shiitake mushrooms, garlic cream base, thyme, and black truffle drizzle.',
        price: 429,
        original_price: 479,
        image_url: '/images/dish-pizza.jpg',
        is_veg: 1,
        is_featured: 0,
        prep_time: 20,
        rating: 4.8,
      },
      {
        category: 'gourmet-burgers',
        name: 'AM Signature Smash Burger',
        description: 'Double seared patty with melted aged cheddar, caramelized onions, crisp lettuce, and smoky house aioli on brioche with fries.',
        price: 279,
        original_price: 329,
        image_url: '/images/dish-burger.jpg',
        is_veg: 0,
        is_featured: 1,
        prep_time: 15,
        rating: 4.9,
      },
      {
        category: 'gourmet-burgers',
        name: 'Crispy Paneer Peri-Peri Burger',
        description: 'Golden herb-crusted cottage cheese fillet, pickled slaw, jalapenos, and tangy peri-peri glaze in toasted brioche.',
        price: 249,
        original_price: null,
        image_url: '/images/dish-burger.jpg',
        is_veg: 1,
        is_featured: 1,
        prep_time: 14,
        rating: 4.7,
      },
      {
        category: 'royal-biryani',
        name: 'Royal Saffron Veg Dum Biryani',
        description: 'Fragrant aged basmati steamed in a sealed pot with saffron milk, roasted cashews, mint, caramelized onions, and cool herb raita.',
        price: 299,
        original_price: 349,
        image_url: '/images/dish-biryani.jpg',
        is_veg: 1,
        is_featured: 1,
        prep_time: 22,
        rating: 4.9,
      },
      {
        category: 'royal-biryani',
        name: 'Hyderabadi Chicken Dum Biryani',
        description: 'Succulent spiced chicken slow-layered with long-grain saffron rice, fried shallots, and signature mint raita.',
        price: 359,
        original_price: 399,
        image_url: '/images/dish-biryani.jpg',
        is_veg: 0,
        is_featured: 1,
        prep_time: 24,
        rating: 4.9,
      },
      {
        category: 'handcrafted-pasta',
        name: 'Creamy Tuscan Penne Alfredo',
        description: 'Al-dente penne coated in roasted garlic parmesan cream with blistered cherry tomatoes, baby spinach, and cracked pepper.',
        price: 319,
        original_price: null,
        image_url: '/images/dish-pasta.jpg',
        is_veg: 1,
        is_featured: 1,
        prep_time: 16,
        rating: 4.8,
      },
      {
        category: 'handcrafted-pasta',
        name: 'Smoky Arrabbiata Herb Pasta',
        description: 'Slow-simmered spicy tomato basil sauce tossed with roasted garlic chips, olives, and fresh burrata finish.',
        price: 289,
        original_price: 329,
        image_url: '/images/dish-pasta.jpg',
        is_veg: 1,
        is_featured: 0,
        prep_time: 15,
        rating: 4.7,
      },
      {
        category: 'decadent-desserts',
        name: 'Molten Belgian Chocolate Lava Cake',
        description: 'Warm dark-chocolate fondant cake with a flowing ganache center, dusted with cocoa, fresh raspberries, and vanilla gelato.',
        price: 219,
        original_price: 259,
        image_url: '/images/dish-dessert.jpg',
        is_veg: 1,
        is_featured: 1,
        prep_time: 12,
        rating: 5.0,
      },
      {
        category: 'decadent-desserts',
        name: 'Classic Espresso Tiramisu Cup',
        description: 'Light mascarpone cream layered with espresso-soaked savoiardi and fine Dutch cocoa.',
        price: 199,
        original_price: null,
        image_url: '/images/dish-dessert.jpg',
        is_veg: 1,
        is_featured: 0,
        prep_time: 5,
        rating: 4.8,
      },
      {
        category: 'craft-beverages',
        name: 'Mango Passionfruit Fizz',
        description: 'Sun-ripened Alphonso mango nectar, tangy passionfruit pulp, sparkling botanical soda, and crushed garden mint.',
        price: 149,
        original_price: null,
        image_url: '/images/dish-beverage.jpg',
        is_veg: 1,
        is_featured: 1,
        prep_time: 6,
        rating: 4.8,
      },
      {
        category: 'craft-beverages',
        name: 'Iced Salted Caramel Latte',
        description: 'Double-shot single-origin espresso poured over silky chilled milk, house caramel ribbon, and ice.',
        price: 169,
        original_price: 199,
        image_url: '/images/dish-beverage.jpg',
        is_veg: 1,
        is_featured: 0,
        prep_time: 5,
        rating: 4.9,
      },
    ];

    transaction(() => {
      for (const item of items) {
        run(
          `INSERT INTO menu_items (category_id, name, slug, description, price, original_price, image_url, is_veg, is_featured, is_available, prep_time, rating)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
          [
            getCatId(item.category),
            item.name,
            slugify(item.name),
            item.description,
            item.price,
            item.original_price,
            item.image_url,
            item.is_veg,
            item.is_featured,
            item.prep_time,
            item.rating,
          ],
          false
        );
      }
    });
  }

  // 5. Seed Discounts if empty
  const discountCount = get('SELECT COUNT(*) AS cnt FROM discounts').cnt;
  if (discountCount === 0) {
    const discounts = [
      {
        code: 'AMWELCOME20',
        title: '20% Off First Order',
        description: 'Enjoy 20% off your delicious feast on orders above ₹299 (max discount ₹150).',
        discount_type: 'percent',
        discount_value: 20,
        min_order: 299,
        max_discount: 150,
        expires_at: '2027-12-31',
      },
      {
        code: 'FLAT100',
        title: 'Flat ₹100 Off',
        description: 'Save a flat ₹100 when your cart reaches ₹599 or more.',
        discount_type: 'flat',
        discount_value: 100,
        min_order: 599,
        max_discount: 100,
        expires_at: '2027-12-31',
      },
      {
        code: 'FEAST15',
        title: 'Weekend Feast 15% Off',
        description: 'Get 15% off combos, biryanis, and artisan pizzas with no hassle.',
        discount_type: 'percent',
        discount_value: 15,
        min_order: 399,
        max_discount: 120,
        expires_at: '2027-12-31',
      },
    ];

    transaction(() => {
      for (const d of discounts) {
        run(
          `INSERT INTO discounts (code, title, description, discount_type, discount_value, min_order, max_discount, expires_at, is_active)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            d.code,
            d.title,
            d.description,
            d.discount_type,
            d.discount_value,
            d.min_order,
            d.max_discount,
            d.expires_at,
          ],
          false
        );
      }
    });
  }

  // 6. Seed 3 Technical SEO Blogs with images
  const blogCount = get('SELECT COUNT(*) AS cnt FROM blogs').cnt;
  if (blogCount === 0) {
    const blogs = [
      {
        slug: 'building-fast-online-food-ordering-nodejs-sqlite',
        title: 'How We Built a Blazing-Fast Online Food Ordering System with Node.js & SQLite',
        meta_title: 'Building a Fast Online Food Ordering System with Node.js & SQLite | AM Tech Blog',
        meta_description: 'Deep dive into designing a reliable, zero-native-dependency food ordering backend using Node.js, Express, SQLite, atomic writes, and SHA-256 authentication deployed on Render.',
        meta_keywords: 'online food ordering architecture, nodejs sqlite food delivery, express rest api, render deployment sqlite, sha256 authentication nodejs, am tech blog',
        excerpt: 'Learn how AM combines Node.js, Express, and WebAssembly SQLite to deliver sub-20ms menu queries, atomic order transactions, and effortless one-click Render deployment.',
        cover_image: '/images/blog-architecture.jpg',
        category: 'Backend Architecture',
        author: 'AM Engineering Team',
        read_time: '7 min read',
        content_html: `
          <p class="lead">Modern online food ordering platforms do not always need complex microservice clusters to feel instantaneous. For local kitchens, cloud restaurants, and growing multi-outlet brands, a carefully engineered <strong>Node.js + SQLite</strong> stack delivers remarkably low latency, rock-solid ACID transactions, and near-zero operational overhead.</p>

          <h2>1. Why Pure-JS SQLite Shines for Render Deployments</h2>
          <p>Traditional SQLite bindings rely on native C++ compilation during <code>npm install</code>. While that works smoothly on some hosts, mismatched Node.js runtime versions or slim Linux containers can introduce flaky build failures. By using <code>sql.js</code> (SQLite compiled to WebAssembly) paired with atomic write-through persistence (writing to a temporary file and renaming via <code>fs.renameSync</code>), our database stays:</p>
          <ul>
            <li><strong>100% portable</strong> across Windows, macOS, and Linux Render containers.</li>
            <li><strong>ACID-safe</strong> during multi-table checkouts inserting both <code>orders</code> and <code>order_items</code> inside a single transaction.</li>
            <li><strong>Inspection-friendly</strong> as a standard <code>.sqlite</code> binary file you can open directly in DB Browser for SQLite.</li>
          </ul>

          <h2>2. Server-Side Price & Coupon Integrity</h2>
          <p>A common pitfall in e-commerce prototypes is trusting cart totals computed in the browser. At AM, the client only submits <code>menu_item_id</code>, <code>quantity</code>, and an optional <code>coupon_code</code>. The Express backend recalculates every subtotal, verifies item availability, checks minimum cart value and expiration dates on the discount code, applies taxes and delivery fees, and returns an authoritative receipt.</p>
          <pre><code>// Server recalculates every line item safely from SQLite
const item = db.get('SELECT id, name, price, is_available FROM menu_items WHERE id = ?', [entry.id]);
if (!item || !item.is_available) throw new Error('Item unavailable');
subtotal += item.price * qty;</code></pre>

          <h2>3. Salted SHA-256 Password Verification</h2>
          <p>Customer and administrator passwords are never stored in plain text. Each account receives a cryptographically random 16-byte salt via Node's built-in <code>crypto.randomBytes(16)</code>, hashed together with <strong>SHA-256</strong> and verified in constant time with <code>crypto.timingSafeEqual</code> to eliminate timing side-channel leaks.</p>

          <h2>4. Order Lifecycle State Machine</h2>
          <p>Every order moves predictably from <strong>Pending → Preparing → Out for Delivery → Delivered</strong> (or <strong>Cancelled</strong>). Both customers tracking their food in real time and admins placing walk-in orders share the same unified API and relational schema.</p>

          <h2>Key Takeaway</h2>
          <p>Start with crisp relational modeling, parameterized queries, and server-authoritative checkout math. You can serve thousands of hungry diners smoothly from a single clean Node.js deployment before ever needing distributed infrastructure.</p>
        `,
      },
      {
        slug: 'technical-seo-checklist-rank-food-ordering-google-bing',
        title: 'Technical SEO Playbook: Ranking Your Online Food Ordering Website on Google & Bing',
        meta_title: 'Technical SEO Guide to Rank Food Ordering Sites on Google & Bing | AM Tech Blog',
        meta_description: 'Actionable technical SEO checklist covering meta tags, JSON-LD Restaurant & BlogPosting schema, XML sitemaps, robots.txt, Core Web Vitals, and Google/Bing Webmaster indexing.',
        meta_keywords: 'food ordering website seo, rank on google and bing, restaurant json-ld schema, sitemap xml nodejs, core web vitals tailwind, local food delivery seo',
        excerpt: 'From dynamic XML sitemaps and JSON-LD Restaurant schema to server-rendered blog articles, explore the exact technical SEO engineering that helps food brands get indexed faster.',
        cover_image: '/images/blog-seo.svg',
        category: 'SEO & Performance',
        author: 'AM Growth & SEO Lab',
        read_time: '6 min read',
        content_html: `
          <p class="lead">Great food deserves to be discovered the moment someone searches nearby. While no honest SEO guide can promise an overnight #1 ranking, strong <strong>technical SEO foundations</strong> give Google and Bing clear, crawlable signals that accelerate indexing and organic traffic growth.</p>

          <h2>1. Complete Metadata & Social Graph Coverage</h2>
          <p>Every indexable page on AM—the storefront, the technical blog hub, and each individual article—ships with unique:</p>
          <ul>
            <li><strong>Meta Title & Description</strong> written with clear value propositions and target keywords.</li>
            <li><strong>Canonical URL</strong> tags so duplicate query parameters never split ranking authority.</li>
            <li><strong>Open Graph & Twitter Cards</strong> for rich link previews on WhatsApp, LinkedIn, and X.</li>
          </ul>

          <h2>2. JSON-LD Structured Data for Rich Results</h2>
          <p>Search engines love explicit context. Our storefront embeds <code>Restaurant</code> / <code>FoodEstablishment</code> JSON-LD describing cuisine types, price range, and delivery availability, while every technical guide embeds <code>BlogPosting</code> and <code>BreadcrumbList</code> markup. That gives Google and Bing structured entities rather than plain text to guess from.</p>

          <h2>3. Server-Rendered Blog Routes Over Pure SPAs</h2>
          <p>Instead of hiding articles behind JavaScript-only state, AM serves full HTML for <code>/blogs/:slug</code> directly from Express. Both Googlebot and Bingbot immediately receive the complete <code>&lt;h1&gt;</code>, article prose, images with descriptive <code>alt</code> attributes, and dynamic schema markup on the very first HTTP byte.</p>

          <h2>4. Dynamic Sitemap.xml & Robots.txt</h2>
          <p>Whenever an admin publishes a new blog article, <code>/sitemap.xml</code> automatically updates its <code>&lt;loc&gt;</code> entries and timestamps. Paired with a clean <code>/robots.txt</code> that disallows crawling of private routes like <code>/admin</code> and <code>/api/</code>, your crawl budget stays focused on public, traffic-driving pages.</p>

          <h2>5. First-Month Indexing Action Plan</h2>
          <p>Right after deploying to Render on your custom domain, verify ownership in both <strong>Google Search Console</strong> and <strong>Bing Webmaster Tools</strong>, submit <code>/sitemap.xml</code>, request indexing on your homepage and blog posts, and keep publishing helpful local food & engineering articles weekly.</p>
        `,
      },
      {
        slug: 'mobile-first-light-dark-ui-tailwind-css',
        title: 'Designing a Mobile-First Light & Dark Food Ordering UI with Tailwind CSS',
        meta_title: 'Mobile-First Light & Dark UI/UX with Tailwind CSS | AM Tech Blog',
        meta_description: 'Discover how AM crafts high-converting mobile food ordering interfaces with default light mode, zero-flash dark mode toggling, smooth micro-interactions, and accessible contrast.',
        meta_keywords: 'tailwind css dark mode toggle, mobile first food delivery ui, ui ux animation web app, zero flash theme switcher, accessible color contrast tailwind',
        excerpt: 'How we engineered a warm light-by-default design system with instant dark-mode switching, fluid card animations, and thumb-friendly mobile checkout flows.',
        cover_image: '/images/blog-design-system.svg',
        category: 'Frontend & UI/UX',
        author: 'AM Design Studio',
        read_time: '5 min read',
        content_html: `
          <p class="lead">Over 75% of online food orders happen on a smartphone while users are hungry and in a hurry. A great interface removes friction, highlights appetizing photography, and adapts comfortably from bright daylight kitchens to late-night dark rooms.</p>

          <h2>1. Light by Default, Dark Without the Flash (FOUC)</h2>
          <p>AM ships in a warm, appetizing <strong>Light Theme</strong> by default (<code>#FFFDF9</code> canvas with terracotta <code>#EA580C</code> accents). When a diner toggles dark mode, we save their preference in <code>localStorage</code> and run a tiny inline script inside <code>&lt;head&gt;</code> before the CSS renders:</p>
          <pre><code>// Runs before first paint so dark mode never flashes white
if (localStorage.getItem('am_theme') === 'dark') {
  document.documentElement.classList.add('dark');
}</code></pre>

          <h2>2. Appetite-Driven Typography & Card Hierarchy</h2>
          <p>We keep every menu card scannable in under a second: a crisp 4:3 photograph with subtle hover zoom, a universal veg/non-veg indicator badge, preparation time, star rating, clear pricing (with strikethrough savings), and a single high-contrast <strong>Add</strong> button that morphs into a live quantity stepper.</p>

          <h2>3. Purposeful Micro-Interactions</h2>
          <p>Animations in a food ordering app should feel crisp and responsive—never sluggish. We use GPU-composited transforms and opacity transitions for:</p>
          <ul>
            <li>Staggered scroll reveals as categories and signature dishes enter the viewport.</li>
            <li>A tactile cart badge bounce every time an item is added.</li>
            <li>A glass-backed slide-over cart drawer with live coupon feedback and savings breakdown.</li>
            <li>Animated order progress steppers on the customer order-tracking page.</li>
          </ul>

          <h2>4. Thumb-Friendly Mobile Checkout</h2>
          <p>On narrow screens, key actions sit naturally inside the bottom thumb zone: sticky floating cart bar with total price, full-width checkout buttons, numeric keypad hints (<code>inputmode="numeric"</code>) for the 10-digit contact number field, and generous 44px minimum touch targets.</p>
        `,
      },
    ];

    transaction(() => {
      for (const b of blogs) {
        run(
          `INSERT INTO blogs (slug, title, meta_title, meta_description, meta_keywords, excerpt, content_html, cover_image, category, author, read_time, is_published)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [
            b.slug,
            b.title,
            b.meta_title,
            b.meta_description,
            b.meta_keywords,
            b.excerpt,
            b.content_html.trim(),
            b.cover_image,
            b.category,
            b.author,
            b.read_time,
          ],
          false
        );
      }
    });
  }

  // 7. Seed 1 realistic sample order so the Admin Orders table is immediately insightful
  const orderCount = get('SELECT COUNT(*) AS cnt FROM orders').cnt;
  if (orderCount === 0 && demoUser) {
    const pizza = get('SELECT id, name, price FROM menu_items WHERE slug = ?', ['wood-fired-margherita-classica']);
    const lava = get('SELECT id, name, price FROM menu_items WHERE slug = ?', ['molten-belgian-chocolate-lava-cake']);
    if (pizza && lava) {
      const subtotal = pizza.price * 1 + lava.price * 1;
      const discountAmt = Math.round(subtotal * 0.2 * 100) / 100;
      const deliveryFee = subtotal >= 499 ? 0 : 39;
      const taxAmt = Math.round((subtotal - discountAmt) * 0.05 * 100) / 100;
      const total = Math.round((subtotal - discountAmt + deliveryFee + taxAmt) * 100) / 100;

      transaction(() => {
        const orderRes = run(
          `INSERT INTO orders (
             order_code, user_id, customer_name, customer_email, customer_contact,
             delivery_address, payment_method, subtotal, discount_code, discount_amount,
             delivery_fee, tax_amount, total_amount, status, notes, placed_by
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            'AM-DEMO-1001',
            demoUser.id,
            'Aarav Mehta',
            demoCustomerEmail,
            '9812345678',
            '42 Lotus Residency, Park Avenue, Sector 14',
            'UPI',
            subtotal,
            'AMWELCOME20',
            discountAmt,
            deliveryFee,
            taxAmt,
            total,
            'Preparing',
            'Extra basil leaves and chili flakes please!',
            'user',
          ],
          false
        );

        run(
          `INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity, line_total)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [orderRes.lastInsertRowid, pizza.id, pizza.name, pizza.price, 1, pizza.price],
          false
        );
        run(
          `INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity, line_total)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [orderRes.lastInsertRowid, lava.id, lava.name, lava.price, 1, lava.price],
          false
        );
      });
    }
  }
}

module.exports = { seedDatabase, slugify };
