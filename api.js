// ============================================================
// SportKart — Frontend API Connector
// Ye file frontend (script.js) ko PHP backend se connect karti hai
// ============================================================

const API_BASE = '/Sportkart/E-COMMERCE-SHOE-WEBSITE/backend';

// ── Token helpers ─────────────────────────────────────────────
const Auth = {
  getToken: ()      => localStorage.getItem('sportkart-token'),
  setToken: (t)     => localStorage.setItem('sportkart-token', t),
  removeToken: ()   => localStorage.removeItem('sportkart-token'),
  getUser: ()       => JSON.parse(localStorage.getItem('sportkart-user') || 'null'),
  setUser: (u)      => localStorage.setItem('sportkart-user', JSON.stringify(u)),
  removeUser: ()    => localStorage.removeItem('sportkart-user'),
  isLoggedIn: ()    => !!localStorage.getItem('sportkart-token'),
};

// ── Base fetch wrapper ────────────────────────────────────────
async function apiFetch(url, options = {}) {
  const token = Auth.getToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetch(url, { ...options, headers });
  return res.json();
}

// ── AUTH API ──────────────────────────────────────────────────
const AuthAPI = {

  async signup(data) {
    // data: { name, email?, phone?, password }
    const res = await apiFetch(`${API_BASE}/auth.php?action=signup`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.success) {
      Auth.setToken(res.token);
      Auth.setUser(res.user);
    }
    return res;
  },

  async login(data) {
    // data: { email?, phone?, password }
    const res = await apiFetch(`${API_BASE}/auth.php?action=login`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (res.success) {
      Auth.setToken(res.token);
      Auth.setUser(res.user);
    }
    return res;
  },

  async logout() {
    await apiFetch(`${API_BASE}/auth.php?action=logout`, { method: 'POST' });
    Auth.removeToken();
    Auth.removeUser();
  },
};

// ── CART API ──────────────────────────────────────────────────
const CartAPI = {

  async get() {
    return apiFetch(`${API_BASE}/cart.php`);
  },

  async add(product) {
    // product: { product_id, title, brand, category, price_inr, image }
    return apiFetch(`${API_BASE}/cart.php`, {
      method: 'POST',
      body: JSON.stringify(product),
    });
  },

  async updateQty(productId, qty) {
    return apiFetch(`${API_BASE}/cart.php`, {
      method: 'PUT',
      body: JSON.stringify({ product_id: productId, qty }),
    });
  },

  async remove(productId) {
    return apiFetch(`${API_BASE}/cart.php?product_id=${encodeURIComponent(productId)}`, {
      method: 'DELETE',
    });
  },
};

// ── WISHLIST API ──────────────────────────────────────────────
const WishlistAPI = {

  async get() {
    return apiFetch(`${API_BASE}/wishlist.php`);
  },

  async toggle(product) {
    // product: { product_id, title, brand, category, price_inr, image }
    return apiFetch(`${API_BASE}/wishlist.php`, {
      method: 'POST',
      body: JSON.stringify(product),
    });
  },
};

// ── ORDERS API ────────────────────────────────────────────────
const OrdersAPI = {

  async getHistory() {
    return apiFetch(`${API_BASE}/orders.php`);
  },

  async place(orderData) {
    return apiFetch(`${API_BASE}/orders.php`, {
      method: 'POST',
      body: JSON.stringify(orderData),
    });
  },

  async cancel(orderId) {
    return apiFetch(`${API_BASE}/orders.php`, {
      method: 'PATCH',
      body: JSON.stringify({ order_id: orderId }),
    });
  },
};
