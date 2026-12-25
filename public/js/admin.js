(function () {
  let categories = [];
  let items = [];
  let discounts = [];
  let users = [];
  let posCart = {};

  function showGate() {
    document.getElementById('adminLoginGate').classList.remove('hidden');
    document.getElementById('adminApp').classList.add('hidden');
  }

  function showApp() {
    document.getElementById('adminLoginGate').classList.add('hidden');
    document.getElementById('adminApp').classList.remove('hidden');
  }

  function switchTab(tab) {
    document.querySelectorAll('.admin-tab').forEach((b) => {
      const active = b.dataset.tab === tab;
      b.className = `admin-tab shrink-0 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all ${
        active
          ? 'bg-orange-600 text-white shadow-sm'
          : 'text-stone-600 dark:text-zinc-400 hover:bg-stone-100 dark:hover:bg-zinc-800'
      }`;
    });
    document.querySelectorAll('.admin-panel').forEach((p) => p.classList.add('hidden'));
    const target = document.getElementById(`tab-${tab}`);
    if (target) target.classList.remove('hidden');

    if (tab === 'overview') loadOverview();
    if (tab === 'orders') loadOrders();
    if (tab === 'place-order') renderPOS();
    if (tab === 'categories') loadCategories();
    if (tab === 'items') loadItems();
    if (tab === 'discounts') loadDiscounts();
    if (tab === 'customers') loadCustomers();
  }
  window.switchAdminTab = switchTab;

  async function loadOverview() {
    try {
      const data = await AM.api('/api/admin/overview');
      const s = data.stats;
      document.getElementById('kpiGrid').innerHTML = [
        { label: 'Total Revenue', val: AM.formatINR(s.revenue), icon: '💰', color: 'text-emerald-600 dark:text-emerald-400' },
        { label: 'Total Orders', val: `${s.total_orders} (${s.pending_orders} active)`, icon: '🧾', color: 'text-orange-600 dark:text-orange-400' },
        { label: 'Menu Items', val: `${s.total_items} / ${s.total_categories} cats`, icon: '🍕', color: 'text-sky-600 dark:text-sky-400' },
        { label: 'Customers / Promos', val: `${s.total_users} / ${s.active_discounts}`, icon: '🎟️', color: 'text-violet-600 dark:text-violet-400' },
      ]
        .map(
          (k) => `
        <div class="card-surface p-5">
          <div class="flex items-center justify-between text-xs font-semibold text-stone-500 dark:text-zinc-400">
            <span>${k.label}</span>
            <span class="text-lg">${k.icon}</span>
          </div>
          <p class="mt-2 font-display text-xl sm:text-2xl font-bold ${k.color}">${k.val}</p>
        </div>`
        )
        .join('');

      const recent = data.recent_orders || [];
      document.getElementById('recentOrdersTable').innerHTML = recent.length
        ? `<table class="w-full text-left text-sm">
            <thead class="text-xs uppercase text-stone-500 border-b border-stone-200 dark:border-zinc-800">
              <tr><th class="py-2 pr-4">Order</th><th class="py-2 pr-4">Customer</th><th class="py-2 pr-4">Source</th><th class="py-2 pr-4">Total</th><th class="py-2">Status</th></tr>
            </thead>
            <tbody class="divide-y divide-stone-100 dark:divide-zinc-800">
              ${recent
                .map(
                  (o) => `<tr>
                    <td class="py-3 pr-4 font-bold">${AM.esc(o.order_code)}</td>
                    <td class="py-3 pr-4">${AM.esc(o.customer_name)}<div class="text-xs text-stone-400">${AM.esc(o.customer_contact)}</div></td>
                    <td class="py-3 pr-4 uppercase text-xs font-bold">${AM.esc(o.placed_by)}</td>
                    <td class="py-3 pr-4 font-bold">${AM.formatINR(o.total_amount)}</td>
                    <td class="py-3"><span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${AM.statusBadgeClass(o.status)}">${AM.esc(o.status)}</span></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>`
        : `<p class="text-sm text-stone-500">No orders yet.</p>`;
    } catch (e) {
      AM.toast(e.message, 'error');
    }
  }

  async function loadOrders() {
    const status = document.getElementById('adminOrderStatusFilter').value;
    const container = document.getElementById('adminOrdersList');
    try {
      const data = await AM.api(`/api/admin/orders?status=${encodeURIComponent(status)}`);
      const orders = data.orders || [];
      if (!orders.length) {
        container.innerHTML = `<div class="card-surface p-10 text-center text-sm text-stone-500">No orders matching this filter.</div>`;
        return;
      }
      container.innerHTML = orders
        .map(
          (o) => `
        <article class="card-surface p-5">
          <div class="flex flex-wrap items-start justify-between gap-4 pb-3 border-b border-stone-100 dark:border-zinc-800">
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="font-display text-lg font-bold">${AM.esc(o.order_code)}</h3>
                <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${AM.statusBadgeClass(o.status)}">${AM.esc(o.status)}</span>
                <span class="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-zinc-800 text-[10px] font-bold uppercase">${AM.esc(o.placed_by)}</span>
              </div>
              <p class="text-xs text-stone-500 dark:text-zinc-400 mt-1">${AM.formatDate(o.created_at)} · Payment: <strong>${AM.esc(o.payment_method)}</strong></p>
            </div>
            <div class="flex items-center gap-2">
              <select data-order-status="${o.id}" class="input-field !w-auto !py-1.5 text-xs font-bold">
                ${['Pending', 'Preparing', 'Out for Delivery', 'Delivered', 'Cancelled']
                  .map((st) => `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`)
                  .join('')}
              </select>
              <span class="font-display text-xl font-bold ml-2">${AM.formatINR(o.total_amount)}</span>
            </div>
          </div>

          <div class="grid md:grid-cols-2 gap-4 pt-3 text-sm">
            <div>
              <p class="text-xs uppercase font-bold text-stone-400 mb-1">Customer</p>
              <p class="font-bold">${AM.esc(o.customer_name)} (${AM.esc(o.customer_contact)})</p>
              <p class="text-xs text-stone-500 dark:text-zinc-400">${AM.esc(o.delivery_address)}</p>
              ${o.notes ? `<p class="text-xs mt-1 text-orange-600 dark:text-orange-400">Note: ${AM.esc(o.notes)}</p>` : ''}
            </div>
            <div>
              <p class="text-xs uppercase font-bold text-stone-400 mb-1">Items</p>
              <ul class="space-y-1 text-xs">
                ${(o.items || []).map((i) => `<li class="flex justify-between"><span>${i.quantity}× ${AM.esc(i.item_name)}</span><span class="font-bold">${AM.formatINR(i.line_total)}</span></li>`).join('')}
                ${o.discount_amount > 0 ? `<li class="flex justify-between text-emerald-600 font-semibold"><span>Discount (${AM.esc(o.discount_code)})</span><span>-${AM.formatINR(o.discount_amount)}</span></li>` : ''}
              </ul>
            </div>
          </div>
        </article>`
        )
        .join('');

      container.querySelectorAll('[data-order-status]').forEach((sel) => {
        sel.addEventListener('change', async () => {
          try {
            const res = await AM.api(`/api/admin/orders/${sel.dataset.orderStatus}/status`, {
              method: 'PATCH',
              body: { status: sel.value },
            });
            AM.toast(res.message, 'success');
            loadOrders();
          } catch (e) {
            AM.toast(e.message, 'error');
          }
        });
      });
    } catch (e) {
      AM.toast(e.message, 'error');
    }
  }

  async function loadCategories() {
    try {
      const data = await AM.api('/api/admin/categories');
      categories = data.categories || [];
      const catSel = document.getElementById('itemCategorySelect');
      if (catSel) {
        catSel.innerHTML = categories.map((c) => `<option value="${c.id}">${AM.esc(c.name)}</option>`).join('');
      }
      document.getElementById('categoriesList').innerHTML = categories
        .map(
          (c) => `
        <div class="flex items-center justify-between gap-3 p-3.5 rounded-2xl border border-stone-200 dark:border-zinc-800">
          <div class="flex items-center gap-3 min-w-0">
            <img src="${AM.esc(c.image_url || '/images/dish-pizza.jpg')}" alt="${AM.esc(c.name)}" class="w-12 h-12 rounded-xl object-cover shrink-0">
            <div class="min-w-0">
              <p class="font-bold text-sm truncate">${AM.esc(c.name)} <span class="text-xs font-medium text-stone-400">(${c.item_count} items)</span></p>
              <p class="text-xs text-stone-500 dark:text-zinc-400 truncate">${AM.esc(c.description)}</p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-cat-del="${c.id}" class="text-xs font-bold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 px-3 py-1.5 rounded-lg">Delete</button>
          </div>
        </div>`
        )
        .join('');

      document.querySelectorAll('[data-cat-del]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this category and all dishes inside it?')) return;
          try {
            const res = await AM.api(`/api/admin/categories/${btn.dataset.catDel}`, { method: 'DELETE' });
            AM.toast(res.message, 'info');
            loadCategories();
            loadItems();
          } catch (e) {
            AM.toast(e.message, 'error');
          }
        });
      });
    } catch (e) {
      AM.toast(e.message, 'error');
    }
  }

  async function loadItems() {
    try {
      const [catData, itemData] = await Promise.all([
        AM.api('/api/admin/categories'),
        AM.api('/api/admin/items'),
      ]);
      categories = catData.categories || [];
      items = itemData.items || [];

      const catSel = document.getElementById('itemCategorySelect');
      if (catSel) {
        catSel.innerHTML = categories.map((c) => `<option value="${c.id}">${AM.esc(c.name)}</option>`).join('');
      }

      document.getElementById('itemsList').innerHTML = items
        .map(
          (i) => `
        <div class="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 p-3.5 rounded-2xl border border-stone-200 dark:border-zinc-800 ${i.is_available ? '' : 'opacity-60'}">
          <div class="flex items-center gap-3 min-w-0 flex-1">
            <img src="${AM.esc(i.image_url)}" alt="${AM.esc(i.name)}" class="w-14 h-14 rounded-xl object-cover shrink-0">
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="veg-dot ${i.is_veg ? 'is-veg' : 'is-nonveg'}"></span>
                <p class="font-bold text-sm truncate">${AM.esc(i.name)}</p>
              </div>
              <p class="text-xs text-stone-500 dark:text-zinc-400">${AM.esc(i.category_name)} · <strong>${AM.formatINR(i.price)}</strong></p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button type="button" data-item-price="${i.id}" data-cur-price="${i.price}" class="text-xs font-bold px-2.5 py-1.5 rounded-lg border border-stone-200 dark:border-zinc-700 hover:border-orange-500">Edit ₹</button>
            <button type="button" data-item-toggle="${i.id}" data-avail="${i.is_available}" class="text-xs font-bold px-2.5 py-1.5 rounded-lg ${i.is_available ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-stone-200 text-stone-600 dark:bg-zinc-800'}">${i.is_available ? 'In Stock' : 'Hidden'}</button>
            <button type="button" data-item-del="${i.id}" class="text-xs font-bold text-red-600 px-2.5 py-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10">Delete</button>
          </div>
        </div>`
        )
        .join('');

      document.querySelectorAll('[data-item-price]').forEach((b) => {
        b.addEventListener('click', async () => {
          const next = prompt('Enter new price (₹):', b.dataset.curPrice);
          if (next === null) return;
          const num = Number(next);
          if (Number.isNaN(num) || num < 0) return AM.toast('Invalid price.', 'error');
          try {
            const res = await AM.api(`/api/admin/items/${b.dataset.itemPrice}`, {
              method: 'PUT',
              body: { price: num },
            });
            AM.toast(res.message, 'success');
            loadItems();
          } catch (e) {
            AM.toast(e.message, 'error');
          }
        });
      });

      document.querySelectorAll('[data-item-toggle]').forEach((b) => {
        b.addEventListener('click', async () => {
          const nextAvail = b.dataset.avail === '1' ? 0 : 1;
          try {
            await AM.api(`/api/admin/items/${b.dataset.itemToggle}`, {
              method: 'PUT',
              body: { is_available: nextAvail },
            });
            loadItems();
          } catch (e) {
            AM.toast(e.message, 'error');
          }
        });
      });

      document.querySelectorAll('[data-item-del]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!confirm('Delete this menu item?')) return;
          try {
            const res = await AM.api(`/api/admin/items/${b.dataset.itemDel}`, { method: 'DELETE' });
            AM.toast(res.message, 'info');
            loadItems();
          } catch (e) {
            AM.toast(e.message, 'error');
          }
        });
      });
    } catch (e) {
      AM.toast(e.message, 'error');
    }
  }

  async function loadDiscounts() {
    try {
      const data = await AM.api('/api/admin/discounts');
      discounts = data.discounts || [];
      document.getElementById('discountsList').innerHTML = discounts
        .map(
          (d) => `
        <div class="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl border border-dashed border-2 ${d.is_active ? 'border-orange-300 dark:border-orange-500/40' : 'border-stone-200 dark:border-zinc-800 opacity-60'}">
          <div>
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-0.5 rounded-md bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 text-xs font-extrabold">${AM.esc(d.code)}</span>
              <span class="font-bold text-sm">${AM.esc(d.title)}</span>
            </div>
            <p class="text-xs text-stone-500 dark:text-zinc-400 mt-1">
              ${d.discount_type === 'percent' ? `${d.discount_value}% OFF` : `Flat ${AM.formatINR(d.discount_value)} OFF`}
              · Min ${AM.formatINR(d.min_order)}
              ${d.expires_at ? `· Expires ${AM.esc(d.expires_at)}` : ''}
            </p>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" data-disc-toggle="${d.id}" data-active="${d.is_active}" class="text-xs font-bold px-3 py-1.5 rounded-lg ${d.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-stone-200 text-stone-700'}">${d.is_active ? 'Active' : 'Paused'}</button>
            <button type="button" data-disc-del="${d.id}" class="text-xs font-bold text-red-600 px-2.5 py-1.5 rounded-lg hover:bg-red-50">Delete</button>
          </div>
        </div>`
        )
        .join('');

      document.querySelectorAll('[data-disc-toggle]').forEach((b) => {
        b.addEventListener('click', async () => {
          await AM.api(`/api/admin/discounts/${b.dataset.discToggle}`, {
            method: 'PUT',
            body: { is_active: b.dataset.active === '1' ? 0 : 1 },
          });
          loadDiscounts();
        });
      });

      document.querySelectorAll('[data-disc-del]').forEach((b) => {
        b.addEventListener('click', async () => {
          if (!confirm('Delete this discount code?')) return;
          await AM.api(`/api/admin/discounts/${b.dataset.discDel}`, { method: 'DELETE' });
          AM.toast('Discount removed.', 'info');
          loadDiscounts();
        });
      });
    } catch (e) {
      AM.toast(e.message, 'error');
    }
  }

  async function loadCustomers() {
    try {
      const data = await AM.api('/api/admin/users');
      users = data.users || [];
      document.getElementById('customersTable').innerHTML = `
        <table class="w-full text-left text-sm">
          <thead class="text-xs uppercase text-stone-500 border-b border-stone-200 dark:border-zinc-800">
            <tr><th class="py-2 pr-4">Name</th><th class="py-2 pr-4">Email</th><th class="py-2 pr-4">Contact</th><th class="py-2 pr-4">Address</th><th class="py-2">Role</th></tr>
          </thead>
          <tbody class="divide-y divide-stone-100 dark:divide-zinc-800">
            ${users
              .map(
                (u) => `<tr>
                  <td class="py-3 pr-4 font-bold">${AM.esc(u.name)}</td>
                  <td class="py-3 pr-4">${AM.esc(u.email)}</td>
                  <td class="py-3 pr-4 font-mono text-xs">${AM.esc(u.contact)}</td>
                  <td class="py-3 pr-4 text-xs text-stone-500 max-w-xs truncate">${AM.esc(u.address)}</td>
                  <td class="py-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${u.role === 'admin' ? 'bg-orange-100 text-orange-700' : 'bg-stone-100 text-stone-600 dark:bg-zinc-800 dark:text-zinc-300'}">${u.role}</span></td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`;
    } catch (e) {
      AM.toast(e.message, 'error');
    }
  }

  async function renderPOS() {
    if (!items.length) {
      const data = await AM.api('/api/admin/items');
      items = data.items || [];
    }
    if (!users.length) {
      const data = await AM.api('/api/admin/users');
      users = data.users || [];
    }
    const custSel = document.getElementById('posCustomerSelect');
    custSel.innerHTML =
      `<option value="">-- Enter new / walk-in customer --</option>` +
      users
        .filter((u) => u.role === 'user')
        .map((u) => `<option value="${u.id}">${AM.esc(u.name)} (${AM.esc(u.contact)})</option>`)
        .join('');

    const picker = document.getElementById('posItemsPicker');
    picker.innerHTML = items
      .map(
        (i) => `
      <button type="button" data-pos-add="${i.id}" class="text-left p-2.5 rounded-xl border border-stone-200 dark:border-zinc-800 hover:border-orange-500 flex items-center justify-between gap-2 transition-colors">
        <div class="min-w-0">
          <p class="text-xs font-bold truncate">${AM.esc(i.name)}</p>
          <p class="text-[11px] text-stone-500">${AM.formatINR(i.price)}</p>
        </div>
        <span class="w-7 h-7 rounded-lg bg-orange-100 dark:bg-orange-500/20 text-orange-600 font-bold text-sm flex items-center justify-center shrink-0">+</span>
      </button>`
      )
      .join('');

    picker.querySelectorAll('[data-pos-add]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = Number(btn.dataset.posAdd);
        posCart[id] = (posCart[id] || 0) + 1;
        updatePOSCart();
      });
    });

    updatePOSCart();
  }

  function updatePOSCart() {
    const entries = Object.entries(posCart).filter(([, qty]) => qty > 0);
    const list = document.getElementById('posCartList');
    let subtotal = 0;
    if (!entries.length) {
      list.innerHTML = `<p class="text-xs text-stone-400">Tap dishes on the left to build this order.</p>`;
    } else {
      list.innerHTML = entries
        .map(([idStr, qty]) => {
          const item = items.find((x) => x.id === Number(idStr));
          if (!item) return '';
          const line = item.price * qty;
          subtotal += line;
          return `<div class="flex items-center justify-between gap-2 py-1.5 border-b border-stone-100 dark:border-zinc-800">
            <span class="truncate flex-1">${AM.esc(item.name)}</span>
            <div class="flex items-center gap-1.5">
              <button type="button" data-pos-dec="${item.id}" class="w-6 h-6 rounded bg-stone-100 dark:bg-zinc-800 font-bold">−</button>
              <span class="w-5 text-center font-bold">${qty}</span>
              <button type="button" data-pos-inc="${item.id}" class="w-6 h-6 rounded bg-stone-100 dark:bg-zinc-800 font-bold">+</button>
            </div>
            <span class="font-bold w-16 text-right">${AM.formatINR(line)}</span>
          </div>`;
        })
        .join('');
      list.querySelectorAll('[data-pos-dec]').forEach((b) =>
        b.addEventListener('click', () => {
          const id = Number(b.dataset.posDec);
          posCart[id] = Math.max(0, (posCart[id] || 0) - 1);
          updatePOSCart();
        })
      );
      list.querySelectorAll('[data-pos-inc]').forEach((b) =>
        b.addEventListener('click', () => {
          const id = Number(b.dataset.posInc);
          posCart[id] = (posCart[id] || 0) + 1;
          updatePOSCart();
        })
      );
    }
    document.getElementById('posSubtotal').textContent = AM.formatINR(subtotal);
  }

  function bindForms() {
    AM.enforceDigitsMax10(document.getElementById('posContact'));

    document.getElementById('adminOrderStatusFilter').addEventListener('change', loadOrders);

    document.getElementById('posCustomerSelect').addEventListener('change', (e) => {
      const id = Number(e.target.value);
      const u = users.find((x) => x.id === id);
      if (u) {
        document.getElementById('posName').value = u.name;
        document.getElementById('posEmail').value = u.email;
        document.getElementById('posContact').value = (u.contact || '').slice(0, 10);
        document.getElementById('posAddress').value = u.address;
      }
    });

    document.getElementById('posSubmitBtn').addEventListener('click', async () => {
      const orderItems = Object.entries(posCart)
        .filter(([, q]) => q > 0)
        .map(([id, quantity]) => ({ menu_item_id: Number(id), quantity }));
      if (!orderItems.length) return AM.toast('Add at least one item to place an order.', 'warning');

      try {
        const res = await AM.api('/api/admin/orders', {
          method: 'POST',
          body: {
            user_id: document.getElementById('posCustomerSelect').value || null,
            customer_name: document.getElementById('posName').value,
            customer_email: document.getElementById('posEmail').value,
            customer_contact: document.getElementById('posContact').value,
            delivery_address: document.getElementById('posAddress').value,
            payment_method: document.getElementById('posPayment').value,
            discount_code: document.getElementById('posCoupon').value,
            status: document.getElementById('posStatus').value,
            notes: document.getElementById('posNotes').value,
            items: orderItems,
          },
        });
        AM.toast(res.message, 'success');
        posCart = {};
        document.getElementById('posCoupon').value = '';
        document.getElementById('posNotes').value = '';
        updatePOSCart();
        switchTab('orders');
      } catch (e) {
        AM.toast(e.message, 'error');
      }
    });

    document.getElementById('categoryForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await AM.api('/api/admin/categories', {
          method: 'POST',
          body: Object.fromEntries(fd.entries()),
        });
        AM.toast(res.message, 'success');
        e.target.reset();
        loadCategories();
      } catch (err) {
        AM.toast(err.message, 'error');
      }
    });

    document.getElementById('itemForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const body = Object.fromEntries(fd.entries());
      body.is_veg = e.target.is_veg.checked ? 1 : 0;
      body.is_featured = e.target.is_featured.checked ? 1 : 0;
      try {
        const res = await AM.api('/api/admin/items', { method: 'POST', body });
        AM.toast(res.message, 'success');
        e.target.reset();
        loadItems();
      } catch (err) {
        AM.toast(err.message, 'error');
      }
    });

    document.getElementById('discountForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await AM.api('/api/admin/discounts', {
          method: 'POST',
          body: Object.fromEntries(fd.entries()),
        });
        AM.toast(res.message, 'success');
        e.target.reset();
        loadDiscounts();
      } catch (err) {
        AM.toast(err.message, 'error');
      }
    });

    document.querySelectorAll('.admin-tab').forEach((b) => {
      b.addEventListener('click', () => switchTab(b.dataset.tab));
    });

    document.getElementById('adminLogoutBtn').addEventListener('click', async () => {
      await AM.api('/api/auth/logout', { method: 'POST' });
      showGate();
    });

    document.getElementById('adminLoginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('adminLoginErr');
      errEl.classList.add('hidden');
      const fd = new FormData(e.target);
      try {
        const res = await AM.api('/api/auth/login', {
          method: 'POST',
          body: { email: fd.get('email'), password: fd.get('password') },
        });
        if (res.user.role !== 'admin') {
          await AM.api('/api/auth/logout', { method: 'POST' });
          throw new Error('This account does not have Administrator access.');
        }
        AM.toast('Signed in to AM Admin Dashboard!', 'success');
        showApp();
        switchTab('overview');
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });
  }

  async function init() {
    bindForms();
    try {
      const data = await AM.api('/api/auth/me');
      if (data.user && data.user.role === 'admin') {
        showApp();
        switchTab('overview');
      } else {
        showGate();
      }
    } catch (e) {
      showGate();
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
