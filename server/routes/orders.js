const express = require('express');
const { all, get, run, transaction } = require('../db');
const { generateOrderCode } = require('../crypto');
const { requireAuth, normalizeContact } = require('../middleware');

const router = express.Router();

/**
 * Shared server-authoritative order pricing & creation logic.
 * Used by both Customer Checkout and Admin "Place Order".
 */
function createOrderRecord({
  userId = null,
  customerName,
  customerEmail = '',
  customerContact,
  deliveryAddress,
  paymentMethod = 'COD',
  items = [],
  discountCode = '',
  notes = '',
  placedBy = 'user',
  initialStatus = 'Pending',
}) {
  if (!customerName || String(customerName).trim().length < 2) {
    throw { status: 400, message: 'Customer name is required.' };
  }
  const contactCheck = normalizeContact(customerContact);
  if (!contactCheck.valid) {
    throw { status: 400, message: contactCheck.error };
  }
  if (!deliveryAddress || String(deliveryAddress).trim().length < 5) {
    throw { status: 400, message: 'Delivery address is required.' };
  }
  if (!Array.isArray(items) || items.length === 0) {
    throw { status: 400, message: 'Your order must include at least one menu item.' };
  }

  // Validate items against SQLite
  const resolvedItems = [];
  let subtotal = 0;

  for (const entry of items) {
    const itemId = Number(entry.menu_item_id || entry.id);
    const qty = Math.floor(Number(entry.quantity || 0));
    if (!itemId || qty < 1 || qty > 50) {
      throw { status: 400, message: 'Invalid item or quantity in order.' };
    }
    const dbItem = get('SELECT id, name, price, is_available FROM menu_items WHERE id = ?', [itemId]);
    if (!dbItem) {
      throw { status: 404, message: `Menu item #${itemId} not found.` };
    }
    if (!dbItem.is_available && placedBy !== 'admin') {
      throw { status: 400, message: `"${dbItem.name}" is currently unavailable.` };
    }
    const lineTotal = Math.round(dbItem.price * qty * 100) / 100;
    subtotal += lineTotal;
    resolvedItems.push({
      menu_item_id: dbItem.id,
      item_name: dbItem.name,
      unit_price: dbItem.price,
      quantity: qty,
      line_total: lineTotal,
    });
  }
  subtotal = Math.round(subtotal * 100) / 100;

  // Apply discount code if provided
  let appliedCode = null;
  let discountAmount = 0;
  const cleanCode = String(discountCode || '').trim().toUpperCase();
  if (cleanCode) {
    const discount = get('SELECT * FROM discounts WHERE UPPER(code) = ? AND is_active = 1', [cleanCode]);
    const today = new Date().toISOString().slice(0, 10);
    if (!discount) {
      throw { status: 400, message: `Coupon "${cleanCode}" is invalid or inactive.` };
    }
    if (discount.expires_at && discount.expires_at < today) {
      throw { status: 400, message: `Coupon "${cleanCode}" has expired.` };
    }
    if (subtotal < discount.min_order) {
      throw { status: 400, message: `Minimum order for ${cleanCode} is ₹${discount.min_order}.` };
    }
    if (discount.discount_type === 'percent') {
      discountAmount = (subtotal * discount.discount_value) / 100;
      if (discount.max_discount && discount.max_discount > 0) {
        discountAmount = Math.min(discountAmount, discount.max_discount);
      }
    } else {
      discountAmount = Math.min(discount.discount_value, subtotal);
    }
    discountAmount = Math.round(discountAmount * 100) / 100;
    appliedCode = discount.code;
  }

  const deliveryFee = subtotal >= 499 ? 0 : 39;
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round(taxable * 0.05 * 100) / 100;
  const totalAmount = Math.round((taxable + deliveryFee + taxAmount) * 100) / 100;

  const allowedPayments = ['COD', 'UPI', 'Card', 'Cash'];
  const finalPayment = allowedPayments.includes(paymentMethod) ? paymentMethod : 'COD';
  const allowedStatuses = ['Pending', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled'];
  const finalStatus = allowedStatuses.includes(initialStatus) ? initialStatus : 'Pending';
  const orderCode = generateOrderCode();

  let orderId;
  transaction(() => {
    const info = run(
      `INSERT INTO orders (
         order_code, user_id, customer_name, customer_email, customer_contact,
         delivery_address, payment_method, subtotal, discount_code, discount_amount,
         delivery_fee, tax_amount, total_amount, status, notes, placed_by
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        orderCode,
        userId,
        String(customerName).trim(),
        String(customerEmail || '').trim(),
        contactCheck.value,
        String(deliveryAddress).trim(),
        finalPayment,
        subtotal,
        appliedCode,
        discountAmount,
        deliveryFee,
        taxAmount,
        totalAmount,
        finalStatus,
        String(notes || '').trim(),
        placedBy,
      ],
      false
    );
    orderId = info.lastInsertRowid;

    for (const line of resolvedItems) {
      run(
        `INSERT INTO order_items (order_id, menu_item_id, item_name, unit_price, quantity, line_total)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [orderId, line.menu_item_id, line.item_name, line.unit_price, line.quantity, line.line_total],
        false
      );
    }
  });

  const order = get('SELECT * FROM orders WHERE id = ?', [orderId]);
  order.items = all('SELECT * FROM order_items WHERE order_id = ?', [orderId]);
  return order;
}

// POST /api/orders (Customer places an order)
router.post('/', requireAuth, (req, res) => {
  try {
    const sessionUser = req.session.user;
    const order = createOrderRecord({
      userId: sessionUser.id,
      customerName: req.body.customer_name || sessionUser.name,
      customerEmail: sessionUser.email,
      customerContact: req.body.customer_contact || sessionUser.contact,
      deliveryAddress: req.body.delivery_address || sessionUser.address,
      paymentMethod: req.body.payment_method || 'COD',
      items: req.body.items,
      discountCode: req.body.discount_code,
      notes: req.body.notes,
      placedBy: 'user',
      initialStatus: 'Pending',
    });
    return res.status(201).json({
      message: `Order ${order.order_code} placed successfully!`,
      order,
    });
  } catch (err) {
    if (err && err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Order create error:', err);
    return res.status(500).json({ error: 'Unable to place order right now.' });
  }
});

// GET /api/orders/my (Customer order history)
router.get('/my', requireAuth, (req, res) => {
  const orders = all(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC',
    [req.session.user.id]
  );
  for (const order of orders) {
    order.items = all('SELECT * FROM order_items WHERE order_id = ?', [order.id]);
  }
  res.json({ orders });
});

// PATCH /api/orders/:id/cancel (Customer cancels own Pending order)
router.patch('/:id/cancel', requireAuth, (req, res) => {
  const order = get('SELECT * FROM orders WHERE id = ? AND user_id = ?', [
    Number(req.params.id),
    req.session.user.id,
  ]);
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  if (order.status !== 'Pending') {
    return res.status(400).json({ error: 'Only pending orders can be cancelled.' });
  }
  run("UPDATE orders SET status = 'Cancelled', updated_at = datetime('now') WHERE id = ?", [order.id]);
  return res.json({ message: 'Order cancelled successfully.' });
});

module.exports = { router, createOrderRecord };
