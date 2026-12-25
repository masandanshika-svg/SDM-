(function () {
  const STORAGE_KEY = 'am_theme';

  function applyTheme(theme) {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch (e) {}
    document.dispatchEvent(new CustomEvent('am:themechange', { detail: { theme } }));
  }

  function currentTheme() {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
  }

  // Ensure default is always light unless explicitly saved as dark
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    applyTheme(saved === 'dark' ? 'dark' : 'light');
  } catch (e) {
    applyTheme('light');
  }

  function bindToggle() {
    document.querySelectorAll('#themeToggle, [data-theme-toggle]').forEach((btn) => {
      if (btn.dataset.themeBound) return;
      btn.dataset.themeBound = '1';
      btn.addEventListener('click', () => {
        const next = currentTheme() === 'dark' ? 'light' : 'dark';
        applyTheme(next);
        btn.classList.remove('animate-pop-in');
        void btn.offsetWidth;
        btn.classList.add('animate-pop-in');
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindToggle);
  } else {
    bindToggle();
  }

  window.AMTheme = { applyTheme, currentTheme, bindToggle };
})();
