const express = require('express');
const { all, get } = require('../db');

const router = express.Router();

// GET /api/categories
router.get('/categories', (req, res) => {
  const categories = all(`
    SELECT c.*,
           (SELECT COUNT(*) FROM menu_items m WHERE m.category_id = c.id AND m.is_available = 1) AS item_count
    FROM categories c
    WHERE c.is_active = 1
    ORDER BY c.sort_order ASC, c.name ASC
  `);
  res.json({ categories });
});

// GET /api/items
router.get('/items', (req, res) => {
  const { category, search, veg, featured, sort } = req.query;
  const conditions = ['m.is_available = 1', 'c.is_active = 1'];
  const params = [];

  if (category && category !== 'all') {
    conditions.push('(c.slug = ? OR c.id = ?)');
    params.push(String(category), Number(category) || -1);
  }
  if (veg === '1' || veg === 'veg') {
    conditions.push('m.is_veg = 1');
  } else if (veg === '0' || veg === 'nonveg') {
    conditions.push('m.is_veg = 0');
  }
  if (featured === '1' || featured === 'true') {
    conditions.push('m.is_featured = 1');
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim().toLowerCase()}%`;
    conditions.push('(LOWER(m.name) LIKE ? OR LOWER(m.description) LIKE ? OR LOWER(c.name) LIKE ?)');
    params.push(q, q, q);
  }

  let orderBy = 'm.is_featured DESC, c.sort_order ASC, m.id ASC';
  if (sort === 'price_asc') orderBy = 'm.price ASC';
  else if (sort === 'price_desc') orderBy = 'm.price DESC';
  else if (sort === 'rating') orderBy = 'm.rating DESC, m.name ASC';
  else if (sort === 'fastest') orderBy = 'm.prep_time ASC';

  const items = all(
    `SELECT m.*, c.name AS category_name, c.slug AS category_slug
     FROM menu_items m
     JOIN categories c ON c.id = m.category_id
     WHERE ${conditions.join(' AND ')}
     ORDER BY ${orderBy}`,
    params
  );

  res.json({ items });
});

// GET /api/discounts
router.get('/discounts', (req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const discounts = all(
    `SELECT id, code, title, description, discount_type, discount_value, min_order, max_discount, expires_at
     FROM discounts
     WHERE is_active = 1 AND (expires_at IS NULL OR expires_at = '' OR expires_at >= ?)
     ORDER BY min_order ASC, id DESC`,
    [today]
  );
  res.json({ discounts });
});

// POST /api/discounts/validate
router.post('/discounts/validate', (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const subtotal = Number(req.body.subtotal || 0);

  if (!code) {
    return res.status(400).json({ error: 'Please enter a coupon code.' });
  }
  const discount = get('SELECT * FROM discounts WHERE UPPER(code) = ? AND is_active = 1', [code]);
  if (!discount) {
    return res.status(404).json({ error: `Coupon "${code}" is invalid or inactive.` });
  }
  const today = new Date().toISOString().slice(0, 10);
  if (discount.expires_at && discount.expires_at < today) {
    return res.status(400).json({ error: `Coupon "${code}" has expired.` });
  }
  if (subtotal < discount.min_order) {
    return res.status(400).json({
      error: `Add ₹${(discount.min_order - subtotal).toFixed(0)} more to unlock ${code} (min. order ₹${discount.min_order}).`,
    });
  }

  let discountAmount = 0;
  if (discount.discount_type === 'percent') {
    discountAmount = (subtotal * discount.discount_value) / 100;
    if (discount.max_discount && discount.max_discount > 0) {
      discountAmount = Math.min(discountAmount, discount.max_discount);
    }
  } else {
    discountAmount = Math.min(discount.discount_value, subtotal);
  }
  discountAmount = Math.round(discountAmount * 100) / 100;

  return res.json({
    valid: true,
    discount: {
      code: discount.code,
      title: discount.title,
      description: discount.description,
      discount_type: discount.discount_type,
      discount_value: discount.discount_value,
      min_order: discount.min_order,
      max_discount: discount.max_discount,
    },
    discount_amount: discountAmount,
  });
});

// GET /api/blogs
router.get('/blogs', (req, res) => {
  const blogs = all(
    `SELECT id, slug, title, excerpt, cover_image, category, author, read_time, published_at
     FROM blogs
     WHERE is_published = 1
     ORDER BY published_at DESC, id DESC`
  );
  res.json({ blogs });
});

// GET /api/blogs/:slug
router.get('/blogs/:slug', (req, res) => {
  const blog = get('SELECT * FROM blogs WHERE slug = ? AND is_published = 1', [req.params.slug]);
  if (!blog) return res.status(404).json({ error: 'Article not found.' });
  return res.json({ blog });
});

module.exports = router;
