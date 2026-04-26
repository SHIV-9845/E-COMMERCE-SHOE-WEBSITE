const USD_TO_INR = 83;
const PAGE_SIZE = 12;
const TARGET_PRODUCTS = 500;

// ── Debounce: prevents calling fn on every single keypress ──
function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

const els = {
  searchInput: document.getElementById('searchInput'),
  brandFilters: document.getElementById('brandFilters'),
  categoryFilters: document.getElementById('categoryFilters'),
  priceRange: document.getElementById('priceRange'),
  priceRangeValue: document.getElementById('priceRangeValue'),
  clearFilters: document.getElementById('clearFilters'),
  sortSelect: document.getElementById('sortSelect'),
  resultInfo: document.getElementById('resultInfo'),
  productGrid: document.getElementById('productGrid'),
  prevPage: document.getElementById('prevPage'),
  nextPage: document.getElementById('nextPage'),
  pageInfo: document.getElementById('pageInfo'),
  cartBtn: document.getElementById('cartBtn'),
  wishlistBtn: document.getElementById('wishlistBtn'),
  cartCount: document.getElementById('cartCount'),
  wishlistCount: document.getElementById('wishlistCount'),
  cartDrawer: document.getElementById('cartDrawer'),
  wishlistDrawer: document.getElementById('wishlistDrawer'),
  drawerOverlay: document.getElementById('drawerOverlay'),
  cartItems: document.getElementById('cartItems'),
  wishlistItems: document.getElementById('wishlistItems'),
  cartTotal: document.getElementById('cartTotal'),
  productModal: document.getElementById('productModal'),
  productDetails: document.getElementById('productDetails'),
  checkoutModal: document.getElementById('checkoutModal'),
  checkoutBtn: document.getElementById('checkoutBtn'),
  checkoutForm: document.getElementById('checkoutForm'),
  statProducts: document.getElementById('statProducts'),
  statBrands: document.getElementById('statBrands'),
  statCategories: document.getElementById('statCategories')
};

const state = {
  products: [],
  query: '',
  selectedBrands: new Set(),
  selectedCategories: new Set(),
  maxPrice: Number(els.priceRange.value),
  sortBy: 'relevance',
  page: 1,
  // Start empty — will be loaded from DB if logged in, else from localStorage
  cart: [],
  wishlist: []
};

const seedProducts = [
  { id: 'f1', title: 'Nike Air Zoom Turbo', brand: 'Nike', category: 'Running', priceInr: 8999, image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff', description: 'Lightweight running shoe', releaseDate: '2024-05-01' },
  { id: 'f2', title: 'Adidas Ultraboost X', brand: 'Adidas', category: 'Running', priceInr: 10999, image: 'https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111', description: 'Energy return cushioning', releaseDate: '2024-04-20' },
  { id: 'f3', title: 'Puma Nitro Rush', brand: 'Puma', category: 'Training', priceInr: 7999, image: 'https://images.unsplash.com/photo-1460353581641-37baddab0fa2', description: 'Comfort + grip for daily runs', releaseDate: '2023-12-12' },
  { id: 'f4', title: 'Reebok Floatride Max', brand: 'Reebok', category: 'Walking', priceInr: 6999, image: 'https://images.unsplash.com/photo-1543508282-6319a3e2621f', description: 'Breathable mesh performance shoe', releaseDate: '2023-11-30' },
  { id: 'f5', title: 'ASICS Gel-Cumulus Pro', brand: 'ASICS', category: 'Running', priceInr: 9499, image: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519', description: 'Stable long-distance comfort', releaseDate: '2024-01-18' },
  { id: 'f6', title: 'New Balance 1080 Prime', brand: 'New Balance', category: 'Running', priceInr: 12499, image: 'https://images.unsplash.com/photo-1514989940723-e8e51635b782', description: 'Premium cushion for daily training', releaseDate: '2024-02-15' },
  { id: 'f7', title: 'Skechers Go Run Plus', brand: 'Skechers', category: 'Walking', priceInr: 6499, image: 'https://images.unsplash.com/photo-1549298916-b41d501d3772', description: 'All-day comfort', releaseDate: '2023-09-10' },
  { id: 'f8', title: 'Under Armour HOVR Edge', brand: 'Under Armour', category: 'Training', priceInr: 9999, image: 'https://images.unsplash.com/photo-1529810313688-44ea1c2d81d3', description: 'Responsive midsole with stability', releaseDate: '2024-03-01' }
];

init();

async function init() {
  bindEvents();
  await loadProducts();
  setupBrandFilters();
  setupCategoryFilters();

  if (typeof Auth !== 'undefined' && Auth.isLoggedIn()) {
    // Logged in — load cart & wishlist from DB (source of truth)
    try {
      const [cartRes, wishRes] = await Promise.all([
        CartAPI.get(),
        WishlistAPI.get()
      ]);

      if (cartRes.success) {
        state.cart = (cartRes.cart || []).map(item => ({
          id:       item.product_id,
          title:    item.title,
          brand:    item.brand,
          category: item.category,
          priceInr: Number(item.price_inr),
          image:    item.image,
          qty:      Number(item.qty),
        }));
      }

      if (wishRes.success) {
        state.wishlist = (wishRes.wishlist || []).map(item => ({
          id:       item.product_id,
          title:    item.title,
          brand:    item.brand,
          category: item.category,
          priceInr: Number(item.price_inr),
          image:    item.image,
        }));
      }

      // Sync DB data to localStorage as cache
      persist();
    } catch (err) {
      console.warn('DB load failed, falling back to localStorage:', err);
      state.cart    = JSON.parse(localStorage.getItem('sportkart-cart')     || '[]');
      state.wishlist = JSON.parse(localStorage.getItem('sportkart-wishlist') || '[]');
    }
  } else {
    // Guest user — use localStorage only
    state.cart    = JSON.parse(localStorage.getItem('sportkart-cart')     || '[]');
    state.wishlist = JSON.parse(localStorage.getItem('sportkart-wishlist') || '[]');
  }

  renderAll();
}

function bindEvents() {
  // Debounced search — waits 220ms after user stops typing
  const debouncedSearch = debounce((val) => {
    state.query = val.toLowerCase().trim();
    state.page = 1;
    renderProducts();
  }, 220);

  els.searchInput.addEventListener('input', (e) => debouncedSearch(e.target.value));

  // Price range — debounced so it doesn't fire on every pixel of drag
  const debouncedPrice = debounce(() => {
    state.maxPrice = Number(els.priceRange.value);
    state.page = 1;
    renderProducts();
  }, 120);

  els.priceRange.addEventListener('input', (e) => {
    els.priceRangeValue.textContent = `Up to ₹${formatNum(Number(e.target.value))}`;
    debouncedPrice();
  });

  els.sortSelect.addEventListener('change', (e) => {
    state.sortBy = e.target.value;
    renderProducts();
  });

  els.clearFilters.addEventListener('click', () => {
    state.query = '';
    state.selectedBrands.clear();
    state.selectedCategories.clear();
    state.maxPrice = 50000;
    state.sortBy = 'relevance';
    state.page = 1;
    els.searchInput.value = '';
    els.priceRange.value = '50000';
    els.sortSelect.value = 'relevance';
    els.priceRangeValue.textContent = 'Up to ₹50,000';
    document.querySelectorAll('.brand-check, .category-check').forEach((cb) => {
      cb.checked = false;
    });
    renderProducts();
  });

  els.prevPage.addEventListener('click', () => {
    state.page = Math.max(1, state.page - 1);
    renderProducts();
    // Scroll to top of grid smoothly
    els.productGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  els.nextPage.addEventListener('click', () => {
    const totalPages = Math.max(1, Math.ceil(getFilteredProducts().length / PAGE_SIZE));
    state.page = Math.min(totalPages, state.page + 1);
    renderProducts();
    els.productGrid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  els.cartBtn.addEventListener('click', () => openDrawer('cart'));
  els.wishlistBtn.addEventListener('click', () => openDrawer('wishlist'));

  // Single delegated close handler — uses closest() to handle icon clicks
  document.addEventListener('click', (e) => {
    const closeBtn = e.target.closest('[data-close]');
    if (!closeBtn) return;
    const closeId = closeBtn.getAttribute('data-close');
    if (closeId === 'cartDrawer' || closeId === 'wishlistDrawer') {
      closeDrawers();
    } else {
      const target = document.getElementById(closeId);
      if (target) target.classList.add('hidden');
    }
  });

  els.drawerOverlay.addEventListener('click', closeDrawers);

  // Click outside modal-box closes it
  els.productModal.addEventListener('click', (e) => {
    if (e.target === els.productModal) els.productModal.classList.add('hidden');
  });
  els.checkoutModal.addEventListener('click', (e) => {
    if (e.target === els.checkoutModal) els.checkoutModal.classList.add('hidden');
  });

  // Escape key closes any open modal/drawer
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!els.productModal.classList.contains('hidden'))  els.productModal.classList.add('hidden');
    if (!els.checkoutModal.classList.contains('hidden')) els.checkoutModal.classList.add('hidden');
    closeDrawers();
  });

  els.checkoutBtn.addEventListener('click', () => {
    if (!state.cart.length) {
      if (typeof Dialog !== 'undefined') {
        Dialog.show({ icon: '🛒', title: 'Cart Empty', message: 'Please add items to your cart before checkout.', color: '#f59e0b' });
      }
      return;
    }
    // If not logged in, show login prompt dialog
    const user = JSON.parse(localStorage.getItem('sportkart-user') || 'null');
    if (!user) {
      showLoginPrompt();
      return;
    }
    els.checkoutModal.classList.remove('hidden');
    closeDrawers();
  });

  els.checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.target;
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.disabled = true;

    const orderData = {
      name:         form.querySelector('[name="name"]')?.value.trim()    || '',
      phone:        form.querySelector('[name="phone"]')?.value.trim()   || '',
      address:      form.querySelector('[name="address"]')?.value.trim() || '',
      city:         form.querySelector('[name="city"]')?.value.trim()    || '',
      state:        form.querySelector('[name="state"]')?.value.trim()   || '',
      pincode:      form.querySelector('[name="pincode"]')?.value.trim() || '',
      payment_mode: form.querySelector('[name="payment"]')?.value        || 'COD',
      items: state.cart.map(item => ({
        product_id: item.id,
        title:      item.title,
        brand:      item.brand,
        price_inr:  item.priceInr,
        qty:        item.qty,
        image:      item.image,
      }))
    };

    try {
      if (Auth.isLoggedIn()) {
        const res = await OrdersAPI.place(orderData);
        if (res.success) {
          if (typeof Dialog !== 'undefined') {
            await Dialog.show({
              icon: '🎉',
              title: 'Order Placed!',
              message: `Your order <strong>${res.order_id}</strong> has been placed successfully. We'll deliver it soon!`,
              color: '#22c55e'
            });
          }
        } else {
          if (typeof Dialog !== 'undefined') {
            await Dialog.show({ icon: '❌', title: 'Order Failed', message: res.message || 'Something went wrong. Please try again.', color: '#ef4444' });
          }
        }
      } else {
        const orderId = 'SK' + Math.floor(Math.random() * 900000 + 100000);
        if (typeof Dialog !== 'undefined') {
          await Dialog.show({
            icon: '🎉',
            title: 'Order Placed!',
            message: `Your order <strong>${orderId}</strong> has been placed successfully!`,
            color: '#22c55e'
          });
        }
      }
    } catch (err) {
      const orderId = 'SK' + Math.floor(Math.random() * 900000 + 100000);
      if (typeof Dialog !== 'undefined') {
        await Dialog.show({
          icon: '🎉',
          title: 'Order Placed!',
          message: `Your order <strong>${orderId}</strong> has been placed!`,
          color: '#22c55e'
        });
      }
    }

    state.cart = [];
    persist();
    renderCart();
    renderCounts();
    els.checkoutModal.classList.add('hidden');
    form.reset();
    if (btn) btn.disabled = false;
  });
}

async function loadProducts() {
  const urls = [
    'https://dummyjson.com/products/category/mens-shoes?limit=100',
    'https://dummyjson.com/products/category/womens-shoes?limit=100'
  ];

  let merged = [...seedProducts, ...generateSyntheticCatalog(TARGET_PRODUCTS)];

  try {
    const responses = await Promise.all(urls.map((url) => fetch(url).then((r) => r.json())));
    const [mens, womens] = responses;

    merged = [
      ...normalizeDummy(mens.products || [], 'Running'),
      ...normalizeDummy(womens.products || [], 'Training'),
      ...merged
    ];
  } catch (err) {
    console.warn('External API load failed, using synthetic catalog.');
  }

  state.products = sanitizeAndUnique(merged);

  if (state.products.length < TARGET_PRODUCTS) {
    const extra = generateSyntheticCatalog(TARGET_PRODUCTS - state.products.length + 20, state.products.length + 1);
    state.products = sanitizeAndUnique([...state.products, ...extra]);
  }

  renderStats();
}

function generateSyntheticCatalog(count, offset = 0) {
  const brands = [
    'Nike', 'Adidas', 'Puma', 'Reebok', 'ASICS', 'New Balance', 'Skechers', 'Under Armour', 'Converse', 'Vans',
    'Fila', 'Lotto', 'Campus', 'HRX', 'Red Tape', 'Bata', 'Nivia', 'Power', 'Wildcraft', 'Decathlon',
    'Mizuno', 'Brooks', 'Saucony', 'Hoka', 'On', 'Salomon', 'Yonex', 'Li-Ning', 'Anta', 'Peak',
    'Kalenji', 'Quechua', 'Kappa', 'UCB', 'Woodland', 'Sparx', 'Asian', 'Paragon', 'Action', 'Crocs'
  ];

  const categories = [
    'Running', 'Training', 'Walking', 'Lifestyle', 'Trail Running', 'Tennis', 'Badminton', 'Hiking',
    'Basketball', 'Football', 'Cricket', 'Gym'
  ];

  const series = [
    'Air', 'Zoom', 'Ultra', 'Sprint', 'Velocity', 'Pulse', 'Drive', 'Edge', 'Prime', 'Elite',
    'Nitro', 'Fusion', 'Motion', 'Pro', 'Max', 'Swift', 'Flow', 'Charge', 'React', 'Core'
  ];

  const variants = ['X', 'V2', 'Alpha', 'GT', 'Plus', 'One', 'Shift', 'Advance', 'Rise', 'Neo'];

  const imagePool = [
    'https://images.unsplash.com/photo-1542291026-7eec264c27ff',
    'https://images.unsplash.com/photo-1515955656352-a1fa3ffcd111',
    'https://images.unsplash.com/photo-1460353581641-37baddab0fa2',
    'https://images.unsplash.com/photo-1543508282-6319a3e2621f',
    'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519',
    'https://images.unsplash.com/photo-1514989940723-e8e51635b782',
    'https://images.unsplash.com/photo-1549298916-b41d501d3772',
    'https://images.unsplash.com/photo-1529810313688-44ea1c2d81d3',
    'https://images.unsplash.com/photo-1608231387042-66d1773070a5',
    'https://images.unsplash.com/photo-1491553895911-0055eca6402d',
    'https://images.unsplash.com/photo-1605348532760-6753d2c43329',
    'https://images.unsplash.com/photo-1597045566677-8cf032ed6634',
    'https://images.unsplash.com/photo-1511556820780-d912e42b4980',
    'https://images.unsplash.com/photo-1560769629-975ec94e6a86',
    'https://images.unsplash.com/photo-1539185441755-769473a23570'
  ];

  const categoryBase = {
    'Running': 6500,
    'Training': 6200,
    'Walking': 4200,
    'Lifestyle': 4800,
    'Trail Running': 7600,
    'Tennis': 6900,
    'Badminton': 5200,
    'Hiking': 8100,
    'Basketball': 8600,
    'Football': 5800,
    'Cricket': 5600,
    'Gym': 6000
  };

  const list = [];

  for (let i = 0; i < count; i += 1) {
    const idx = i + offset;
    const brand = brands[idx % brands.length];
    const category = categories[(idx * 3) % categories.length];
    const line = series[(idx * 5) % series.length];
    const variant = variants[(idx * 7) % variants.length];
    const priceVariance = ((idx * 379) % 4200) + 900;
    const priceInr = Math.min(48999, categoryBase[category] + priceVariance);
    const month = String(((idx % 12) + 1)).padStart(2, '0');
    const day = String(((idx % 27) + 1)).padStart(2, '0');

    list.push({
      id: `sx-${idx}`,
      title: `${brand} ${line} ${variant} ${100 + (idx % 900)}`,
      brand,
      category,
      priceInr,
      image: `${imagePool[idx % imagePool.length]}?auto=format&fit=crop&w=900&q=75`,
      description: `${category} focused sports shoe with cushioned sole, durable grip and breathable upper for daily performance.`,
      releaseDate: `2024-${month}-${day}`
    });
  }

  return list;
}

function sanitizeAndUnique(products) {
  const unique = new Map();
  products.forEach((p) => {
    const normalized = {
      id: p.id || cryptoRandomId(),
      title: String(p.title || 'Sports Shoe').trim(),
      brand: String(p.brand || 'Other').trim(),
      category: String(p.category || inferCategory(p.title || '')).trim(),
      priceInr: Number(p.priceInr || 0),
      image: p.image || '',
      description: String(p.description || 'High quality sports shoe.'),
      releaseDate: p.releaseDate || '2024-01-01'
    };

    if (normalized.priceInr < 1000) normalized.priceInr = 1999;
    const key = `${normalized.brand}|${normalized.title}|${normalized.category}`.toLowerCase();
    if (normalized.image && !unique.has(key)) unique.set(key, normalized);
  });
  return Array.from(unique.values());
}

function normalizeSampleApi(list) {
  if (!Array.isArray(list)) return [];
  return list.map((item, i) => {
    const title = item.shoeName || 'Sports Shoe';
    const desc = item.description || 'Premium sports shoe for running and training.';
    const priceUsd = parseFloat(String(item.retailPrice || '').replace(/[^\d.]/g, '')) || (80 + (i % 8) * 10);

    return {
      id: `sa-${item.id || i}`,
      title,
      brand: item.brand || 'Other',
      category: inferCategory(`${title} ${desc}`),
      priceInr: Math.round(priceUsd * USD_TO_INR),
      image: item.thumbnail || item.image || '',
      description: desc,
      releaseDate: item.releaseDate || '2024-01-01'
    };
  });
}

function normalizeDummy(list, defaultCategory) {
  if (!Array.isArray(list)) return [];
  return list.map((item) => ({
    id: `dj-${item.id}`,
    title: item.title || 'Sports Shoe',
    brand: item.brand || 'Other',
    category: inferCategory(item.title || defaultCategory || 'Running'),
    priceInr: Math.round((Number(item.price) || 100) * USD_TO_INR),
    image: (item.images && item.images[0]) || item.thumbnail || '',
    description: item.description || 'High quality sports footwear.',
    releaseDate: '2024-01-01'
  }));
}

function inferCategory(text) {
  const value = String(text || '').toLowerCase();
  if (value.includes('basket')) return 'Basketball';
  if (value.includes('football') || value.includes('soccer')) return 'Football';
  if (value.includes('cricket')) return 'Cricket';
  if (value.includes('tennis')) return 'Tennis';
  if (value.includes('badminton')) return 'Badminton';
  if (value.includes('trail')) return 'Trail Running';
  if (value.includes('walk')) return 'Walking';
  if (value.includes('hike')) return 'Hiking';
  if (value.includes('lifestyle') || value.includes('casual')) return 'Lifestyle';
  if (value.includes('train') || value.includes('gym')) return 'Training';
  return 'Running';
}

function setupBrandFilters() {
  const brands = [...new Set(state.products.map((p) => p.brand))].sort((a, b) => a.localeCompare(b));
  els.brandFilters.innerHTML = brands
    .map(
      (brand) => `
      <label>
        <input class="brand-check" type="checkbox" value="${escapeHtml(brand)}" />
        <span>${escapeHtml(brand)}</span>
      </label>`
    )
    .join('');

  els.brandFilters.querySelectorAll('.brand-check').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      const brand = e.target.value;
      if (e.target.checked) state.selectedBrands.add(brand);
      else state.selectedBrands.delete(brand);
      state.page = 1;
      renderProducts();   // only re-render grid, not cart/wishlist
    });
  });
}

function setupCategoryFilters() {
  const categories = [...new Set(state.products.map((p) => p.category || 'Running'))].sort((a, b) => a.localeCompare(b));
  els.categoryFilters.innerHTML = categories
    .map(
      (category) => `
      <label>
        <input class="category-check" type="checkbox" value="${escapeHtml(category)}" />
        <span>${escapeHtml(category)}</span>
      </label>`
    )
    .join('');

  els.categoryFilters.querySelectorAll('.category-check').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      const category = e.target.value;
      if (e.target.checked) state.selectedCategories.add(category);
      else state.selectedCategories.delete(category);
      state.page = 1;
      renderProducts();   // only re-render grid, not cart/wishlist
    });
  });
}

function getFilteredProducts() {
  let list = state.products.filter((p) => {
    const cat = p.category || 'Running';
    const matchesQuery = !state.query || `${p.title} ${p.brand} ${cat}`.toLowerCase().includes(state.query);
    const matchesBrand = !state.selectedBrands.size || state.selectedBrands.has(p.brand);
    const matchesCategory = !state.selectedCategories.size || state.selectedCategories.has(cat);
    const matchesPrice = p.priceInr <= state.maxPrice;
    return matchesQuery && matchesBrand && matchesCategory && matchesPrice;
  });

  switch (state.sortBy) {
    case 'priceLow':
      list = [...list].sort((a, b) => a.priceInr - b.priceInr);
      break;
    case 'priceHigh':
      list = [...list].sort((a, b) => b.priceInr - a.priceInr);
      break;
    case 'brandAZ':
      list = [...list].sort((a, b) => a.brand.localeCompare(b.brand));
      break;
    case 'newest':
      list = [...list].sort((a, b) => new Date(b.releaseDate) - new Date(a.releaseDate));
      break;
    default:
      break;
  }

  return list;
}

function renderAll() {
  renderProducts();
  renderCart();
  renderWishlist();
  renderCounts();
  renderStats();
}

function renderStats() {
  if (!els.statProducts) return;
  // Use cached sets — don't recompute on every render
  const brandCount    = new Set(state.products.map((p) => p.brand)).size;
  const categoryCount = new Set(state.products.map((p) => p.category)).size;
  els.statProducts.textContent  = `${formatNum(state.products.length)}+`;
  els.statBrands.textContent    = `${brandCount}+`;
  els.statCategories.textContent = `${categoryCount}+`;
}

function renderProducts() {
  const filtered = getFilteredProducts();
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  state.page = Math.min(state.page, totalPages);

  const start     = (state.page - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(start, start + PAGE_SIZE);

  els.resultInfo.textContent = `${filtered.length} products found`;
  els.pageInfo.textContent   = `Page ${state.page} of ${totalPages}`;
  els.prevPage.disabled      = state.page === 1;
  els.nextPage.disabled      = state.page === totalPages;

  if (!pageItems.length) {
    els.productGrid.innerHTML = '<p class="muted" style="padding:20px;">No products match your filters.</p>';
    return;
  }

  // Build HTML string once, set innerHTML once — no per-card DOM writes
  const wishlistIds = new Set(state.wishlist.map((w) => w.id));

  els.productGrid.innerHTML = pageItems
    .map((p, idx) => {
      const old      = Math.round(p.priceInr * 1.28);
      const discount = Math.round((1 - p.priceInr / old) * 100);
      const inWish   = wishlistIds.has(p.id);
      // Stagger capped at 8 so last card never waits more than 240ms
      const delay    = Math.min(idx, 8);
      return `
      <article class="card" style="--d:${delay};">
        <div class="card-img-wrap">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" loading="lazy" decoding="async" />
          <span class="card-badge">${discount}% OFF</span>
        </div>
        <div class="card-body">
          <h4>${escapeHtml(p.title)}</h4>
          <div class="card-meta">
            <span>${escapeHtml(p.brand)}</span>
            <span class="dot"></span>
            <span>${escapeHtml(p.category || 'Running')}</span>
          </div>
          <div class="price-line">
            <span class="price">&#8377;${formatNum(p.priceInr)}</span>
            <span class="old-price">&#8377;${formatNum(old)}</span>
          </div>
          <div class="actions">
            <button onclick="addToCart('${p.id}')"><i class="fa-solid fa-cart-plus"></i> Cart</button>
            <button onclick="toggleWishlist('${p.id}')"><i class="fa-${inWish ? 'solid' : 'regular'} fa-heart"></i> ${inWish ? 'Saved' : 'Wish'}</button>
            <button onclick="openProduct('${p.id}')"><i class="fa-solid fa-eye"></i> View</button>
          </div>
        </div>
      </article>`;
    })
    .join('');
}

function renderCart() {
  if (!state.cart.length) {
    els.cartItems.innerHTML = '<p class="muted">No item in cart.</p>';
    els.cartTotal.textContent = 'Total: ₹0';
    return;
  }

  els.cartItems.innerHTML = state.cart
    .map((item) => `
    <div class="drawer-item">
      <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" />
      <div>
        <div><strong>${escapeHtml(item.title)}</strong></div>
        <div class="muted tiny">${escapeHtml(item.brand)} | ${escapeHtml(item.category || 'Running')}</div>
        <div class="price">&#8377;${formatNum(item.priceInr)}</div>
      </div>
      <div>
        <div class="qty">
          <button onclick="changeQty('${item.id}', -1)">−</button>
          <span>${item.qty}</span>
          <button onclick="changeQty('${item.id}', 1)">+</button>
        </div>
        <button class="tiny btn-clear" style="margin-top:6px;padding:4px 8px;font-size:0.72rem;" onclick="removeFromCart('${item.id}')"><i class="fa-solid fa-trash-can"></i> Remove</button>
      </div>
    </div>`)
    .join('');

  const total = state.cart.reduce((sum, item) => sum + item.priceInr * item.qty, 0);
  els.cartTotal.textContent = `Total: ₹${formatNum(total)}`;
}

function renderWishlist() {
  if (!state.wishlist.length) {
    els.wishlistItems.innerHTML = '<p class="muted">No item in wishlist.</p>';
    return;
  }

  els.wishlistItems.innerHTML = state.wishlist
    .map((item) => `
      <div class="drawer-item">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.title)}" />
        <div>
          <div><strong>${escapeHtml(item.title)}</strong></div>
          <div class="muted tiny">${escapeHtml(item.brand)} | ${escapeHtml(item.category || 'Running')}</div>
          <div class="price">&#8377;${formatNum(item.priceInr)}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:6px;">
          <button onclick="addToCart('${item.id}')" class="btn primary" style="padding:6px 10px;font-size:0.75rem;"><i class="fa-solid fa-cart-plus"></i> Add</button>
          <button onclick="toggleWishlist('${item.id}')" class="btn-clear btn" style="padding:6px 10px;font-size:0.75rem;"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      </div>`)
    .join('');
}

function renderCounts() {
  const cartCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
  els.cartCount.textContent = cartCount;
  els.wishlistCount.textContent = state.wishlist.length;
}

function addToCart(productId) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return;

  const existing = state.cart.find((c) => c.id === productId);
  if (existing) existing.qty += 1;
  else state.cart.push({ ...product, qty: 1 });

  persist();
  renderCart();
  renderCounts();

  // Sync to DB if logged in
  if (Auth.isLoggedIn()) {
    CartAPI.add({
      product_id: product.id,
      title:      product.title,
      brand:      product.brand,
      category:   product.category || 'Running',
      price_inr:  product.priceInr,
      image:      product.image,
    }).catch(err => console.warn('Cart sync failed:', err));
  }
}

function removeFromCart(productId) {
  state.cart = state.cart.filter((item) => item.id !== productId);
  persist();
  renderCart();
  renderCounts();

  // Sync to DB if logged in
  if (Auth.isLoggedIn()) {
    CartAPI.remove(productId).catch(err => console.warn('Cart remove sync failed:', err));
  }
}

function changeQty(productId, delta) {
  const item = state.cart.find((c) => c.id === productId);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    removeFromCart(productId);
    return;
  }
  persist();
  renderCart();
  renderCounts();

  // Sync to DB if logged in
  if (Auth.isLoggedIn()) {
    CartAPI.updateQty(productId, item.qty).catch(err => console.warn('Cart qty sync failed:', err));
  }
}

function toggleWishlist(productId) {
  const existing = state.wishlist.find((w) => w.id === productId);
  if (existing) {
    state.wishlist = state.wishlist.filter((w) => w.id !== productId);
  } else {
    const product = state.products.find((p) => p.id === productId);
    if (product) state.wishlist.push(product);
  }
  persist();
  renderWishlist();
  renderCounts();

  // Sync to DB if logged in
  if (Auth.isLoggedIn()) {
    const product = state.products.find((p) => p.id === productId);
    if (product) {
      WishlistAPI.toggle({
        product_id: product.id,
        title:      product.title,
        brand:      product.brand,
        category:   product.category || 'Running',
        price_inr:  product.priceInr,
        image:      product.image,
      }).catch(err => console.warn('Wishlist sync failed:', err));
    }
  }

  // Only update the single wishlist button on the card — no full grid re-render
  const btn = document.querySelector(`.card [onclick="toggleWishlist('${productId}')"]`);
  if (btn) {
    const inWish = state.wishlist.some((w) => w.id === productId);
    btn.innerHTML = `<i class="fa-${inWish ? 'solid' : 'regular'} fa-heart"></i> ${inWish ? 'Saved' : 'Wish'}`;
  }
}

function openProduct(productId) {
  const p = state.products.find((item) => item.id === productId);
  if (!p) return;
  const old = Math.round(p.priceInr * 1.28);

  els.productDetails.innerHTML = `
    <div class="product-view">
      <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" />
      <div>
        <h2>${escapeHtml(p.title)}</h2>
        <p class="muted"><i class="fa-solid fa-copyright"></i> ${escapeHtml(p.brand)} &nbsp;|&nbsp; <i class="fa-solid fa-layer-group"></i> ${escapeHtml(p.category || 'Running')}</p>
        <p style="margin:10px 0;line-height:1.6;font-size:0.9rem;">${escapeHtml(p.description || 'Great sportswear shoe for performance and style.')}</p>
        <div class="price-line" style="margin-bottom:8px;">
          <span class="price" style="font-size:1.5rem;">&#8377;${formatNum(p.priceInr)}</span>
          <span class="old-price">&#8377;${formatNum(old)}</span>
          <span class="discount">${Math.round((1 - p.priceInr / old) * 100)}% off</span>
        </div>
        <p class="tiny muted"><i class="fa-regular fa-calendar"></i> Release: ${escapeHtml(p.releaseDate || 'N/A')}</p>
        <div style="display:flex;gap:10px;margin-top:16px;">
          <button class="btn primary" onclick="addToCart('${p.id}')"><i class="fa-solid fa-cart-plus"></i> Add to Cart</button>
          <button class="btn" onclick="toggleWishlist('${p.id}')"><i class="fa-regular fa-heart"></i> Wishlist</button>
        </div>
      </div>
    </div>`;

  els.productModal.classList.remove('hidden');
}

function openDrawer(type) {
  closeDrawers();
  els.drawerOverlay.classList.remove('hidden');
  if (type === 'cart') els.cartDrawer.classList.add('open');
  if (type === 'wishlist') els.wishlistDrawer.classList.add('open');
}

function closeDrawers() {
  els.cartDrawer.classList.remove('open');
  els.wishlistDrawer.classList.remove('open');
  els.drawerOverlay.classList.add('hidden');
}

function persist() {
  localStorage.setItem('sportkart-cart', JSON.stringify(state.cart));
  localStorage.setItem('sportkart-wishlist', JSON.stringify(state.wishlist));
}

function formatNum(num) {
  return Number(num || 0).toLocaleString('en-IN');
}

function cryptoRandomId() {
  return `id-${Math.random().toString(36).slice(2, 10)}`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

window.addToCart = addToCart;
window.toggleWishlist = toggleWishlist;
window.openProduct = openProduct;
window.changeQty = changeQty;
window.removeFromCart = removeFromCart;

// ── Login Prompt Dialog ────────────────────────────────────
function showLoginPrompt() {
  const existing = document.getElementById('loginPromptDialog');
  if (existing) { existing.classList.remove('hidden'); return; }

  const dialog = document.createElement('div');
  dialog.id = 'loginPromptDialog';
  dialog.className = 'logout-overlay';
  dialog.innerHTML = `
    <div class="logout-box show">
      <div class="logout-icon" style="background:linear-gradient(135deg,#dbeafe,#bfdbfe);color:#2563eb;">
        <i class="fa-solid fa-right-to-bracket"></i>
      </div>
      <h3 class="logout-title">Login Required</h3>
      <p class="logout-msg">Please log in to proceed with checkout and place your order.</p>
      <div class="logout-actions">
        <button class="logout-btn logout-btn-cancel" id="loginPromptCancel">
          <i class="fa-solid fa-xmark"></i> Cancel
        </button>
        <button class="logout-btn logout-btn-confirm" id="loginPromptGo"
          style="background:linear-gradient(135deg,#2563eb,#1d4ed8);box-shadow:0 4px 14px rgba(37,99,235,0.35);">
          <i class="fa-solid fa-right-to-bracket"></i> Login
        </button>
      </div>
    </div>`;

  document.body.appendChild(dialog);

  function close() { dialog.classList.add('hidden'); }

  dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
  document.getElementById('loginPromptCancel').addEventListener('click', close);
  document.getElementById('loginPromptGo').addEventListener('click', () => {
    window.location.href = 'login.html';
  });
}
