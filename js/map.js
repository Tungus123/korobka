window.mapApp = (() => {
  const state = {
    map: null,
    markers: [],
    place: null,
    places: [],
    card: null,
    images: [],
    photoIndex: 0
  };

  function createTileLayer() {
    return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19
    });
  }

  function getPlaces() {
    return window.i18n && Array.isArray(window.i18n.places) ? window.i18n.places : [];
  }

  function getPlaceImages(place) {
    if (place && Array.isArray(place.images)) {
      return place.images.filter((image) => typeof image === 'string' && image.trim());
    }

    if (place && typeof place.image === 'string' && place.image.trim()) {
      return [place.image.trim()];
    }

    return [];
  }

  function buildCard() {
    if (!state.card) {
      state.card = document.getElementById('map-card');
    }

    if (!state.card) {
      return;
    }

    const closeButton = state.card.querySelector('.map-card-close');
    if (closeButton && !closeButton.dataset.bound) {
      closeButton.addEventListener('click', hidePlaceCard);
      closeButton.dataset.bound = 'true';
    }

    const prevButton = state.card.querySelector('.map-card-prev');
    const nextButton = state.card.querySelector('.map-card-next');

    if (prevButton && !prevButton.dataset.bound) {
      prevButton.addEventListener('click', () => stepPhoto(-1));
      prevButton.dataset.bound = 'true';
    }

    if (nextButton && !nextButton.dataset.bound) {
      nextButton.addEventListener('click', () => stepPhoto(1));
      nextButton.dataset.bound = 'true';
    }
  }

  function stepPhoto(direction) {
    if (state.images.length < 2) {
      return;
    }

    state.photoIndex = (state.photoIndex + direction + state.images.length) % state.images.length;
    renderPhoto();
  }

  function renderPhoto() {
    const gallery = document.getElementById('map-card-gallery');
    const imageEl = document.getElementById('map-card-image');
    const counter = document.getElementById('map-card-counter');
    const creditEl = document.getElementById('map-card-credit');
    const prevButton = document.querySelector('.map-card-prev');
    const nextButton = document.querySelector('.map-card-next');
    const place = state.place;

    if (!imageEl || !place) {
      return;
    }

    const images = state.images;
    const name = window.i18n ? window.i18n.getText(place.name) : '';

    if (gallery) {
      gallery.hidden = images.length === 0;
    }

    imageEl.hidden = images.length === 0;

    if (!images.length) {
      imageEl.removeAttribute('src');
      imageEl.alt = '';
      if (counter) {
        counter.hidden = true;
      }
      if (creditEl) {
        creditEl.hidden = true;
        creditEl.textContent = '';
      }
      return;
    }

    if (state.photoIndex >= images.length) {
      state.photoIndex = 0;
    }

    imageEl.src = images[state.photoIndex];
    imageEl.alt = name;

    const hasSeveral = images.length > 1;
    if (prevButton) {
      prevButton.hidden = !hasSeveral;
    }
    if (nextButton) {
      nextButton.hidden = !hasSeveral;
    }
    if (counter) {
      counter.hidden = !hasSeveral;
      counter.textContent = hasSeveral ? `${state.photoIndex + 1} / ${images.length}` : '';
    }

    if (creditEl) {
      const credits = Array.isArray(place.imageCredits) ? place.imageCredits : [];
      const credit = credits[state.photoIndex];

      if (credit) {
        const prefix = window.i18n && window.i18n.getUiText ? window.i18n.getUiText('map.creditPrefix') : 'Фото: ';
        creditEl.textContent = `${prefix}${credit}`;
        creditEl.hidden = false;
      } else {
        creditEl.hidden = true;
        creditEl.textContent = '';
      }
    }
  }

  function updatePlaceCard() {
    const place = state.place;
    if (!place) {
      return;
    }

    buildCard();
    const titleEl = document.getElementById('map-card-title');
    const textEl = document.getElementById('map-card-text');

    if (titleEl) {
      titleEl.textContent = window.i18n ? window.i18n.getText(place.name) : '';
    }

    if (textEl) {
      textEl.textContent = window.i18n ? window.i18n.getText(place.description) : '';
    }

    state.images = getPlaceImages(place);
    renderPhoto();

    state.markers.forEach((item) => {
      const name = window.i18n ? window.i18n.getText(item.place.name) : '';
      const el = item.marker.getElement();
      item.marker.options.alt = name;
      item.marker.options.title = name;
      if (el) {
        el.alt = name;
        el.title = name;
      }
    });
  }

  function ensureMarkerVisible() {
    if (!state.map || !state.card || !state.place) {
      return;
    }

    const marker = state.markers.find((item) => item.place === state.place);
    if (!marker) {
      return;
    }

    const mapHeight = state.map.getSize().y;
    const cardHeight = state.card.offsetHeight;
    const safeZone = Math.max(mapHeight - cardHeight - 24, 40);
    const point = state.map.latLngToContainerPoint(marker.marker.getLatLng());

    if (point.y > safeZone) {
      state.map.panBy([0, point.y - safeZone], { animate: true });
    }
  }

  function showPlaceCard(place) {
    const nextPlace = place || state.place;

    if (nextPlace && nextPlace !== state.place) {
      state.place = nextPlace;
      state.photoIndex = 0;
    }

    buildCard();
    if (!state.card) {
      return;
    }

    updatePlaceCard();
    state.card.classList.add('visible');
    requestAnimationFrame(ensureMarkerVisible);
  }

  function hidePlaceCard() {
    if (!state.card) {
      return;
    }

    state.card.classList.remove('visible');
  }

  function invalidateMap() {
    if (state.map) {
      setTimeout(() => {
        state.map.invalidateSize();
      }, 150);
    }
  }

  function initMap() {
    const mapEl = document.getElementById('map');
    if (!mapEl || state.map) {
      return;
    }

    state.map = L.map('map', {
      zoomControl: true,
      attributionControl: false,
      closePopupOnClick: true
    }).setView([54.7826, 32.0453], 13);

    L.control.attribution({ position: 'topright', prefix: false }).addTo(state.map);

    createTileLayer().addTo(state.map);

    const places = getPlaces();
    state.places = places;
    if (!places.length) {
      return;
    }

    const bounds = [];

    places.forEach((place) => {
      const coords = place.coordinates;
      if (!Array.isArray(coords) || coords.length < 2) {
        return;
      }

      const markerName = window.i18n ? window.i18n.getText(place.name) : '';
      const marker = L.marker(coords, {
        alt: markerName,
        title: markerName,
        keyboard: true
      }).addTo(state.map);
      marker.on('click', () => showPlaceCard(place));
      state.markers.push({ place, marker });
      bounds.push(coords);
    });

    if (bounds.length > 1) {
      state.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
    } else if (bounds.length === 1) {
      state.map.setView(bounds[0], 15);
    }

    state.place = places[0];
    state.photoIndex = 0;
    updatePlaceCard();
  }

  return {
    initMap,
    invalidateMap,
    updatePlaceCard,
    showPlaceCard,
    hidePlaceCard
  };
})();
