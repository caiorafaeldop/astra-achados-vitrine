(() => {
  const DATA_URL = './public/data/produtos.json';
  const FALLBACK_IMG = './public/assets/astra-achados-logo.jpg';

  const state = {
    produtos: [],
    query: '',
    filter: 'Todos',
  };

  const els = {
    grid: document.getElementById('productsGrid'),
    searchInput: document.getElementById('searchInput'),
    clearSearch: document.getElementById('clearSearch'),
    chips: Array.from(document.querySelectorAll('.chip')),
    resultsCount: document.getElementById('resultsCount'),
    emptyState: document.getElementById('emptyState'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
  };

  function normalizeText(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function formatNumber(num) {
    const n = Number(num);
    if (!Number.isFinite(n)) return '#00';
    return `#${String(n).padStart(2, '0')}`;
  }

  function getStoreDotClass(loja) {
    const norm = normalizeText(loja);
    if (norm.includes('shopee')) return 'shopee';
    if (norm.includes('mercado livre')) return 'ml';
    return 'default';
  }

  function matchesSearch(produto, rawQuery) {
    const trimmed = rawQuery.trim();
    if (!trimmed) return true;

    const numMatch = trimmed.match(/^#?(\d+)$/);
    if (numMatch) {
      const targetNum = parseInt(numMatch[1], 10);
      const padded = String(produto.numero).padStart(2, '0');
      return (
        Number(produto.numero) === targetNum ||
        padded.includes(numMatch[1]) ||
        String(produto.numero).includes(numMatch[1])
      );
    }

    const q = normalizeText(trimmed);
    const haystack = normalizeText(
      `${formatNumber(produto.numero)} ${produto.numero} ${produto.titulo} ${produto.categoria} ${produto.loja} ${produto.slug || ''}`
    );
    return haystack.includes(q);
  }

  function matchesCategory(produto, filter) {
    if (filter === 'Todos') return true;
    if (filter === 'Destaques') return Boolean(produto.destaque);
    return normalizeText(produto.categoria) === normalizeText(filter);
  }

  function createProductCard(produto) {
    const article = document.createElement('article');
    article.className = 'product-card';
    article.dataset.numero = String(produto.numero);

    const media = document.createElement('div');
    media.className = 'card-media';

    const numBadge = document.createElement('span');
    numBadge.className = 'number-badge';
    numBadge.textContent = formatNumber(produto.numero);
    media.appendChild(numBadge);

    const img = document.createElement('img');
    img.className = 'card-image';
    img.src = produto.imagem || FALLBACK_IMG;
    img.alt = produto.titulo;
    img.loading = 'lazy';
    img.decoding = 'async';
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('error', () => {
      if (img.src !== FALLBACK_IMG) {
        img.src = FALLBACK_IMG;
      }
    });
    media.appendChild(img);

    const body = document.createElement('div');
    body.className = 'card-body';

    const title = document.createElement('h2');
    title.className = 'card-title';
    title.textContent = produto.titulo;
    body.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'card-meta';

    const price = document.createElement('span');
    price.className = 'card-price';
    price.textContent = produto.preco || 'Ver preço';

    const store = document.createElement('span');
    store.className = 'store-tag';
    const dot = document.createElement('span');
    dot.className = `store-dot ${getStoreDotClass(produto.loja)}`;
    store.appendChild(dot);
    store.appendChild(document.createTextNode(produto.loja || 'Oferta'));

    meta.appendChild(price);
    meta.appendChild(store);
    body.appendChild(meta);

    const link = document.createElement('a');
    link.className = 'offer-btn';
    link.href = produto.linkAfiliado;
    link.target = '_blank';
    link.rel = 'noopener noreferrer sponsored';
    link.setAttribute('aria-label', `Ver oferta de ${produto.titulo} (${formatNumber(produto.numero)})`);
    link.innerHTML = 'Ver oferta <span class="arrow" aria-hidden="true">→</span>';
    body.appendChild(link);

    article.appendChild(media);
    article.appendChild(body);
    return article;
  }

  function render() {
    const filtered = state.produtos.filter(
      (p) => matchesCategory(p, state.filter) && matchesSearch(p, state.query)
    );

    els.grid.innerHTML = '';

    if (filtered.length === 0) {
      els.emptyState.hidden = false;
      els.resultsCount.innerHTML = '<strong>0</strong> achados';
      return;
    }

    els.emptyState.hidden = true;
    const total = state.produtos.length;
    const label = filtered.length === 1 ? 'achado' : 'achados';
    if (state.query.trim() || state.filter !== 'Todos') {
      els.resultsCount.innerHTML = `<strong>${filtered.length}</strong> de ${total} ${label}`;
    } else {
      els.resultsCount.innerHTML = `<strong>${filtered.length}</strong> ${label}`;
    }

    const fragment = document.createDocumentFragment();
    for (const produto of filtered) {
      fragment.appendChild(createProductCard(produto));
    }
    els.grid.appendChild(fragment);
  }

  function setFilter(nextFilter) {
    state.filter = nextFilter;
    for (const chip of els.chips) {
      const isActive = chip.dataset.filter === nextFilter;
      chip.classList.toggle('active', isActive);
      chip.setAttribute('aria-selected', String(isActive));
    }
    render();
  }

  function setQuery(nextQuery) {
    state.query = nextQuery;
    els.clearSearch.hidden = nextQuery.length === 0;
    render();
  }

  function applyInitialUrlQuery() {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q') || params.get('n') || '';
    const hash = window.location.hash.replace(/^#/, '');
    const initial = q || (/^\d+$/.test(hash) ? `#${hash}` : '');
    if (initial) {
      els.searchInput.value = initial;
      state.query = initial;
      els.clearSearch.hidden = false;
    }
  }

  function bindEvents() {
    els.searchInput.addEventListener('input', (e) => {
      setQuery(e.target.value);
    });

    els.clearSearch.addEventListener('click', () => {
      els.searchInput.value = '';
      setQuery('');
      els.searchInput.focus();
    });

    for (const chip of els.chips) {
      chip.addEventListener('click', () => {
        setFilter(chip.dataset.filter);
      });
    }

    els.resetFiltersBtn.addEventListener('click', () => {
      els.searchInput.value = '';
      state.query = '';
      els.clearSearch.hidden = true;
      setFilter('Todos');
    });
  }

  async function init() {
    bindEvents();
    applyInitialUrlQuery();

    try {
      const response = await fetch(DATA_URL, { cache: 'no-cache' });
      if (!response.ok) {
        throw new Error(`Erro HTTP ${response.status}`);
      }
      const data = await response.json();
      if (!Array.isArray(data)) {
        throw new Error('Formato inválido em produtos.json');
      }

      state.produtos = data.slice().sort((a, b) => Number(b.numero) - Number(a.numero));
      render();
    } catch (error) {
      console.error('Falha ao carregar produtos:', error);
      els.grid.innerHTML = '';
      els.resultsCount.textContent = 'Erro ao carregar catálogo.';
      els.emptyState.hidden = false;
    }
  }

  init();
})();
