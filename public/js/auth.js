window.AMAuth = (function () {
  let currentUser = null;
  let onAuthChangeCallbacks = [];

  function notify() {
    onAuthChangeCallbacks.forEach((cb) => cb(currentUser));
    renderHeaderAuth();
  }

  function onChange(cb) {
    onAuthChangeCallbacks.push(cb);
  }

  function getUser() {
    return currentUser;
  }

  async function refresh() {
    try {
      const data = await AM.api('/api/auth/me');
      currentUser = data.user || null;
    } catch (e) {
      currentUser = null;
    }
    notify();
    return currentUser;
  }

  async function logout() {
    try {
      await AM.api('/api/auth/logout', { method: 'POST' });
      currentUser = null;
      AM.toast('Signed out successfully.', 'info');
      notify();
      if (location.pathname.startsWith('/admin')) {
        location.reload();
      }
    } catch (err) {
      AM.toast(err.message, 'error');
    }
  }

  function renderHeaderAuth() {
    const slot = document.getElementById('authHeaderSlot');
    if (!slot) return;
    if (currentUser) {
      const initials = currentUser.name
        .split(' ')
        .map((p) => p[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();
      slot.innerHTML = `
        <div class="relative group">
          <button type="button" id="userMenuBtn" class="flex items-center gap-2 rounded-xl border border-stone-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 pl-1.5 pr-3 py-1.5 text-sm font-semibold hover:border-orange-400 transition-colors">
            <span class="w-7 h-7 rounded-lg bg-orange-600 text-white text-xs font-bold flex items-center justify-center">${AM.esc(initials)}</span>
            <span class="hidden sm:inline max-w-[100px] truncate">${AM.esc(currentUser.name.split(' ')[0])}</span>
          </button>
          <div id="userDropdown" class="hidden absolute right-0 mt-2 w-56 rounded-2xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-xl p-2 z-50 animate-pop-in">
            <div class="px-3 py-2 border-b border-stone-100 dark:border-zinc-800">
              <p class="text-sm font-bold truncate">${AM.esc(currentUser.name)}</p>
              <p class="text-xs text-stone-500 dark:text-zinc-400 truncate">${AM.esc(currentUser.email)}</p>
            </div>
            <a href="/orders" class="flex items-center gap-2 px-3 py-2 mt-1 rounded-xl text-sm font-medium hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors">My Orders</a>
            ${
              currentUser.role === 'admin'
                ? `<a href="/admin" class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-semibold text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-500/10 transition-colors">Admin Dashboard</a>`
                : ''
            }
            <button type="button" id="headerLogoutBtn" class="w-full text-left px-3 py-2 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors">Sign Out</button>
          </div>
        </div>
      `;
      const btn = document.getElementById('userMenuBtn');
      const dd = document.getElementById('userDropdown');
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        dd.classList.toggle('hidden');
      });
      document.addEventListener(
        'click',
        () => {
          dd && dd.classList.add('hidden');
        },
        { once: false }
      );
      document.getElementById('headerLogoutBtn').addEventListener('click', logout);
    } else {
      slot.innerHTML = `
        <button type="button" id="openAuthBtn" class="btn-secondary !py-2 !px-3.5 !text-xs sm:!text-sm">
          Sign In
        </button>
      `;
      document.getElementById('openAuthBtn').addEventListener('click', () => openModal('login'));
    }
  }

  function ensureModal() {
    if (document.getElementById('amAuthModal')) return;
    const modal = document.createElement('div');
    modal.id = 'amAuthModal';
    modal.className = 'fixed inset-0 z-[80] hidden items-center justify-center p-4 bg-zinc-950/60 backdrop-blur-sm';
    modal.innerHTML = `
      <div class="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xl p-6 sm:p-7 animate-pop-in relative">
        <button type="button" id="closeAuthModal" aria-label="Close sign in dialog" class="absolute top-4 right-4 p-2 rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors">
          <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M6 18L18 6M6 6l12 12"/></svg>
        </button>

        <div class="flex items-center gap-2.5 mb-5">
          <span class="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-red-600 flex items-center justify-center shadow">
            <svg class="w-5 h-5" viewBox="0 0 48 48" fill="none"><path d="M11 33.5L17.8 14.5H21L24 24.3L27 14.5H30.2L37 33.5H32.8L28.6 20.8L25.5 30.6H22.5L19.4 20.8L15.2 33.5H11Z" fill="#FFF"/><circle cx="24" cy="10.2" r="2.4" fill="#FEF3C7"/></svg>
          </span>
          <div>
            <h2 class="font-display text-xl font-bold leading-tight">Welcome to AM</h2>
            <p class="text-xs text-stone-500 dark:text-zinc-400">SHA-256 secured accounts</p>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-1 p-1 rounded-xl bg-stone-100 dark:bg-zinc-800 mb-5 text-sm font-semibold">
          <button type="button" data-auth-tab="login" class="py-2 rounded-lg transition-all">Sign In</button>
          <button type="button" data-auth-tab="register" class="py-2 rounded-lg transition-all">Create Account</button>
        </div>

        <form id="loginForm" class="space-y-3.5">
          <div>
            <label class="block text-xs font-semibold mb-1.5 text-stone-600 dark:text-zinc-300">Email Address</label>
            <input type="email" name="email" required placeholder="you@example.com" class="input-field">
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1.5 text-stone-600 dark:text-zinc-300">Password</label>
            <input type="password" name="password" required placeholder="Enter your password" class="input-field">
          </div>
          <p id="loginError" class="hidden text-xs font-semibold text-red-600 dark:text-red-400"></p>
          <button type="submit" class="btn-primary w-full !py-3 mt-1">Sign In</button>
        </form>

        <form id="registerForm" class="hidden space-y-3">
          <div>
            <label class="block text-xs font-semibold mb-1 text-stone-600 dark:text-zinc-300">Full Name</label>
            <input type="text" name="name" required minlength="2" placeholder="Priya Sharma" class="input-field">
          </div>
          <div class="grid sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold mb-1 text-stone-600 dark:text-zinc-300">Email</label>
              <input type="email" name="email" required placeholder="priya@example.com" class="input-field">
            </div>
            <div>
              <label class="block text-xs font-semibold mb-1 text-stone-600 dark:text-zinc-300">Contact (max 10 digits)</label>
              <input type="tel" name="contact" id="regContact" required maxlength="10" inputmode="numeric" pattern="[0-9]{1,10}" placeholder="9876543210" class="input-field">
            </div>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-stone-600 dark:text-zinc-300">Delivery Address</label>
            <textarea name="address" required rows="2" placeholder="Flat, street, landmark, city" class="input-field resize-none"></textarea>
          </div>
          <div>
            <label class="block text-xs font-semibold mb-1 text-stone-600 dark:text-zinc-300">Password (min 6 chars)</label>
            <input type="password" name="password" required minlength="6" placeholder="Create a strong password" class="input-field">
          </div>
          <p id="registerError" class="hidden text-xs font-semibold text-red-600 dark:text-red-400"></p>
          <button type="submit" class="btn-primary w-full !py-3 mt-1">Create Account &amp; Order</button>
        </form>
      </div>
    `;
    document.body.appendChild(modal);

    AM.enforceDigitsMax10(document.getElementById('regContact'));

    document.getElementById('closeAuthModal').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    modal.querySelectorAll('[data-auth-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setTab(btn.dataset.authTab));
    });

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('loginError');
      errEl.classList.add('hidden');
      const fd = new FormData(e.target);
      try {
        const res = await AM.api('/api/auth/login', {
          method: 'POST',
          body: { email: fd.get('email'), password: fd.get('password') },
        });
        currentUser = res.user;
        AM.toast(res.message, 'success');
        closeModal();
        notify();
        if (currentUser.role === 'admin' && location.pathname === '/admin') {
          location.reload();
        }
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });

    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('registerError');
      errEl.classList.add('hidden');
      const fd = new FormData(e.target);
      try {
        const res = await AM.api('/api/auth/register', {
          method: 'POST',
          body: {
            name: fd.get('name'),
            email: fd.get('email'),
            contact: fd.get('contact'),
            address: fd.get('address'),
            password: fd.get('password'),
          },
        });
        currentUser = res.user;
        AM.toast(res.message, 'success');
        closeModal();
        notify();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });
  }

  function setTab(tab) {
    ensureModal();
    const loginForm = document.getElementById('loginForm');
    const regForm = document.getElementById('registerForm');
    const buttons = document.querySelectorAll('[data-auth-tab]');
    buttons.forEach((b) => {
      const active = b.dataset.authTab === tab;
      b.className = active
        ? 'py-2 rounded-lg bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white shadow-sm transition-all'
        : 'py-2 rounded-lg text-stone-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-all';
    });
    if (tab === 'register') {
      loginForm.classList.add('hidden');
      regForm.classList.remove('hidden');
    } else {
      regForm.classList.add('hidden');
      loginForm.classList.remove('hidden');
    }
  }

  function openModal(tab = 'login') {
    ensureModal();
    setTab(tab);
    const modal = document.getElementById('amAuthModal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }

  function closeModal() {
    const modal = document.getElementById('amAuthModal');
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }

  return { refresh, getUser, onChange, openModal, closeModal, logout };
})();
