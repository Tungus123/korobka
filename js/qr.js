window.qrApp = (() => {
  const modal = document.getElementById('qr-modal');
  const codeEl = document.getElementById('qr-code');
  const urlEl = document.getElementById('qr-url');
  const copyBtn = document.getElementById('qr-copy');
  const statusEl = document.getElementById('qr-status');
  const localNote = document.getElementById('qr-local-note');

  let lastFocus = null;
  let statusTimer = null;

  function getShareUrl() {
    const url = new URL(window.location.href);
    url.hash = '';
    url.pathname = url.pathname.replace(/index\.html$/, '');
    return url.toString();
  }

  function isLocalUrl() {
    return window.location.protocol === 'file:'
      || ['localhost', '127.0.0.1', '::1', '[::1]'].includes(window.location.hostname);
  }

  function renderQr() {
    if (!codeEl || typeof window.qrcode !== 'function') {
      return;
    }

    const url = getShareUrl();
    const qr = window.qrcode(0, 'M');
    qr.addData(url);
    qr.make();
    codeEl.innerHTML = qr.createSvgTag({ cellSize: 8, margin: 4, scalable: true });

    if (urlEl) {
      urlEl.textContent = url;
    }

    if (localNote) {
      localNote.hidden = !isLocalUrl();
    }
  }

  function open() {
    if (!modal) {
      return;
    }

    lastFocus = document.activeElement;
    renderQr();
    modal.hidden = false;
    document.body.classList.add('qr-open');

    const closeBtn = modal.querySelector('.qr-close');
    if (closeBtn) {
      closeBtn.focus();
    }
  }

  function close() {
    if (!modal || modal.hidden) {
      return;
    }

    modal.hidden = true;
    document.body.classList.remove('qr-open');

    if (statusEl) {
      statusEl.textContent = '';
    }

    if (lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    }
  }

  function showStatus(message) {
    if (!statusEl) {
      return;
    }

    statusEl.textContent = message;
    clearTimeout(statusTimer);
    statusTimer = setTimeout(() => {
      statusEl.textContent = '';
    }, 2200);
  }

  function fallbackCopy(text) {
    const input = document.createElement('textarea');
    input.value = text;
    input.setAttribute('readonly', '');
    input.style.position = 'fixed';
    input.style.top = '-1000px';
    input.style.opacity = '0';
    document.body.appendChild(input);
    input.select();

    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (error) {
      ok = false;
    }

    input.remove();
    return ok;
  }

  function copyLink() {
    const url = getShareUrl();
    const message = window.i18n && window.i18n.getUiText
      ? window.i18n.getUiText('qr.copied')
      : 'Скопировано';

    const done = () => showStatus(message || 'Скопировано');

    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(url).then(done).catch(() => {
        if (fallbackCopy(url)) {
          done();
        }
      });
    } else if (fallbackCopy(url)) {
      done();
    }
  }

  function trapFocus(event) {
    if (event.key !== 'Tab' || !modal || modal.hidden) {
      return;
    }

    const focusable = [...modal.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')]
      .filter((element) => !element.disabled && element.offsetParent !== null);

    if (!focusable.length) {
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function init() {
    const toggle = document.getElementById('qr-toggle');
    if (!modal || !toggle || toggle.dataset.qrBound === 'true') {
      return;
    }

    toggle.dataset.qrBound = 'true';
    toggle.addEventListener('click', open);
    modal.querySelectorAll('[data-qr-close]').forEach((element) => element.addEventListener('click', close));

    if (copyBtn) {
      copyBtn.addEventListener('click', copyLink);
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !modal.hidden) {
        close();
      }
      trapFocus(event);
    });

    window.addEventListener('popstate', () => {
      if (!modal.hidden) {
        renderQr();
      }
    });

    window.addEventListener('hashchange', () => {
      if (!modal.hidden) {
        renderQr();
      }
    });
  }

  return {
    init,
    open,
    close,
    getShareUrl
  };
})();
