window.i18n = (() => {
  const STORAGE_KEY = 'smolgu-language';
  const supportedLanguages = ['ru', 'fr', 'zh'];

  const state = {
    currentLang: 'ru',
    strings: {},
    faq: [],
    places: []
  };

  function getSupportedLanguage(lang) {
    return supportedLanguages.includes(lang) ? lang : 'ru';
  }

  function getDefaultLanguage() {
    const saved = localStorage.getItem(STORAGE_KEY);
    return getSupportedLanguage(saved || 'ru');
  }

  async function loadJson(path) {
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`Failed to load ${path}: ${response.status}`);
    }
    return response.json();
  }

  function getText(value) {
    if (!value) {
      return '';
    }

    if (typeof value === 'string') {
      return value;
    }

    if (typeof value === 'object') {
      return value[state.currentLang] || value.ru || value.fr || value.zh || '';
    }

    return '';
  }

  function applyTranslations() {
    document.querySelectorAll('[data-i18n]').forEach((element) => {
      const key = element.dataset.i18n;
      const value = state.strings[key];
      if (value) {
        element.textContent = value;
      }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((element) => {
      const value = state.strings[element.dataset.i18nPlaceholder];
      if (value) {
        element.setAttribute('placeholder', value);
      }
    });

    document.querySelectorAll('[data-i18n-aria]').forEach((element) => {
      const value = state.strings[element.dataset.i18nAria];
      if (value) {
        element.setAttribute('aria-label', value);
      }
    });

    document.querySelectorAll('[data-i18n-title]').forEach((element) => {
      const value = state.strings[element.dataset.i18nTitle];
      if (value) {
        element.setAttribute('title', value);
      }
    });

    document.title = state.strings['app.title'] || 'SmolGU';

    document.querySelectorAll('.lang-btn').forEach((button) => {
      const isActive = button.dataset.lang === state.currentLang;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });

    if (window.app && typeof window.app.renderFaq === 'function') {
      window.app.renderFaq();
    }

    if (window.mapApp && typeof window.mapApp.updatePlaceCard === 'function') {
      window.mapApp.updatePlaceCard();
    }

    if (window.app && typeof window.app.updateSchematic === 'function') {
      window.app.updateSchematic();
    }
  }

  async function setLanguage(lang) {
    const nextLang = getSupportedLanguage(lang);
    state.currentLang = nextLang;
    localStorage.setItem(STORAGE_KEY, nextLang);

    try {
      const [interfaceData, faqData, placesData] = await Promise.all([
        loadJson(`data/${nextLang}.json`),
        loadJson('data/faq.json'),
        loadJson('data/places.json')
      ]);

      state.strings = interfaceData;
      state.faq = faqData;
      state.places = placesData;
      applyTranslations();
    } catch (error) {
      console.error('Language load failed:', error);
    }
  }

  function bindLanguageButtons() {
    document.querySelectorAll('.lang-btn').forEach((button) => {
      button.addEventListener('click', () => {
        setLanguage(button.dataset.lang);
      });
    });
  }

  async function init() {
    bindLanguageButtons();
    const lang = getDefaultLanguage();
    await setLanguage(lang);
  }

  return {
    init,
    setLanguage,
    getText,
    getUiText(key) {
      return state.strings[key] || '';
    },
    get currentLang() {
      return state.currentLang;
    },
    get faq() {
      return state.faq;
    },
    get places() {
      return state.places;
    }
  };
})();
