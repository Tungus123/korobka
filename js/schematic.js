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
  let baseWidth = 0;
  let baseHeight = 0;
  let contentWidth = 0;
  let contentHeight = 0;
  let offsetX = 0;
  let offsetY = 0;
  let padLeft = 0;
  let padTop = 0;
  let lastFocus = null;
  let resizeTimer = null;

  const pointers = new Map();
  let gesture = null;
  let gestureFrame = null;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function readStageMetrics() {
    if (!stage) {
      return;
    }

    const style = getComputedStyle(stage);
    padLeft = parseFloat(style.paddingLeft) || 0;
    padTop = parseFloat(style.paddingTop) || 0;
    contentWidth = Math.max(1, stage.clientWidth - padLeft - (parseFloat(style.paddingRight) || 0));
    contentHeight = Math.max(1, stage.clientHeight - padTop - (parseFloat(style.paddingBottom) || 0));
  }

  function measureImage() {
    if (!largeImage) {
      return;
    }

    const naturalWidth = largeImage.naturalWidth || 900;
    const naturalHeight = largeImage.naturalHeight || 620;
    const renderedWidth = largeImage.clientWidth;
    const renderedHeight = largeImage.clientHeight;

    baseWidth = renderedWidth || contentWidth;
    baseHeight = renderedHeight || baseWidth / (naturalWidth / naturalHeight);
  }

  function computeFit() {
    if (!baseWidth || !baseHeight) {
      return 1;
    }

    return Math.min(1, Math.max(0.55, Math.min(contentWidth / baseWidth, contentHeight / baseHeight)));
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

  function clampTranslation(x, y) {
    const width = baseWidth * zoomScale;
    const height = baseHeight * zoomScale;

    if (width <= contentWidth) {
      x = (contentWidth - width) / 2;
    } else {
      x = clamp(x, contentWidth - width, 0);
    }

    if (height <= contentHeight) {
      y = (contentHeight - height) / 2;
    } else {
      y = clamp(y, contentHeight - height, 0);
    }

    return { x, y };
  }

  function applyTransform() {
    if (!largeImage) {
      return;
    }

    const next = clampTranslation(offsetX, offsetY);
    offsetX = next.x;
    offsetY = next.y;

    largeImage.style.transform = `translate3d(${offsetX.toFixed(2)}px, ${offsetY.toFixed(2)}px, 0) scale(${zoomScale})`;
    updateZoomButtons();
  }

  function centerImage() {
    offsetX = (contentWidth - baseWidth * zoomScale) / 2;
    offsetY = (contentHeight - baseHeight * zoomScale) / 2;
    applyTransform();
  }

  function setScale(nextScale, preserveCenter = true) {
    const next = clamp(nextScale, minZoom, maxZoom);
    if (Math.abs(next - zoomScale) < 0.001) {
      return;
    }

    if (preserveCenter) {
      const anchorX = (contentWidth / 2 - offsetX) / zoomScale;
      const anchorY = (contentHeight / 2 - offsetY) / zoomScale;
      zoomScale = next;
      offsetX = contentWidth / 2 - anchorX * zoomScale;
      offsetY = contentHeight / 2 - anchorY * zoomScale;
    } else {
      zoomScale = next;
    }

    applyTransform();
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

  function layoutWhenReady() {
    if (!largeImage) {
      return;
    }

    const apply = () => {
      requestAnimationFrame(() => {
        readStageMetrics();
        measureImage();
        buildLevels();
        applyTransform();
      });
    };

    if (largeImage.complete && largeImage.naturalWidth) {
      apply();
    } else {
      largeImage.addEventListener('load', apply, { once: true });
    }
  }

  function open() {
    if (!modal || !sourceImage || !largeImage) {
      return;
    }

    lastFocus = document.activeElement;
    syncLargeImage();
    modal.hidden = false;
    document.body.classList.add('zoom-open');

    readStageMetrics();
    measureImage();
    buildLevels();
    zoomScale = clamp(defaultScale(), minZoom, maxZoom);
    centerImage();
    layoutWhenReady();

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
    if (gestureFrame != null) {
      cancelAnimationFrame(gestureFrame);
      gestureFrame = null;
    }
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

    if (gestureFrame != null) {
      cancelAnimationFrame(gestureFrame);
      gestureFrame = null;
    }

    readStageMetrics();
    measureImage();

    const points = [...pointers.values()];

    if (points.length === 1) {
      gesture = {
        mode: 'pan',
        startX: points[0].x,
        startY: points[0].y,
        startOffsetX: offsetX,
        startOffsetY: offsetY
      };
      return;
    }

    if (points.length >= 2) {
      const [a, b] = points;
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;
      const rect = stage.getBoundingClientRect();

      gesture = {
        mode: 'pinch',
        startDistance: Math.max(1, pointerDistance(a, b)),
        startScale: zoomScale,
        rect,
        anchorX: (midX - rect.left - padLeft - offsetX) / zoomScale,
        anchorY: (midY - rect.top - padTop - offsetY) / zoomScale
      };
    }
  }

  function processGesture() {
    gestureFrame = null;

    if (!stage || !gesture) {
      return;
    }

    const points = [...pointers.values()];

    if (gesture.mode === 'pan' && points.length === 1) {
      offsetX = gesture.startOffsetX + (points[0].x - gesture.startX);
      offsetY = gesture.startOffsetY + (points[0].y - gesture.startY);
      applyTransform();
      return;
    }

    if (gesture.mode === 'pinch' && points.length >= 2) {
      const [a, b] = points;
      const distance = Math.max(1, pointerDistance(a, b));
      const nextScale = clamp(gesture.startScale * (distance / gesture.startDistance), minZoom, maxZoom);
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2;

      zoomScale = nextScale;
      offsetX = midX - gesture.rect.left - padLeft - gesture.anchorX * zoomScale;
      offsetY = midY - gesture.rect.top - padTop - gesture.anchorY * zoomScale;
      applyTransform();
    }
  }

  function scheduleGesture() {
    if (gestureFrame == null) {
      gestureFrame = requestAnimationFrame(processGesture);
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
      try {
        stage.setPointerCapture(event.pointerId);
      } catch (error) {
        /* ignore */
      }
    }
    stage.classList.add('is-grabbing');
    event.preventDefault();
    startGesture();
  }

  function onPointerMove(event) {
    if (!pointers.has(event.pointerId)) {
      return;
    }

    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    event.preventDefault();

    if (!gesture) {
      startGesture();
      if (!gesture) {
        return;
      }
    }

    scheduleGesture();
  }

  function onPointerUp(event) {
    if (!pointers.has(event.pointerId)) {
      return;
    }

    pointers.delete(event.pointerId);
    if (stage && stage.hasPointerCapture && stage.hasPointerCapture(event.pointerId)) {
      stage.releasePointerCapture(event.pointerId);
    }

    if (gestureFrame != null) {
      cancelAnimationFrame(gestureFrame);
      gestureFrame = null;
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
          readStageMetrics();
          measureImage();
          buildLevels();
          applyTransform();
        }
      }, 140);
    });

    if (sourceImage) {
      const observer = new MutationObserver(() => {
        if (!modal.hidden) {
          syncLargeImage();
          layoutWhenReady();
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
