(function () {
  const CART_KEY = 'am_cart_v1';
  const COUPON_KEY = 'am_coupon_v1';

  let categories = [];
  let allItems = [];
  let activeCategory = 'all';
  let cart = loadCart();
  let appliedDiscount = loadCoupon();

  function loadCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (e) {}
  }

  function loadCoupon() {
    try {
      const raw = localStorage.getItem(COUPON_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveCoupon(coupon) {
    appliedDiscount = coupon;
    try {
      if (coupon) localStorage.setItem(COUPON_KEY, JSON.stringify(coupon));
      else localStorage.removeItem(COUPON_KEY);
    } catch (e) {}
  }

  function cartSubtotal() {
    return Math.round(cart.reduce((sum, i) => sum + i.price * i.qty, 0) * 100) / 100;
  }

  function cartCount() {
    return cart.reduce((sum, i) => sum + i.qty, 0);
  }

  function computeBill() {
    const subtotal = cartSubtotal();
    let discountAmount = 0;
    if (appliedDiscount && subtotal >= appliedDiscount.min_order) {
      if (appliedDiscount.discount_type === 'percent') {
        discountAmount = (subtotal * appliedDiscount.discount_value) / 100;
        if (appliedDiscount.max_discount) {
          discountAmount = Math.min(discountAmount, appliedDiscount.max_discount);
        }
      } else {
        discountAmount = Math.min(appliedDiscount.discount_value, subtotal);
      }
      discountAmount = Math.round(discountAmount * 100) / 100;
    }
    const deliveryFee = subtotal === 0 ? 0 : subtotal >= 499 ? 0 : 39;
    const taxable = Math.max(0, subtotal - discountAmount);
    const taxAmount = Math.round(taxable * 0.05 * 100) / 100;
    const total = Math.round((taxable + deliveryFee + taxAmount) * 100) / 100;
    return { subtotal, discountAmount, deliveryFee, taxAmount, total };
  }

  function bounceBadge() {
    const badge = document.getElementById('cartCountBadge');
    if (!badge) return;
    badge.classList.remove('animate-badge-bounce');
    void badge.offsetWidth;
    badge.classList.add('animate-badge-bounce');
  }

  function addToCart(item) {
    const existing = cart.find((c) => c.id === item.id);
    if (existing) {
      existing.qty = Math.min(30, existing.qty + 1);
    } else {
      cart.push({
        id: item.id,
        name: item.name,
        price: item.price,
        image_url: item.image_url,
        is_veg: item.is_veg,
        qty: 1,
      });
    }
    saveCart();
    updateCartUI();
    renderMenuGrid(currentFilteredItems);
    bounceBadge();
    AM.toast(`Added ${item.name} to cart`, 'success');
  }

  function changeQty(itemId, delta) {
    const idx = cart.findIndex((c) => c.id === itemId);
    if (idx === -1) return;
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) {
      cart.splice(idx, 1);
    }
    if (appliedDiscount && cartSubtotal() < appliedDiscount.min_order) {
      saveCoupon(null);
      AM.toast('Coupon removed because cart fell below minimum order.', 'info');
    }
    saveCart();
    updateCartUI();
    renderMenuGrid(currentFilteredItems);
  }

  function updateCartUI() {
    const count = cartCount();
    const bill = computeBill();

    const badge = document.getElementById('cartCountBadge');
    if (badge) badge.textContent = count;

    // Mobile sticky cart bar
    const mobileBar = document.getElementById('mobileCartBar');
    const mobileSummary = document.getElementById('mobileCartSummary');
    if (mobileBar && mobileSummary) {
      if (count > 0) {
        mobileBar.classList.remove('hidden');
        mobileSummary.textContent = `${count} ${count === 1 ? 'item' : 'items'} · ${AM.formatINR(bill.total)}`;
      } else {
        mobileBar.classList.add('hidden');
      }
    }

    // Free delivery progress
    const freeBar = document.getElementById('freeDeliveryBar');
    const freeMsg = document.getElementById('freeDeliveryMsg');
    if (freeBar && freeMsg) {
      const pct = Math.min(100, (bill.subtotal / 499) * 100);
      freeBar.style.width = `${pct}%`;
      freeMsg.textContent =
        bill.subtotal >= 499
          ? '🎉 You unlocked FREE delivery!'
          : `Add ${AM.formatINR(499 - bill.subtotal)} more for FREE delivery`;
    }

    // Drawer items
    const list = document.getElementById('cartItemsList');
    if (list) {
      if (cart.length === 0) {
        list.innerHTML = `
          <div class="h-full flex flex-col items-center justify-center text-center py-12 px-4">
            <div class="w-16 h-16 rounded-2xl bg-orange-50 dark:bg-orange-500/10 text-3xl flex items-center justify-center mb-3">🍽️</div>
            <p class="font-display font-bold text-lg">Your cart is empty</p>
            <p class="text-sm text-stone-500 dark:text-zinc-400 mt-1">Add wood-fired pizzas, biryani, burgers, or desserts to start ordering.</p>
          </div>
        `;
      } else {
        list.innerHTML = cart
          .map(
            (i) => `
          <div class="flex items-center gap-3 p-3 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <img src="${AM.esc(i.image_url)}" alt="${AM.esc(i.name)}" class="w-16 h-16 rounded-xl object-cover shrink-0">
            <div class="flex-1 min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="veg-dot ${i.is_veg ? 'is-veg' : 'is-nonveg'}"></span>
                <p class="text-sm font-bold truncate">${AM.esc(i.name)}</p>
              </div>
              <p class="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">${AM.formatINR(i.price)} each</p>
              <div class="mt-2 flex items-center justify-between">
                <div class="inline-flex items-center gap-2 rounded-lg border border-stone-200 dark:border-zinc-700 bg-stone-50 dark:bg-zinc-800 px-1.5 py-0.5">
                  <button type="button" data-qty-dec="${i.id}" class="w-6 h-6 font-bold text-orange-600 hover:bg-orange-100 dark:hover:bg-zinc-700 rounded">−</button>
                  <span class="text-xs font-bold w-4 text-center">${i.qty}</span>
                  <button type="button" data-qty-inc="${i.id}" class="w-6 h-6 font-bold text-orange-600 hover:bg-orange-100 dark:hover:bg-zinc-700 rounded">+</button>
                </div>
                <span class="text-sm font-bold">${AM.formatINR(i.price * i.qty)}</span>
              </div>
            </div>
          </div>`
          )
          .join('');
        list.querySelectorAll('[data-qty-dec]').forEach((b) =>
          b.addEventListener('click', () => changeQty(Number(b.dataset.qtyDec), -1))
        );
        list.querySelectorAll('[data-qty-inc]').forEach((b) =>
          b.addEventListener('click', () => changeQty(Number(b.dataset.qtyInc), 1))
        );
      }
    }

    // Bill numbers
    document.getElementById('billSubtotal').textContent = AM.formatINR(bill.subtotal);
    document.getElementById('billDelivery').textContent =
      bill.subtotal === 0 ? '₹0' : bill.deliveryFee === 0 ? 'FREE' : AM.formatINR(bill.deliveryFee);
    document.getElementById('billTax').textContent = AM.formatINR(bill.taxAmount);
    document.getElementById('billTotal').textContent = AM.formatINR(bill.total);

    const discRow = document.getElementById('billDiscountRow');
    const discVal = document.getElementById('billDiscount');
    const couponStatus = document.getElementById('couponStatus');
    const couponInput = document.getElementById('couponInput');

    if (appliedDiscount && bill.discountAmount > 0) {
      discRow.classList.remove('hidden');
      discVal.textContent = `-${AM.formatINR(bill.discountAmount)}`;
      couponStatus.classList.remove('hidden');
      couponStatus.className = 'text-xs font-semibold flex items-center justify-between text-emerald-600 dark:text-emerald-400';
      couponStatus.innerHTML = `<span>Applied: ${AM.esc(appliedDiscount.code)} (-${AM.formatINR(bill.discountAmount)})</span><button type="button" id="removeCouponBtn" class="underline text-red-500">Remove</button>`;
      document.getElementById('removeCouponBtn').addEventListener('click', () => {
        saveCoupon(null);
        couponInput.value = '';
        updateCartUI();
      });
    } else {
      discRow.classList.add('hidden');
      couponStatus.classList.add('hidden');
    }

    const checkoutBtn = document.getElementById('proceedCheckoutBtn');
    if (checkoutBtn) checkoutBtn.disabled = cart.length === 0;
  }

  function openCart() {
    const bd = document.getElementById('cartDrawerBackdrop');
    const panel = document.getElementById('cartDrawerPanel');
    bd.classList.remove('hidden');
    requestAnimationFrame(() => {
      panel.classList.remove('translate-x-full');
    });
  }

  function closeCart() {
    const bd = document.getElementById('cartDrawerBackdrop');
    const panel = document.getElementById('cartDrawerPanel');
    panel.classList.add('translate-x-full');
    setTimeout(() => bd.classList.add('hidden'), 300);
  }

  // Render offers
  async function loadDiscounts() {
    const container = document.getElementById('offersContainer');
    try {
      const data = await AM.api('/api/discounts');
      const discounts = data.discounts || [];
      if (!discounts.length) {
        container.innerHTML = `<div class="col-span-full card-surface p-6 text-sm text-stone-500">Check back soon for fresh seasonal offers!</div>`;
        return;
      }
      container.innerHTML = discounts
        .map(
          (d) => `
        <button type="button" data-copy-code="${AM.esc(d.code)}" class="text-left group card-surface p-5 border-dashed border-2 border-orange-200 dark:border-orange-500/30 hover:border-orange-500 dark:hover:border-orange-400 transition-all hover:-translate-y-0.5 flex items-center justify-between gap-4">
          <div class="min-w-0">
            <span class="inline-block px-2.5 py-0.5 rounded-md bg-orange-100 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 text-xs font-extrabold tracking-wider">${AM.esc(d.code)}</span>
            <h3 class="mt-2 font-display font-bold text-base text-zinc-900 dark:text-white">${AM.esc(d.title)}</h3>
            <p class="mt-0.5 text-xs text-stone-500 dark:text-zinc-400 line-clamp-2">${AM.esc(d.description || `Min order ${AM.formatINR(d.min_order)}`)}</p>
          </div>
          <span class="shrink-0 w-10 h-10 rounded-xl bg-orange-50 dark:bg-zinc-800 text-orange-600 dark:text-orange-400 flex items-center justify-center text-xs font-bold group-hover:bg-orange-600 group-hover:text-white transition-colors">Copy</span>
        </button>`
        )
        .join('');
      bindCopyButtons();
    } catch (e) {
      container.innerHTML = '';
    }
  }

  function bindCopyButtons() {
    document.querySelectorAll('[data-copy-code]').forEach((btn) => {
      if (btn.dataset.copyBound) return;
      btn.dataset.copyBound = '1';
      btn.addEventListener('click', async () => {
        const code = btn.dataset.copyCode;
        try {
          await navigator.clipboard.writeText(code);
        } catch (e) {}
        const couponInput = document.getElementById('couponInput');
        if (couponInput) couponInput.value = code;
        AM.toast(`Coupon ${code} copied! Apply it in your cart.`, 'success');
      });
    });
  }

  // Categories & Menu
  let currentFilteredItems = [];

  function renderCategoryTabs() {
    const el = document.getElementById('categoryTabs');
    const pills = [
      { slug: 'all', name: 'All Dishes', item_count: allItems.length },
      ...categories,
    ];
    el.innerHTML = pills
      .map((c) => {
        const active = activeCategory === c.slug;
        return `
        <button type="button" data-cat="${AM.esc(c.slug)}" class="shrink-0 px-4 py-2.5 rounded-full text-sm font-bold border transition-all ${
          active
            ? 'bg-orange-600 text-white border-orange-600 shadow-md shadow-orange-600/20'
            : 'bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-800 text-stone-700 dark:text-zinc-300 hover:border-orange-400'
        }">
          ${AM.esc(c.name)} <span class="opacity-75 text-xs ml-1">${c.item_count}</span>
        </button>`;
      })
      .join('');
    el.querySelectorAll('[data-cat]').forEach((b) => {
      b.addEventListener('click', () => {
        activeCategory = b.dataset.cat;
        renderCategoryTabs();
        loadItems();
      });
    });
  }

  function renderMenuGrid(items) {
    currentFilteredItems = items;
    const grid = document.getElementById('menuGrid');
    if (!items.length) {
      grid.innerHTML = `
        <div class="col-span-full card-surface p-12 text-center">
          <p class="text-3xl mb-3">🔍</p>
          <h3 class="font-display text-xl font-bold">No dishes matched your search</h3>
          <p class="text-sm text-stone-500 dark:text-zinc-400 mt-1">Try clearing filters or switching categories.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = items
      .map((item, idx) => {
        const inCart = cart.find((c) => c.id === item.id);
        const discountPct =
          item.original_price && item.original_price > item.price
            ? Math.round(((item.original_price - item.price) / item.original_price) * 100)
            : 0;
        return `
        <article class="group card-surface overflow-hidden flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all duration-300 animate-fade-up" style="animation-delay: ${Math.min(idx * 45, 280)}ms;">
          <div class="relative aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-zinc-800">
            <img src="${AM.esc(item.image_url)}" alt="${AM.esc(item.name)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
            <div class="absolute top-3 left-3 flex items-center gap-1.5">
              ${item.is_featured ? `<span class="px-2.5 py-1 rounded-full bg-zinc-900/85 text-white text-[10px] font-bold uppercase tracking-wider backdrop-blur">Bestseller</span>` : ''}
              ${discountPct > 0 ? `<span class="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold">${discountPct}% OFF</span>` : ''}
            </div>
            <span class="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-white/95 dark:bg-zinc-900/95 text-[11px] font-bold shadow flex items-center gap-1">
              <span class="text-amber-500">★</span> ${Number(item.rating || 4.8).toFixed(1)}
            </span>
          </div>

          <div class="p-5 flex-1 flex flex-col">
            <div class="flex items-start justify-between gap-2">
              <div class="flex items-center gap-2 min-w-0">
                <span class="veg-dot ${item.is_veg ? 'is-veg' : 'is-nonveg'}" title="${item.is_veg ? 'Vegetarian' : 'Non-Vegetarian'}"></span>
                <span class="text-[11px] font-semibold text-stone-500 dark:text-zinc-400 uppercase tracking-wider truncate">${AM.esc(item.category_name)}</span>
              </div>
              <span class="text-[11px] font-semibold text-stone-500 dark:text-zinc-400 shrink-0">${item.prep_time} min</span>
            </div>

            <h3 class="mt-2 font-display text-lg font-bold text-zinc-900 dark:text-white leading-snug">${AM.esc(item.name)}</h3>
            <p class="mt-1.5 text-sm text-stone-600 dark:text-zinc-400 line-clamp-2 flex-1">${AM.esc(item.description)}</p>

            <div class="mt-5 pt-4 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div>
                <span class="font-display text-xl font-bold text-zinc-900 dark:text-white">${AM.formatINR(item.price)}</span>
                ${
                  item.original_price && item.original_price > item.price
                    ? `<span class="ml-1.5 text-xs text-stone-400 line-through">${AM.formatINR(item.original_price)}</span>`
                    : ''
                }
              </div>
              ${
                inCart
                  ? `<div class="inline-flex items-center gap-2 rounded-xl bg-orange-600 text-white px-2 py-1.5 shadow-md shadow-orange-600/20">
                      <button type="button" data-card-dec="${item.id}" class="w-6 h-6 font-bold hover:bg-white/20 rounded-lg transition-colors">−</button>
                      <span class="text-sm font-bold min-w-[16px] text-center">${inCart.qty}</span>
                      <button type="button" data-card-inc="${item.id}" class="w-6 h-6 font-bold hover:bg-white/20 rounded-lg transition-colors">+</button>
                    </div>`
                  : `<button type="button" data-add-item="${item.id}" class="btn-primary !py-2 !px-4">+ Add</button>`
              }
            </div>
          </div>
        </article>`;
      })
      .join('');

    grid.querySelectorAll('[data-add-item]').forEach((b) => {
      b.addEventListener('click', () => {
        const found = items.find((x) => x.id === Number(b.dataset.addItem));
        if (found) addToCart(found);
      });
    });
    grid.querySelectorAll('[data-card-dec]').forEach((b) =>
      b.addEventListener('click', () => changeQty(Number(b.dataset.cardDec), -1))
    );
    grid.querySelectorAll('[data-card-inc]').forEach((b) =>
      b.addEventListener('click', () => changeQty(Number(b.dataset.cardInc), 1))
    );
  }

  async function loadItems() {
    const search = document.getElementById('searchInput').value.trim();
    const veg = document.getElementById('vegFilter').value;
    const sort = document.getElementById('sortSelect').value;

    const params = new URLSearchParams();
    if (activeCategory !== 'all') params.set('category', activeCategory);
    if (search) params.set('search', search);
    if (veg !== 'all') params.set('veg', veg);
    if (sort) params.set('sort', sort);

    try {
      const data = await AM.api(`/api/items?${params.toString()}`);
      renderMenuGrid(data.items || []);
    } catch (e) {
      AM.toast('Could not load menu items.', 'error');
    }
  }

  async function loadBlogs() {
    const grid = document.getElementById('blogPreviewGrid');
    try {
      const data = await AM.api('/api/blogs');
      const blogs = (data.blogs || []).slice(0, 3);
      grid.innerHTML = blogs
        .map(
          (b) => `
        <a href="/blogs/${AM.esc(b.slug)}" class="group card-surface overflow-hidden flex flex-col hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
          <div class="aspect-video overflow-hidden bg-stone-100 dark:bg-zinc-800">
            <img src="${AM.esc(b.cover_image)}" alt="${AM.esc(b.title)}" loading="lazy" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500">
          </div>
          <div class="p-5 flex-1 flex flex-col">
            <div class="flex items-center justify-between gap-2 text-xs font-semibold">
              <span class="text-orange-600 dark:text-orange-400 uppercase tracking-wider">${AM.esc(b.category)}</span>
              <span class="text-stone-400 dark:text-zinc-500">${AM.esc(b.read_time)}</span>
            </div>
            <h3 class="mt-2 font-display text-lg font-bold text-zinc-900 dark:text-white group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors leading-snug">${AM.esc(b.title)}</h3>
            <p class="mt-2 text-sm text-stone-600 dark:text-zinc-400 line-clamp-2 flex-1">${AM.esc(b.excerpt)}</p>
            <span class="mt-4 text-xs font-bold text-orange-600 dark:text-orange-400">Read Technical Guide →</span>
          </div>
        </a>`
        )
        .join('');
    } catch (e) {
      grid.innerHTML = '';
    }
  }

  // Coupon Apply
  async function applyCoupon() {
    const input = document.getElementById('couponInput');
    const code = input.value.trim().toUpperCase();
    const statusEl = document.getElementById('couponStatus');
    if (!code) {
      AM.toast('Enter a coupon code first.', 'warning');
      return;
    }
    try {
      const res = await AM.api('/api/discounts/validate', {
        method: 'POST',
        body: { code, subtotal: cartSubtotal() },
      });
      saveCoupon(res.discount);
      updateCartUI();
      AM.toast(`Coupon ${code} applied! Saved ${AM.formatINR(res.discount_amount)}.`, 'success');
    } catch (err) {
      saveCoupon(null);
      updateCartUI();
      statusEl.classList.remove('hidden');
      statusEl.className = 'text-xs font-semibold text-red-600 dark:text-red-400';
      statusEl.textContent = err.message;
    }
  }

  // Checkout
  function openCheckout() {
    if (cart.length === 0) return;
    const user = AMAuth.getUser();
    if (!user) {
      closeCart();
      AM.toast('Please sign in or create an account to place your order.', 'info');
      AMAuth.openModal('login');
      return;
    }
    document.getElementById('coName').value = user.name || '';
    document.getElementById('coContact').value = (user.contact || '').replace(/\D/g, '').slice(0, 10);
    document.getElementById('coAddress').value = user.address || '';
    document.getElementById('coTotal').textContent = AM.formatINR(computeBill().total);
    closeCart();
    const modal = document.getElementById('checkoutModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeCheckout() {
    const modal = document.getElementById('checkoutModal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  async function init() {
    document.getElementById('footerYear').textContent = new Date().getFullYear();
    AM.enforceDigitsMax10(document.getElementById('coContact'));

    // Mobile Nav
    document.getElementById('mobileNavBtn').addEventListener('click', () => {
      document.getElementById('mobileNav').classList.toggle('hidden');
    });

    // Cart Drawer bindings
    document.getElementById('openCartBtn').addEventListener('click', openCart);
    document.getElementById('mobileCartOpenBtn').addEventListener('click', openCart);
    document.getElementById('closeCartBtn').addEventListener('click', closeCart);
    document.getElementById('cartDrawerBackdrop').addEventListener('click', (e) => {
      if (e.target.id === 'cartDrawerBackdrop') closeCart();
    });
    document.getElementById('applyCouponBtn').addEventListener('click', applyCoupon);
    document.getElementById('proceedCheckoutBtn').addEventListener('click', openCheckout);
    document.getElementById('closeCheckoutModal').addEventListener('click', closeCheckout);
    document.getElementById('closeSuccessModal').addEventListener('click', () => {
      document.getElementById('orderSuccessModal').classList.add('hidden');
      document.getElementById('orderSuccessModal').classList.remove('flex');
    });

    // Checkout form submit
    document.getElementById('checkoutForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('placeOrderSubmitBtn');
      btn.disabled = true;
      btn.textContent = 'Placing...';
      try {
        const fd = new FormData(e.target);
        const payload = {
          customer_name: fd.get('customer_name'),
          customer_contact: fd.get('customer_contact'),
          delivery_address: fd.get('delivery_address'),
          payment_method: fd.get('payment_method'),
          notes: fd.get('notes'),
          discount_code: appliedDiscount ? appliedDiscount.code : '',
          items: cart.map((c) => ({ menu_item_id: c.id, quantity: c.qty })),
        };
        const res = await AM.api('/api/orders', { method: 'POST', body: payload });
        cart = [];
        saveCart();
        saveCoupon(null);
        document.getElementById('couponInput').value = '';
        updateCartUI();
        renderMenuGrid(currentFilteredItems);
        closeCheckout();

        document.getElementById('successOrderCode').textContent = res.order.order_code;
        document.getElementById('successOrderTotal').textContent = `Total: ${AM.formatINR(res.order.total_amount)} (${res.order.payment_method})`;
        const successModal = document.getElementById('orderSuccessModal');
        successModal.classList.remove('hidden');
        successModal.classList.add('flex');
      } catch (err) {
        AM.toast(err.message, 'error');
      } finally {
        btn.disabled = false;
        btn.textContent = 'Place Order';
      }
    });

    // Filters
    let searchTimer;
    document.getElementById('searchInput').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadItems, 220);
    });
    document.getElementById('vegFilter').addEventListener('change', loadItems);
    document.getElementById('sortSelect').addEventListener('change', loadItems);

    bindCopyButtons();
    AM.initScrollReveal();
    updateCartUI();

    await AMAuth.refresh();

    // Load initial data in parallel
    try {
      const [catData, itemData] = await Promise.all([
        AM.api('/api/categories'),
        AM.api('/api/items'),
      ]);
      categories = catData.categories || [];
      allItems = itemData.items || [];
      renderCategoryTabs();
      renderMenuGrid(allItems);
    } catch (e) {
      AM.toast('Failed to fetch menu.', 'error');
    }

    loadDiscounts();
    loadBlogs();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
