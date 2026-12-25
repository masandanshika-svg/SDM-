const express = require('express');
const { all, get, run } = require('../db');
const { requireAdmin } = require('../middleware');
const { slugify } = require('../seed');
const { createOrderRecord } = require('./orders');

const router = express.Router();

// Protect all admin routes
router.use(requireAdmin);

// GET /api/admin/overview
router.get('/overview', (req, res) => {
  const revenueRow = get(
    "SELECT COALESCE(SUM(total_amount), 0) AS revenue, COUNT(*) AS paid_orders FROM orders WHERE status != 'Cancelled'"
  );
  const totalOrders = get('SELECT COUNT(*) AS cnt FROM orders').cnt;
  const pendingOrders = get("SELECT COUNT(*) AS cnt FROM orders WHERE status IN ('Pending', 'Preparing')").cnt;
  const totalItems = get('SELECT COUNT(*) AS cnt FROM menu_items').cnt;
  const totalCategories = get('SELECT COUNT(*) AS cnt FROM categories').cnt;
  const activeDiscounts = get('SELECT COUNT(*) AS cnt FROM discounts WHERE is_active = 1').cnt;
  const totalUsers = get("SELECT COUNT(*) AS cnt FROM users WHERE role = 'user'").cnt;

  const recentOrders = all('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 6');
  for (const o of recentOrders) {
    o.items = all('SELECT * FROM order_items WHERE order_id = ?', [o.id]);
  }

  res.json({
    stats: {
      revenue: Math.round((revenueRow.revenue || 0) * 100) / 100,
      total_orders: totalOrders,
      pending_orders: pendingOrders,
      total_items: totalItems,
      total_categories: totalCategories,
      active_discounts: activeDiscounts,
      total_users: totalUsers,
    },
    recent_orders: recentOrders,
  });
});

// ================= CATEGORIES =================
router.get('/categories', (req, res) => {
  const categories = all(`
    SELECT c.*,
           (SELECT COUNT(*) FROM menu_items m WHERE m.category_id = c.id) AS item_count
    FROM categories c
    ORDER BY c.sort_order ASC, c.id DESC
  `);
  res.json({ categories });
});

router.post('/categories', (req, res) => {
  const name = String(req.body.name || '').trim();
  const description = String(req.body.description || '').trim();
  const imageUrl = String(req.body.image_url || '/images/dish-pizza.jpg').trim();
  const sortOrder = Number(req.body.sort_order || 0);

  if (!name) return res.status(400).json({ error: 'Category name is required.' });
  const slug = slugify(name);
  const exists = get('SELECT id FROM categories WHERE LOWER(name) = LOWER(?) OR slug = ?', [name, slug]);
  if (exists) return res.status(409).json({ error: 'A category with that name already exists.' });

  const info = run(
    'INSERT INTO categories (name, slug, description, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, ?, 1)',
    [name, slug, description, imageUrl, sortOrder]
  );
  const category = get('SELECT * FROM categories WHERE id = ?', [info.lastInsertRowid]);
  res.status(201).json({ message: 'Category added successfully.', category });
});

router.put('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM categories WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Category not found.' });

  const name = String(req.body.name ?? existing.name).trim();
  const description = String(req.body.description ?? existing.description).trim();
  const imageUrl = String(req.body.image_url ?? existing.image_url).trim();
  const sortOrder = Number(req.body.sort_order ?? existing.sort_order);
  const isActive = req.body.is_active === undefined ? existing.is_active : req.body.is_active ? 1 : 0;

  if (!name) return res.status(400).json({ error: 'Category name cannot be empty.' });
  const slug = slugify(name);

  run(
    'UPDATE categories SET name = ?, slug = ?, description = ?, image_url = ?, sort_order = ?, is_active = ? WHERE id = ?',
    [name, slug, description, imageUrl, sortOrder, isActive, id]
  );
  res.json({ message: 'Category updated.', category: get('SELECT * FROM categories WHERE id = ?', [id]) });
});

router.delete('/categories/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT id FROM categories WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Category not found.' });
  run('DELETE FROM categories WHERE id = ?', [id]);
  res.json({ message: 'Category deleted.' });
});

// ================= MENU ITEMS =================
router.get('/items', (req, res) => {
  const items = all(`
    SELECT m.*, c.name AS category_name
    FROM menu_items m
    JOIN categories c ON c.id = m.category_id
    ORDER BY m.id DESC
  `);
  res.json({ items });
});

router.post('/items', (req, res) => {
  const categoryId = Number(req.body.category_id);
  const name = String(req.body.name || '').trim();
  const description = String(req.body.description || '').trim();
  const price = Number(req.body.price);
  const originalPrice = req.body.original_price ? Number(req.body.original_price) : null;
  const imageUrl = String(req.body.image_url || '/images/dish-pasta.jpg').trim();
  const isVeg = req.body.is_veg === false || req.body.is_veg === 0 || req.body.is_veg === '0' ? 0 : 1;
  const isFeatured = req.body.is_featured ? 1 : 0;
  const isAvailable = req.body.is_available === false || req.body.is_available === 0 ? 0 : 1;
  const prepTime = Math.max(5, Number(req.body.prep_time || 18));

  if (!categoryId || !get('SELECT id FROM categories WHERE id = ?', [categoryId])) {
    return res.status(400).json({ error: 'Please select a valid category.' });
  }
  if (!name) return res.status(400).json({ error: 'Item name is required.' });
  if (Number.isNaN(price) || price < 0) return res.status(400).json({ error: 'Enter a valid item price.' });

  let slug = slugify(name);
  if (get('SELECT id FROM menu_items WHERE slug = ?', [slug])) {
    slug = `${slug}-${Date.now().toString(36)}`;
  }

  const info = run(
    `INSERT INTO menu_items (category_id, name, slug, description, price, original_price, image_url, is_veg, is_featured, is_available, prep_time, rating)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4.8)`,
    [categoryId, name, slug, description, price, originalPrice, imageUrl, isVeg, isFeatured, isAvailable, prepTime]
  );
  const item = get(
    `SELECT m.*, c.name AS category_name FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`,
    [info.lastInsertRowid]
  );
  res.status(201).json({ message: 'Menu item added successfully.', item });
});

router.put('/items/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM menu_items WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Menu item not found.' });

  const categoryId = Number(req.body.category_id ?? existing.category_id);
  const name = String(req.body.name ?? existing.name).trim();
  const description = String(req.body.description ?? existing.description).trim();
  const price = req.body.price !== undefined ? Number(req.body.price) : existing.price;
  const originalPrice =
    req.body.original_price === '' || req.body.original_price === null
      ? null
      : req.body.original_price !== undefined
      ? Number(req.body.original_price)
      : existing.original_price;
  const imageUrl = String(req.body.image_url ?? existing.image_url).trim();
  const isVeg = req.body.is_veg === undefined ? existing.is_veg : req.body.is_veg ? 1 : 0;
  const isFeatured = req.body.is_featured === undefined ? existing.is_featured : req.body.is_featured ? 1 : 0;
  const isAvailable = req.body.is_available === undefined ? existing.is_available : req.body.is_available ? 1 : 0;
  const prepTime = Number(req.body.prep_time ?? existing.prep_time);

  if (!name) return res.status(400).json({ error: 'Item name is required.' });
  if (Number.isNaN(price) || price < 0) return res.status(400).json({ error: 'Enter a valid price.' });

  run(
    `UPDATE menu_items
     SET category_id = ?, name = ?, description = ?, price = ?, original_price = ?,
         image_url = ?, is_veg = ?, is_featured = ?, is_available = ?, prep_time = ?
     WHERE id = ?`,
    [categoryId, name, description, price, originalPrice, imageUrl, isVeg, isFeatured, isAvailable, prepTime, id]
  );

  const item = get(
    `SELECT m.*, c.name AS category_name FROM menu_items m JOIN categories c ON c.id = m.category_id WHERE m.id = ?`,
    [id]
  );
  res.json({ message: 'Menu item updated.', item });
});

router.delete('/items/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT id FROM menu_items WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Menu item not found.' });
  run('DELETE FROM menu_items WHERE id = ?', [id]);
  res.json({ message: 'Menu item deleted.' });
});

// ================= DISCOUNTS =================
router.get('/discounts', (req, res) => {
  const discounts = all('SELECT * FROM discounts ORDER BY id DESC');
  res.json({ discounts });
});

router.post('/discounts', (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const title = String(req.body.title || '').trim();
  const description = String(req.body.description || '').trim();
  const type = req.body.discount_type === 'flat' ? 'flat' : 'percent';
  const value = Number(req.body.discount_value);
  const minOrder = Math.max(0, Number(req.body.min_order || 0));
  const maxDiscount = req.body.max_discount ? Number(req.body.max_discount) : null;
  const expiresAt = String(req.body.expires_at || '').trim() || null;

  if (!code || code.length < 3) return res.status(400).json({ error: 'Coupon code must be at least 3 characters.' });
  if (!title) return res.status(400).json({ error: 'Discount title is required.' });
  if (Number.isNaN(value) || value <= 0) return res.status(400).json({ error: 'Discount value must be greater than 0.' });
  if (type === 'percent' && value > 90) return res.status(400).json({ error: 'Percentage discount cannot exceed 90%.' });
  if (get('SELECT id FROM discounts WHERE UPPER(code) = ?', [code])) {
    return res.status(409).json({ error: `Coupon code "${code}" already exists.` });
  }

  const info = run(
    `INSERT INTO discounts (code, title, description, discount_type, discount_value, min_order, max_discount, expires_at, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [code, title, description, type, value, minOrder, maxDiscount, expiresAt]
  );
  res.status(201).json({
    message: `Discount code ${code} created.`,
    discount: get('SELECT * FROM discounts WHERE id = ?', [info.lastInsertRowid]),
  });
});

router.put('/discounts/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = get('SELECT * FROM discounts WHERE id = ?', [id]);
  if (!existing) return res.status(404).json({ error: 'Discount not found.' });

  const isActive = req.body.is_active === undefined ? existing.is_active : req.body.is_active ? 1 : 0;
  const title = String(req.body.title ?? existing.title).trim();
  const description = String(req.body.description ?? existing.description).trim();
  const minOrder = req.body.min_order !== undefined ? Math.max(0, Number(req.body.min_order)) : existing.min_order;
  const expiresAt = req.body.expires_at !== undefined ? String(req.body.expires_at || '').trim() || null : existing.expires_at;

  run(
    'UPDATE discounts SET title = ?, description = ?, min_order = ?, expires_at = ?, is_active = ? WHERE id = ?',
    [title, description, minOrder, expiresAt, isActive, id]
  );
  res.json({ message: 'Discount updated.', discount: get('SELECT * FROM discounts WHERE id = ?', [id]) });
});

router.delete('/discounts/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!get('SELECT id FROM discounts WHERE id = ?', [id])) {
    return res.status(404).json({ error: 'Discount not found.' });
  }
  run('DELETE FROM discounts WHERE id = ?', [id]);
  res.json({ message: 'Discount deleted.' });
});

// ================= ORDERS (View & Admin Place Order) =================
router.get('/orders', (req, res) => {
  const statusFilter = req.query.status;
  let orders;
  if (statusFilter && statusFilter !== 'all') {
    orders = all('SELECT * FROM orders WHERE status = ? ORDER BY created_at DESC, id DESC', [statusFilter]);
  } else {
    orders = all('SELECT * FROM orders ORDER BY created_at DESC, id DESC');
  }
  for (const order of orders) {
    order.items = all('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  }
  res.json({ orders });
});

router.post('/orders', (req, res) => {
  try {
    const order = createOrderRecord({
      userId: req.body.user_id ? Number(req.body.user_id) : null,
      customerName: req.body.customer_name,
      customerEmail: req.body.customer_email || '',
      customerContact: req.body.customer_contact,
      deliveryAddress: req.body.delivery_address,
      paymentMethod: req.body.payment_method || 'Cash',
      items: req.body.items,
      discountCode: req.body.discount_code,
      notes: req.body.notes || 'Placed by Admin',
      placedBy: 'admin',
      initialStatus: req.body.status || 'Preparing',
    });
    res.status(201).json({
      message: `Order ${order.order_code} placed successfully on behalf of ${order.customer_name}.`,
      order,
    });
  } catch (err) {
    if (err && err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Admin place order error:', err);
    return res.status(500).json({ error: 'Unable to place order.' });
  }
});

router.patch('/orders/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '').trim();
  const allowed = ['Pending', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  if (!get('SELECT id FROM orders WHERE id = ?', [id])) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  run("UPDATE orders SET status = ?, updated_at = datetime('now') WHERE id = ?", [status, id]);
  res.json({ message: `Order updated to ${status}.` });
});

// ================= CUSTOMERS =================
router.get('/users', (req, res) => {
  const users = all(
    `SELECT id, name, email, contact, address, role, created_at
     FROM users
     ORDER BY created_at DESC, id DESC`
  );
  res.json({ users });
});

module.exports = router;
