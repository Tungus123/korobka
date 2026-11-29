window.schematicZoom = (() => {
  const figure = document.getElementById('campus-schematic');
  const sourceImage = document.getElementById('campus-schematic-img');
  const modal = document.getElementById('schematic-modal');
  const largeImage = document.getElementById('schematic-large');
  const stage = document.getElementById('schematic-stage');
  const zoomOutButton = document.getElementById('schematic-zoom-out');
  const zoomInButton = document.getElementById('schematic-zoom-in');

  let zoomLevels = [1, 1.25, 1.5, 2, 2.5, 3];
  let levelIndex = 0;
  let lastFocus = null;
  let resizeTimer = null;

  function computeFit() {
    if (!stage || !largeImage) {
      return 1;
    }

    const style = getComputedStyle(stage);
    const width = Math.max(1, stage.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight));
    const height = Math.max(1, stage.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom));
    const naturalWidth = largeImage.naturalWidth || 900;
    const naturalHeight = largeImage.naturalHeight || 620;
    const ratio = naturalWidth / naturalHeight;

    return Math.min(1, Math.max(0.55, (height * ratio) / width));
  }

  function buildLevels() {
    const fit = Number(computeFit().toFixed(3));
    zoomLevels = [...new Set([fit, 1, 1.25, 1.5, 2, 2.5, 3])].sort((a, b) => a - b);
    levelIndex = Math.min(levelIndex, zoomLevels.length - 1);
  }

  function defaultLevel() {
    const target = window.innerWidth < 700 ? 1.25 : computeFit();
    const index = zoomLevels.findIndex((value) => Math.abs(value - target) < 0.01);
    return index >= 0 ? index : 0;
  }

  function updateZoomButtons() {
    if (zoomOutButton) {
      zoomOutButton.disabled = levelIndex === 0;
    }
    if (zoomInButton) {
      zoomInButton.disabled = levelIndex === zoomLevels.length - 1;
    }
  }

  function centerStage() {
    if (!stage) {
      return;
    }

    stage.scrollLeft = Math.max(0, (stage.scrollWidth - stage.clientWidth) / 2);
    stage.scrollTop = Math.max(0, (stage.scrollHeight - stage.clientHeight) / 2);
  }

  function applyZoom() {
    if (!largeImage) {
      return;
    }

    largeImage.style.setProperty('--zoom', String(zoomLevels[levelIndex]));
    updateZoomButtons();
  }

  function changeZoom(nextIndex) {
    const next = Math.min(zoomLevels.length - 1, Math.max(0, nextIndex));
    if (next === levelIndex) {
      return;
    }

    const centerX = stage ? (stage.scrollLeft + stage.clientWidth / 2) / Math.max(1, stage.scrollWidth) : 0.5;
    const centerY = stage ? (stage.scrollTop + stage.clientHeight / 2) / Math.max(1, stage.scrollHeight) : 0.5;

    levelIndex = next;
    applyZoom();

    requestAnimationFrame(() => {
      if (!stage) {
        return;
      }
      stage.scrollLeft = centerX * stage.scrollWidth - stage.clientWidth / 2;
      stage.scrollTop = centerY * stage.scrollHeight - stage.clientHeight / 2;
    });
  }

  function syncLargeImage() {
    if (!sourceImage || !largeImage) {
      return;
    }

    const src = sourceImage.getAttribute('src') || sourceImage.currentSrc || '';
    if (src && largeImage.getAttribute('src') !== src) {
      largeImage.setAttribute('src', src);
    }

    const alt = sourceImage.getAttribute('alt');
    if (alt) {
      largeImage.setAttribute('alt', alt);
    }
  }

  function centerWhenReady() {
    if (!largeImage) {
      return;
    }

    if (largeImage.complete && largeImage.naturalWidth) {
      requestAnimationFrame(centerStage);
      return;
    }

    largeImage.addEventListener('load', () => requestAnimationFrame(centerStage), { once: true });
  }

  function open() {
    if (!modal || !sourceImage || !largeImage) {
      return;
    }

    lastFocus = document.activeElement;
    syncLargeImage();
    modal.hidden = false;
    document.body.classList.add('zoom-open');
    buildLevels();
    levelIndex = defaultLevel();
    applyZoom();
    centerWhenReady();

    const closeButton = modal.querySelector('.zoom-close');
    if (closeButton) {
      closeButton.focus();
    }
  }

  function close() {
    if (!modal || modal.hidden) {
      return;
    }

    modal.hidden = true;
    document.body.classList.remove('zoom-open');

    if (lastFocus && typeof lastFocus.focus === 'function') {
      lastFocus.focus();
    }
  }

  function trapFocus(event) {
    if (event.key !== 'Tab' || !modal || modal.hidden) {
      return;
    }

    const focusable = [...modal.querySelectorAll('button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')]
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
    if (!figure || !modal || figure.dataset.zoomBound === 'true') {
      return;
    }

    figure.dataset.zoomBound = 'true';

    figure.addEventListener('click', open);
    figure.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        open();
      }
    });

    modal.querySelectorAll('[data-zoom-close]').forEach((element) => element.addEventListener('click', close));

    if (zoomOutButton) {
      zoomOutButton.addEventListener('click', () => changeZoom(levelIndex - 1));
    }

    if (zoomInButton) {
      zoomInButton.addEventListener('click', () => changeZoom(levelIndex + 1));
    }

    if (largeImage) {
      largeImage.addEventListener('dblclick', () => {
        changeZoom(levelIndex === zoomLevels.length - 1 ? defaultLevel() : zoomLevels.length - 1);
      });
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && !modal.hidden) {
        close();
      }
      trapFocus(event);
    });

    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!modal.hidden) {
          buildLevels();
          applyZoom();
          centerWhenReady();
        }
      }, 140);
    });

    if (sourceImage) {
      const observer = new MutationObserver(() => {
        if (!modal.hidden) {
          syncLargeImage();
          centerWhenReady();
        }
      });
      observer.observe(sourceImage, { attributes: true, attributeFilter: ['src', 'alt'] });
    }
  }

  return {
    init,
    open,
    close
  };
})();
