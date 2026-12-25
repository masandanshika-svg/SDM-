window.AM = (function () {
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatINR(value) {
    const num = Number(value || 0);
    return `₹${num.toLocaleString('en-IN', { minimumFractionDigits: num % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const normalized = iso.includes('T') ? iso : iso.replace(' ', 'T') + 'Z';
    const d = new Date(normalized);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  async function api(url, options = {}) {
    const config = {
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    };
    if (config.body && typeof config.body !== 'string') {
      config.body = JSON.stringify(config.body);
    }
    const res = await fetch(url, config);
    let data = {};
    try {
      data = await res.json();
    } catch (e) {}
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  function ensureToastContainer() {
    let el = document.getElementById('am-toasts');
    if (!el) {
      el = document.createElement('div');
      el.id = 'am-toasts';
      el.className = 'fixed top-20 right-4 z-[90] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2rem)] pointer-events-none';
      document.body.appendChild(el);
    }
    return el;
  }

  function toast(message, type = 'info') {
    const container = ensureToastContainer();
    const styles = {
      success: 'bg-emerald-600 text-white border-emerald-500',
      error: 'bg-red-600 text-white border-red-500',
      info: 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 border-zinc-800 dark:border-zinc-200',
      warning: 'bg-amber-500 text-white border-amber-400',
    };
    const icons = {
      success: '✓',
      error: '!',
      info: '•',
      warning: '⚠',
    };
    const node = document.createElement('div');
    node.className = `pointer-events-auto flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-xl animate-pop-in ${styles[type] || styles.info}`;
    node.innerHTML = `<span class="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-xs shrink-0">${icons[type] || '•'}</span><span class="flex-1">${esc(message)}</span>`;
    container.appendChild(node);

    setTimeout(() => {
      node.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
      node.style.opacity = '0';
      node.style.transform = 'translateX(16px)';
      setTimeout(() => node.remove(), 260);
    }, 3400);
  }

  function statusBadgeClass(status) {
    switch (status) {
      case 'Pending':
        return 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300';
      case 'Preparing':
        return 'bg-sky-100 text-sky-800 dark:bg-sky-500/15 dark:text-sky-300';
      case 'Out for Delivery':
        return 'bg-violet-100 text-violet-800 dark:bg-violet-500/15 dark:text-violet-300';
      case 'Delivered':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300';
      case 'Cancelled':
        return 'bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300';
      default:
        return 'bg-stone-100 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300';
    }
  }

  function initScrollReveal() {
    const els = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      els.forEach((e) => e.classList.add('is-visible'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    els.forEach((el) => io.observe(el));
  }

  function enforceDigitsMax10(input) {
    if (!input) return;
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(0, 10);
    });
  }

  return {
    esc,
    formatINR,
    formatDate,
    api,
    toast,
    statusBadgeClass,
    initScrollReveal,
    enforceDigitsMax10,
  };
})();
