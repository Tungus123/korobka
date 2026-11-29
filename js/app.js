window.app = (() => {
  const state = {
    currentTab: 'info',
    query: ''
  };

  function normalize(value) {
    return String(value || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function setTab(tab) {
    if (!['info', 'map'].includes(tab)) {
      return;
    }

    state.currentTab = tab;
    document.body.dataset.activeTab = tab;

    const views = document.querySelectorAll('.view');
    views.forEach((view) => {
      const isActive = view.id === `${tab}-view`;
      view.classList.toggle('active', isActive);
      view.setAttribute('aria-hidden', String(!isActive));
      view.inert = !isActive;
    });

    document.querySelectorAll('[data-tab]').forEach((button) => {
      const isActive = button.dataset.tab === tab;
      button.classList.toggle('active', isActive);
      button.setAttribute('aria-selected', String(isActive));
    });

    if (tab === 'map' && window.mapApp && typeof window.mapApp.invalidateMap === 'function') {
      window.mapApp.invalidateMap();
    }
  }

  function renderFaq() {
    const faqData = window.i18n && window.i18n.faq ? window.i18n.faq : [];
    const container = document.getElementById('faq-list');

    if (!container) {
      return;
    }

    if (!faqData.length) {
      container.innerHTML = '';
      return;
    }

    container.innerHTML = faqData.map((group) => {
      const groupTitle = window.i18n ? window.i18n.getText(group.title) : '';
      const itemsHtml = (group.items || []).map((item) => {
        const question = window.i18n ? window.i18n.getText(item.question) : '';
        const answer = window.i18n ? window.i18n.getText(item.answer) : '';

        return `
          <div class="faq-item">
            <button class="faq-question" type="button" aria-expanded="false" data-question-id="${item.id}">
              <span>${question}</span>
              <span class="toggle-icon">+</span>
            </button>
            <div class="faq-answer" hidden>${answer}</div>
          </div>
        `;
      }).join('');

      return `
        <div class="faq-group">
          <button class="group-toggle" type="button" aria-expanded="false" data-group-id="${group.id}">
            <span>${groupTitle}</span>
            <span class="toggle-icon">+</span>
          </button>
          <div class="group-content" hidden>
            ${itemsHtml}
          </div>
        </div>
      `;
    }).join('');

    const firstGroup = container.querySelector('.group-toggle');
    const firstContent = firstGroup ? firstGroup.nextElementSibling : null;
    if (firstGroup && firstContent) {
      firstGroup.setAttribute('aria-expanded', 'true');
      firstContent.hidden = false;
    }

    const firstQuestion = firstContent ? firstContent.querySelector('.faq-question') : null;
    const firstAnswer = firstQuestion ? firstQuestion.nextElementSibling : null;
    if (firstQuestion && firstAnswer) {
      firstQuestion.setAttribute('aria-expanded', 'true');
      firstAnswer.hidden = false;
    }

    applySearch();
  }

  function getSearchTerms(query) {
    const base = normalize(query);
    if (!base) {
      return [];
    }

    const terms = [base];

    if (/^[a-zа-яё\s-]+$/i.test(base)) {
      if (base.length >= 4) {
        terms.push(base.slice(0, -1));
      }
      if (base.length >= 6) {
        terms.push(base.slice(0, -2));
      }
    }

    return [...new Set(terms)];
  }

  function applySearch() {
    const container = document.getElementById('faq-list');
    const emptyState = document.getElementById('faq-empty');

    if (!container) {
      return;
    }

    const query = normalize(state.query);
    const terms = getSearchTerms(state.query);
    const matchesText = (text) => terms.some((term) => normalize(text).includes(term));
    const schematic = document.querySelector('.campus-schematic');
    let visibleGroups = 0;

    if (schematic) {
      schematic.hidden = Boolean(query);
    }

    container.querySelectorAll('.faq-group').forEach((group) => {
      const groupToggle = group.querySelector('.group-toggle');
      const groupContent = group.querySelector('.group-content');
      const groupTitle = groupToggle ? groupToggle.textContent : '';
      const titleMatches = Boolean(query) && matchesText(groupTitle);
      let matches = 0;

      group.querySelectorAll('.faq-item').forEach((item) => {
        const question = item.querySelector('.faq-question');
        const answer = item.querySelector('.faq-answer');
        const matchesQuery = !query || titleMatches || matchesText(item.textContent);

        item.hidden = !matchesQuery;
        if (!matchesQuery) {
          return;
        }

        matches += 1;

        if (query && question && answer) {
          question.setAttribute('aria-expanded', 'true');
          answer.hidden = false;
        }
      });

      const groupVisible = !query || titleMatches || matches > 0;
      group.hidden = !groupVisible;

      if (!groupVisible) {
        return;
      }

      visibleGroups += 1;

      if (query && groupToggle && groupContent) {
        groupToggle.setAttribute('aria-expanded', 'true');
        groupContent.hidden = false;
      }
    });

    if (emptyState) {
      emptyState.hidden = !query || visibleGroups > 0;
    }
  }

  function bindSearch() {
    const input = document.getElementById('faq-search-input');
    if (!input) {
      return;
    }

    input.addEventListener('input', () => {
      state.query = input.value;

      if (!normalize(state.query)) {
        state.query = '';
        input.value = '';
        renderFaq();
        return;
      }

      const view = document.getElementById('info-view');
      if (view) {
        view.scrollTop = 0;
      }

      applySearch();
    });

    input.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && input.value) {
        input.value = '';
        state.query = '';
        renderFaq();
      }
    });
  }

  function updateSchematic() {
    const image = document.getElementById('campus-schematic-img');

    if (!image) {
      return;
    }

    const lang = window.i18n && window.i18n.currentLang ? window.i18n.currentLang : 'ru';
    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const src = `assets/campus-map-${lang}-${theme}.svg?v=8`;

    if (image.getAttribute('src') !== src) {
      image.setAttribute('src', src);
    }

    if (window.i18n && typeof window.i18n.getUiText === 'function') {
      const alt = window.i18n.getUiText('schematic.alt');
      if (alt) {
        image.setAttribute('alt', alt);
      }
    }
  }

  function attachEvents() {
    document.querySelectorAll('[data-tab]').forEach((button) => {
      button.addEventListener('click', () => setTab(button.dataset.tab));
    });

    document.addEventListener('click', (event) => {
      const groupButton = event.target.closest('.group-toggle');
      if (groupButton) {
        const content = groupButton.nextElementSibling;
        const expanded = groupButton.getAttribute('aria-expanded') === 'true';
        groupButton.setAttribute('aria-expanded', String(!expanded));
        content.hidden = expanded;
        return;
      }

      const faqButton = event.target.closest('.faq-question');
      if (faqButton) {
        const answer = faqButton.nextElementSibling;
        const expanded = faqButton.getAttribute('aria-expanded') === 'true';
        faqButton.setAttribute('aria-expanded', String(!expanded));
        answer.hidden = expanded;
      }
    });

    bindSearch();
  }

  function init() {
    attachEvents();
    setTab(state.currentTab);
    window.addEventListener('themechange', updateSchematic);
    updateSchematic();
  }

  return {
    init,
    setTab,
    renderFaq,
    updateSchematic
  };
})();
