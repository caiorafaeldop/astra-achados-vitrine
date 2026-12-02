(() => {
  const DATA_URL = './public/data/produtos.json';
  const FALLBACK_IMG = './public/assets/astra-achados-logo.jpg';

  const state = {
    produtos: [],
    query: '',
    filter: 'Todos',
    activeProduct: null,
  };

  const els = {
    grid: document.getElementById('productsGrid'),
    searchInput: document.getElementById('searchInput'),
    clearSearch: document.getElementById('clearSearch'),
    highlights: Array.from(document.querySelectorAll('.ig-highlight')),
    resultsCount: document.getElementById('resultsCount'),
    statTotal: document.getElementById('statTotal'),
    emptyState: document.getElementById('emptyState'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn'),
    modal: document.getElementById('productModal'),
    closeModalBtn: document.getElementById('closeModalBtn'),
    modalNumber: document.getElementById('modalNumber'),
    modalImage: document.getElementById('modalImage'),
    modalPrice: document.getElementById('modalPrice'),
    modalStore: document.getElementById('modalStore'),
    modalTitle: document.getElementById('modalTitle'),
    modalCategory: document.getElementById('modalCategory'),
    modalOfferLink: document.getElementById('modalOfferLink'),
    copyProductLinkBtn: document.getElementById('copyProductLinkBtn'),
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

  function openModal(produto) {
    state.activeProduct = produto;
    const numLabel = formatNumber(produto.numero);
    const loja = produto.loja || 'Loja oficial';

    els.modalNumber.textContent = numLabel;
    els.modalImage.src = produto.imagem || FALLBACK_IMG;
    els.modalImage.alt = produto.titulo;
    els.modalPrice.textContent = produto.preco || 'Ver preço';
    els.modalStore.textContent = loja;
    els.modalStore.classList.toggle('store-ml', normalizeText(loja).includes('mercado livre'));
    els.modalTitle.textContent = produto.titulo;
    els.modalCategory.textContent = `${produto.categoria || 'Achado'} • Produto ${numLabel}`;
    els.modalOfferLink.href = produto.linkAfiliado;
    els.modalOfferLink.textContent = `Ver oferta na ${loja} →`;
    els.copyProductLinkBtn.textContent = 'Enviar link deste achadinho ✦';

    els.modal.hidden = false;
    document.body.classList.add('modal-open');
  }

  function closeModal() {
    els.modal.hidden = true;
    document.body.classList.remove('modal-open');
    state.activeProduct = null;
  }

  function createTile(produto) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ig-tile';
    btn.dataset.numero = String(produto.numero);
    btn.setAttribute('aria-label', `${formatNumber(produto.numero)} ${produto.titulo} — ${produto.preco}`);

    const numBadge = document.createElement('span');
    numBadge.className = 'ig-tile-num';
    numBadge.textContent = formatNumber(produto.numero);
    btn.appendChild(numBadge);

    const img = document.createElement('img');
    img.className = 'ig-tile-img';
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
    btn.appendChild(img);

    const overlay = document.createElement('div');
    overlay.className = 'ig-tile-overlay';

    const price = document.createElement('span');
    price.className = 'ig-tile-price';
    price.textContent = produto.preco || 'Ver preço';

    const name = document.createElement('span');
    name.className = 'ig-tile-name';
    name.textContent = produto.titulo;

    overlay.appendChild(price);
    overlay.appendChild(name);
    btn.appendChild(overlay);

    btn.addEventListener('click', () => openModal(produto));
    return btn;
  }

  function render() {
    const filtered = state.produtos.filter(
      (p) => matchesCategory(p, state.filter) && matchesSearch(p, state.query)
    );

    els.grid.innerHTML = '';

    if (filtered.length === 0) {
      els.emptyState.hidden = false;
      els.resultsCount.textContent = '0 achados';
      return;
    }

    els.emptyState.hidden = true;
    const label = filtered.length === 1 ? 'achado' : 'achados';
    els.resultsCount.textContent =
      state.filter === 'Todos' && !state.query.trim()
        ? `${filtered.length} ${label}`
        : `${filtered.length} de ${state.produtos.length} ${label}`;

    const fragment = document.createDocumentFragment();
    for (const produto of filtered) {
      fragment.appendChild(createTile(produto));
    }
    els.grid.appendChild(fragment);
  }

  function setFilter(nextFilter) {
    state.filter = nextFilter;
    for (const hl of els.highlights) {
      const isActive = hl.dataset.filter === nextFilter;
      hl.classList.toggle('active', isActive);
      hl.setAttribute('aria-selected', String(isActive));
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

    for (const hl of els.highlights) {
      hl.addEventListener('click', () => {
        setFilter(hl.dataset.filter);
      });
    }

    els.resetFiltersBtn.addEventListener('click', () => {
      els.searchInput.value = '';
      state.query = '';
      els.clearSearch.hidden = true;
      setFilter('Todos');
    });

    els.closeModalBtn.addEventListener('click', closeModal);

    els.modal.addEventListener('click', (e) => {
      if (e.target === els.modal) closeModal();
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !els.modal.hidden) closeModal();
    });

    els.copyProductLinkBtn.addEventListener('click', async () => {
      if (!state.activeProduct) return;
      const num = String(state.activeProduct.numero).padStart(2, '0');
      const shareUrl = `${window.location.origin}${window.location.pathname}?q=${num}`;
      const shareText = `Olha esse achadinho #${num} na Astra Achados: ${state.activeProduct.titulo} (${state.activeProduct.preco})`;

      if (navigator.share) {
        try {
          await navigator.share({
            title: `Astra Achados #${num}`,
            text: shareText,
            url: shareUrl,
          });
          return;
        } catch {
          // Usuário cancelou ou fallback para cópia
        }
      }

      try {
        await navigator.clipboard.writeText(shareUrl);
        els.copyProductLinkBtn.textContent = 'Link copiado! ✨';
      } catch {
        els.copyProductLinkBtn.textContent = shareUrl;
      }
      setTimeout(() => {
        if (state.activeProduct) {
          els.copyProductLinkBtn.textContent = 'Enviar link deste achadinho ✦';
        }
      }, 2200);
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
      if (els.statTotal) {
        els.statTotal.textContent = String(state.produtos.length);
      }
      render();
    } catch (error) {
      console.error('Falha ao carregar produtos:', error);
      els.grid.innerHTML = '';
      els.resultsCount.textContent = 'Erro ao carregar';
      els.emptyState.hidden = false;
    }
  }

  init();
})();
