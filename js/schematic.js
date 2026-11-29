window.schematicZoom = (() => {
  const figure = document.getElementById('campus-schematic');
  const sourceImage = document.getElementById('campus-schematic-img');
  const modal = document.getElementById('schematic-modal');
  const largeImage = document.getElementById('schematic-large');
  const stage = document.getElementById('schematic-stage');
  const zoomOutButton = document.getElementById('schematic-zoom-out');
  const zoomInButton = document.getElementById('schematic-zoom-in');

  const MAX_ZOOM = 3;
  let zoomLevels = [1, 1.25, 1.5, 2, 2.5, 3];
  let minZoom = 1;
  let maxZoom = MAX_ZOOM;
  let zoomScale = 1;
  let lastFocus = null;
  let resizeTimer = null;

  const pointers = new Map();
  let gesture = null;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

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
    minZoom = Number(computeFit().toFixed(3));
    maxZoom = MAX_ZOOM;
    zoomLevels = [...new Set([minZoom, 1, 1.25, 1.5, 2, 2.5, maxZoom])]
      .filter((value) => value >= minZoom - 0.001)
      .sort((a, b) => a - b);
    zoomScale = clamp(zoomScale, minZoom, maxZoom);
  }

  function defaultScale() {
    return window.innerWidth < 700 ? 1.25 : minZoom;
  }

  function updateZoomButtons() {
    if (zoomOutButton) {
      zoomOutButton.disabled = zoomScale <= minZoom + 0.001;
    }
    if (zoomInButton) {
      zoomInButton.disabled = zoomScale >= maxZoom - 0.001;
    }
  }

  function applyZoom() {
    if (!largeImage) {
      return;
    }

    largeImage.style.setProperty('--zoom', String(zoomScale));
    updateZoomButtons();
  }

  function setScale(nextScale, preserveCenter = true) {
    const next = clamp(nextScale, minZoom, maxZoom);
    if (Math.abs(next - zoomScale) < 0.001) {
      return;
    }

    let centerX = 0.5;
    let centerY = 0.5;

    if (preserveCenter && stage) {
      centerX = (stage.scrollLeft + stage.clientWidth / 2) / Math.max(1, stage.scrollWidth);
      centerY = (stage.scrollTop + stage.clientHeight / 2) / Math.max(1, stage.scrollHeight);
    }

    zoomScale = next;
    applyZoom();

    if (preserveCenter) {
      requestAnimationFrame(() => {
        if (!stage) {
          return;
        }
        stage.scrollLeft = centerX * stage.scrollWidth - stage.clientWidth / 2;
        stage.scrollTop = centerY * stage.scrollHeight - stage.clientHeight / 2;
      });
    }
  }

  function stepZoom(direction) {
    let next = null;

    if (direction > 0) {
      next = zoomLevels.find((value) => value > zoomScale + 0.01);
    } else {
      next = [...zoomLevels].reverse().find((value) => value < zoomScale - 0.01);
    }

    if (next != null) {
      setScale(next, true);
    }
  }

  function centerStage() {
    if (!stage) {
      return;
    }

    stage.scrollLeft = Math.max(0, (stage.scrollWidth - stage.clientWidth) / 2);
    stage.scrollTop = Math.max(0, (stage.scrollHeight - stage.clientHeight) / 2);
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
    zoomScale = clamp(defaultScale(), minZoom, maxZoom);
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
    pointers.clear();
    gesture = null;
    if (stage) {
      stage.classList.remove('is-grabbing');
    }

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

  function pointerDistance(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function startGesture() {
    if (!stage || !largeImage) {
      return;
    }

    const points = [...pointers.values()];

    if (points.length === 1) {
      gesture = {
        mode: 'pan',
        startX: points[0].x,
        startY: points[0].y,
        scrollLeft: stage.scrollLeft,
        scrollTop: stage.scrollTop
      };
      return;
    }

    if (points.length >= 2) {
      const [a, b] = points;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const rect = largeImage.getBoundingClientRect();

      gesture = {
        mode: 'pinch',
        startDistance: Math.max(1, pointerDistance(a, b)),
        startScale: zoomScale,
        anchorX: (midX - rect.left) / Math.max(1, rect.width),
        anchorY: (midY - rect.top) / Math.max(1, rect.height)
      };
    }
  }

  function onPointerDown(event) {
    if (!stage) {
      return;
    }

    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }

    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (stage.setPointerCapture) {
      correctPointerCapture(event.pointerId);
    }
    stage.classList.add('is-grabbing');
    event.preventDefault();
    startGesture();
  }

  function correctPointerCapture(pointerId) {
    try {
      stage.setPointerCapture(pointerId);
    } catch (error) {
      /* ignore */
    }
  }

  function onPointerMove(event) {
    if (!pointers.has(event.pointerId)) {
      return;
    }

    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.preventDefault();

    if (!gesture) {
      startGesture();
      return;
    }

    const points = [...pointers.values()];

    if (gesture.mode === 'pan' && points.length === 1) {
      stage.scrollLeft = gesture.scrollLeft - (points[0].x - gesture.startX);
      stage.scrollTop = gesture.scrollTop - (points[0].y - gesture.startY);
      return;
    }

    if (gesture.mode === 'pinch' && points.length >= 2) {
      const [a, b] = points;
      const distance = Math.max(1, pointerDistance(a, b));
      const nextScale = clamp(gesture.startScale * (distance / gesture.startDistance), minZoom, maxZoom);

      if (Math.abs(nextScale - zoomScale) < 0.001) {
        return;
      }

      zoomScale = nextScale;
      applyZoom();

      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const rect = largeImage.getBoundingClientRect();
      const targetX = rect.left + gesture.anchorX * rect.width;
      const targetY = rect.top + gesture.anchorY * rect.height;

      stage.scrollLeft += targetX - midX;
      stage.scrollTop += targetY - midY;
    }
  }

  function onPointerUp(event) {
    if (!pointers.has(event.pointerId)) {
      return;
    }

    pointers.delete(event.pointerId);
    if (stage && stage.hasPointerCapture && stage.hasPointerCapture(event.pointerId)) {
      stage.releasePointerCapture(event.pointerId);
    }

    if (!pointers.size) {
      gesture = null;
      if (stage) {
        stage.classList.remove('is-grabbing');
      }
      return;
    }

    startGesture();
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
      zoomOutButton.addEventListener('click', () => stepZoom(-1));
    }

    if (zoomInButton) {
      zoomInButton.addEventListener('click', () => stepZoom(1));
    }

    if (largeImage) {
      largeImage.addEventListener('dblclick', () => {
        setScale(zoomScale >= maxZoom - 0.01 ? defaultScale() : maxZoom, true);
      });
    }

    if (stage) {
      stage.addEventListener('pointerdown', onPointerDown, { passive: false });
      stage.addEventListener('pointermove', onPointerMove, { passive: false });
      stage.addEventListener('pointerup', onPointerUp);
      stage.addEventListener('pointercancel', onPointerUp);
      stage.addEventListener('lostpointercapture', onPointerUp);
      stage.addEventListener('gesturestart', (event) => event.preventDefault(), { passive: false });
      stage.addEventListener('gesturechange', (event) => event.preventDefault(), { passive: false });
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
