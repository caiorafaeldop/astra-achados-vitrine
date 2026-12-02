(() => {
  const DATA_URL = './public/data/produtos.json';
  const FALLBACK_IMG = './public/assets/astra-achados-logo.jpg';

  const state = {
    produtos: [],
    query: '',
    filter: 'Favoritos',
    activeProduct: null,
  };

  const els = {
    grid: document.getElementById('productsGrid'),
    top3Section: document.getElementById('top3Section'),
    top3Grid: document.getElementById('top3Grid'),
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
    if (!Number.isFinite(n)) return '0';
    return String(n);
  }

  function matchesSearch(produto, rawQuery) {
    const trimmed = rawQuery.trim();
    if (!trimmed) return true;

    const numMatch = trimmed.match(/^#?0*(\d+)$/);
    if (numMatch) {
      const targetNum = parseInt(numMatch[1], 10);
      return Number(produto.numero) === targetNum || String(produto.numero).includes(numMatch[1]);
    }

    const q = normalizeText(trimmed);
    const haystack = normalizeText(
      `${produto.numero} ${produto.titulo} ${produto.categoria} ${produto.loja} ${produto.slug || ''}`
    );
    return haystack.includes(q);
  }

  function matchesCategory(produto, filter) {
    if (filter === 'Favoritos' || filter === 'Todos') return true;
    return normalizeText(produto.categoria) === normalizeText(filter);
  }

  function openModal(produto) {
    state.activeProduct = produto;
    const numLabel = formatNumber(produto.numero);
    const loja = produto.loja || 'Loja oficial';

    els.modalNumber.textContent = `Nº ${numLabel}`;
    els.modalImage.src = produto.imagem || FALLBACK_IMG;
    els.modalImage.alt = produto.titulo;
    els.modalPrice.textContent = produto.preco || 'Ver preço';
    els.modalStore.textContent = loja;
    els.modalStore.classList.toggle('store-ml', normalizeText(loja).includes('mercado livre'));
    els.modalTitle.textContent = produto.titulo;
    els.modalCategory.textContent = `${produto.categoria || 'Achadinho'} • Código ${numLabel}`;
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

  function createTile(produto, rank = 0) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ig-tile';
    btn.dataset.numero = String(produto.numero);
    btn.setAttribute('aria-label', `Código ${formatNumber(produto.numero)} ${produto.titulo} — ${produto.preco}`);

    const numBadge = document.createElement('span');
    numBadge.className = 'ig-tile-num';
    numBadge.textContent = formatNumber(produto.numero);
    btn.appendChild(numBadge);

    if (rank > 0) {
      const rankBadge = document.createElement('span');
      rankBadge.className = 'top3-rank';
      rankBadge.textContent = `${rank}º`;
      btn.appendChild(rankBadge);
    }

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

  function getTop3() {
    const explicit = state.produtos
      .filter((p) => Number(p.top) >= 1 && Number(p.top) <= 3)
      .sort((a, b) => Number(a.top) - Number(b.top));
    if (explicit.length >= 3) return explicit.slice(0, 3);

    const featured = state.produtos.filter((p) => Boolean(p.destaque));
    const pool = [...explicit];
    for (const p of [...featured, ...state.produtos]) {
      if (pool.length >= 3) break;
      if (!pool.some((x) => x.numero === p.numero)) pool.push(p);
    }
    return pool.slice(0, 3);
  }

  function render() {
    const isSearching = state.query.trim().length > 0;
    const showTop3 = state.filter === 'Favoritos' && !isSearching && state.produtos.length >= 3;

    let top3Ids = new Set();
    if (showTop3 && els.top3Section && els.top3Grid) {
      const top3 = getTop3();
      top3Ids = new Set(top3.map((p) => p.numero));
      els.top3Grid.innerHTML = '';
      top3.forEach((p, idx) => {
        els.top3Grid.appendChild(createTile(p, idx + 1));
      });
      els.top3Section.hidden = false;
    } else if (els.top3Section) {
      els.top3Section.hidden = true;
    }

    const filtered = state.produtos.filter(
      (p) => matchesCategory(p, state.filter) && matchesSearch(p, state.query)
    );

    const gridItems = showTop3 ? filtered.filter((p) => !top3Ids.has(p.numero)) : filtered;

    els.grid.innerHTML = '';

    if (filtered.length === 0) {
      els.emptyState.hidden = false;
      els.resultsCount.textContent = '0 achadinhos';
      return;
    }

    els.emptyState.hidden = true;
    const label = filtered.length === 1 ? 'achadinho' : 'achadinhos';
    els.resultsCount.textContent =
      state.filter === 'Favoritos' && !isSearching
        ? `${filtered.length} ${label}`
        : `${filtered.length} de ${state.produtos.length} ${label}`;

    const fragment = document.createDocumentFragment();
    for (const produto of gridItems) {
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
    const initial = q || (/^\d+$/.test(hash) ? hash : '');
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
      setFilter('Favoritos');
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
      const num = formatNumber(state.activeProduct.numero);
      const shareUrl = `${window.location.origin}${window.location.pathname}?q=${num}`;
      const shareText = `Olha esse achadinho ${num} na Astra Achados: ${state.activeProduct.titulo} (${state.activeProduct.preco})`;

      if (navigator.share) {
        try {
          await navigator.share({
            title: `Astra Achados ${num}`,
            text: shareText,
            url: shareUrl,
          });
          return;
        } catch {
          // fallback para cópia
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

      state.produtos = data.slice().sort((a, b) => Number(a.numero) - Number(b.numero));
      if (els.statTotal) {
        els.statTotal.textContent = String(state.produtos.length);
      }
      render();

      // Se veio por link direto (?q=201 ou #201), já abre o modal do produto na cara do usuário!
      const directNumMatch = state.query.trim().match(/^#?0*(\d+)$/);
      if (directNumMatch) {
        const target = state.produtos.find((p) => Number(p.numero) === parseInt(directNumMatch[1], 10));
        if (target) openModal(target);
      }
    } catch (error) {
      console.error('Falha ao carregar produtos:', error);
      els.grid.innerHTML = '';
      els.resultsCount.textContent = 'Erro ao carregar';
      els.emptyState.hidden = false;
    }
  }

  init();
})();
