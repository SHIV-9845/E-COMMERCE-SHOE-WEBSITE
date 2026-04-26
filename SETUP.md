# SportKart — PHP + MySQL Backend Setup Guide

## Requirements
- PHP 8.0+
- MySQL 5.7+ / MariaDB 10.4+
- XAMPP / WAMP / Laragon (local) ya koi bhi web server

---

## Step 1 — XAMPP Install & Start

1. [XAMPP download karo](https://www.apachefriends.org/)
2. Install karo aur open karo XAMPP Control Panel
3. **Apache** aur **MySQL** dono Start karo

---

## Step 2 — Project folder rakho

```
C:/xampp/htdocs/sportkart/    ← poora E-COMMERCE-SHOE-WEBSITE folder yahan rakho
```

Browser mein open karo:
```
http://localhost/sportkart/index.html
```

---

## Step 3 — Database banao

### Option A — phpMyAdmin (easy)
1. Browser mein jao: `http://localhost/phpmyadmin`
2. Left panel mein **New** click karo
3. Database name: `sportkart` → **Create**
4. Upar **Import** tab click karo
5. **Choose File** → `backend/setup.sql` select karo
6. **Go** click karo — sab tables ban jayenge

### Option B — MySQL CLI
```bash
mysql -u root -p < C:/xampp/htdocs/sportkart/backend/setup.sql
```

---

## Step 4 — config.php update karo

`backend/config.php` file kholo aur apni details daalo:

```php
define('DB_HOST', 'localhost');   // usually localhost
define('DB_USER', 'root');        // apna MySQL username
define('DB_PASS', '');            // apna MySQL password (XAMPP mein default blank)
define('DB_NAME', 'sportkart');   // database name
```

---

## Step 5 — Frontend ko API se connect karo

`index.html` mein `script.js` se pehle `api.js` add karo:

```html
<script src="api.js"></script>
<script src="script.js"></script>
```

`login.html` aur `signup.html` mein bhi `api.js` add karo:

```html
<script src="api.js"></script>
```

---

## Step 6 — Login/Signup forms ko API se connect karo

`login.html` mein email form submit handler update karo:

```javascript
document.getElementById('loginEmailForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const pass  = document.getElementById('loginPassword').value;

  const btn = this.querySelector('.auth-btn');
  btn.classList.add('loading');

  const res = await AuthAPI.login({ email, password: pass });
  btn.classList.remove('loading');

  if (res.success) {
    showToast('Login successful! Redirecting...');
    setTimeout(() => window.location.href = 'index.html', 1000);
  } else {
    showToast(res.message, true);
  }
});
```

`signup.html` mein:

```javascript
const res = await AuthAPI.signup({ name, email, password });
```

---

## Step 7 — Cart/Wishlist sync (optional)

`script.js` mein `addToCart` function mein API call add karo:

```javascript
async function addToCart(productId) {
  const product = state.products.find(p => p.id === productId);
  if (!product) return;

  // Local state update (instant UI)
  const existing = state.cart.find(c => c.id === productId);
  if (existing) existing.qty += 1;
  else state.cart.push({ ...product, qty: 1 });
  persist(); renderCart(); renderCounts();

  // Sync to DB if logged in
  if (Auth.isLoggedIn()) {
    await CartAPI.add({
      product_id: product.id,
      title:      product.title,
      brand:      product.brand,
      category:   product.category,
      price_inr:  product.priceInr,
      image:      product.image,
    });
  }
}
```

---

## API Endpoints Reference

| Endpoint | Method | Description |
|---|---|---|
| `backend/auth.php?action=signup` | POST | Register new user |
| `backend/auth.php?action=login`  | POST | Login user |
| `backend/auth.php?action=logout` | POST | Logout (delete session) |
| `backend/auth.php?action=me`     | GET  | Get current user info |
| `backend/cart.php`               | GET  | Get user's cart |
| `backend/cart.php`               | POST | Add item to cart |
| `backend/cart.php`               | PUT  | Update item qty |
| `backend/cart.php?product_id=X`  | DELETE | Remove item |
| `backend/wishlist.php`           | GET  | Get wishlist |
| `backend/wishlist.php`           | POST | Toggle wishlist item |
| `backend/orders.php`             | GET  | Get order history |
| `backend/orders.php`             | POST | Place new order |

---

## Folder Structure

```
sportkart/
├── index.html
├── login.html
├── signup.html
├── style.css
├── auth.css
├── script.js
├── api.js              ← Frontend API connector
└── backend/
    ├── config.php      ← DB credentials yahan daalo
    ├── auth.php        ← Login / Signup / Logout
    ├── cart.php        ← Cart CRUD
    ├── wishlist.php    ← Wishlist toggle
    ├── orders.php      ← Place & view orders
    └── setup.sql       ← Database tables (ek baar run karo)
```
