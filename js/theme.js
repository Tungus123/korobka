window.theme = (() => {
  const STORAGE_KEY = 'smolgu-theme';
  const root = document.documentElement;

  function current() {
    return root.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function syncControls() {
    const isDark = current() === 'dark';

    document.querySelectorAll('.theme-toggle').forEach((button) => {
      button.setAttribute('aria-checked', String(isDark));
    });
  }

  function apply(theme) {
    const next = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = next;
    root.style.colorScheme = next;
    syncControls();
    window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: next } }));
  }

  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';

    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch (error) {
      /* storage may be unavailable */
    }

    apply(next);
  }

  function init() {
    if (!root.dataset.theme) {
      let saved = null;

      try {
        saved = localStorage.getItem(STORAGE_KEY);
      } catch (error) {
        /* ignore */
      }

      const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      const initial = saved === 'light' || saved === 'dark' ? saved : (prefersDark ? 'dark' : 'light');
      root.dataset.theme = initial;
      root.style.colorScheme = initial;
    }

    document.querySelectorAll('.theme-toggle').forEach((button) => {
      if (!button.dataset.bound) {
        button.addEventListener('click', toggle);
        button.dataset.bound = 'true';
      }
    });

    syncControls();
  }

  return {
    init,
    toggle,
    apply,
    get current() {
      return current();
    }
  };
})();
