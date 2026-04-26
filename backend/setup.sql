-- ============================================================
-- SportKart Database Setup
-- Run this file once in phpMyAdmin or MySQL CLI:
--   mysql -u root -p < setup.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS sportkart
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE sportkart;

-- ── Users table ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100)        NOT NULL,
    email       VARCHAR(150)        UNIQUE DEFAULT NULL,
    phone       VARCHAR(15)         UNIQUE DEFAULT NULL,
    password    VARCHAR(255)        NOT NULL,          -- bcrypt hash
    created_at  TIMESTAMP           DEFAULT CURRENT_TIMESTAMP,
    updated_at  TIMESTAMP           DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    -- at least one of email or phone must be set
    CONSTRAINT chk_contact CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

-- ── Sessions table ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS sessions (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT          NOT NULL,
    token       VARCHAR(64)  NOT NULL UNIQUE,
    expires_at  DATETIME     NOT NULL,
    created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ── Cart table ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cart (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT          NOT NULL,
    product_id  VARCHAR(50)  NOT NULL,
    title       VARCHAR(255) NOT NULL,
    brand       VARCHAR(100) NOT NULL,
    category    VARCHAR(100) NOT NULL,
    price_inr   INT          NOT NULL,
    image       TEXT         NOT NULL,
    qty         INT          NOT NULL DEFAULT 1,
    added_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_product (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ── Wishlist table ───────────────────────────────────────────
CREATE TABLE IF NOT EXISTS wishlist (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    user_id     INT          NOT NULL,
    product_id  VARCHAR(50)  NOT NULL,
    title       VARCHAR(255) NOT NULL,
    brand       VARCHAR(100) NOT NULL,
    category    VARCHAR(100) NOT NULL,
    price_inr   INT          NOT NULL,
    image       TEXT         NOT NULL,
    added_at    TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_product (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ── Orders table ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS orders (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    user_id      INT          NOT NULL,
    order_id     VARCHAR(20)  NOT NULL UNIQUE,
    name         VARCHAR(100) NOT NULL,
    phone        VARCHAR(15)  NOT NULL,
    address      TEXT         NOT NULL,
    city         VARCHAR(100) NOT NULL,
    state        VARCHAR(100) NOT NULL,
    pincode      VARCHAR(10)  NOT NULL,
    payment_mode VARCHAR(50)  NOT NULL,
    total_amount INT          NOT NULL,
    status       ENUM('pending','confirmed','shipped','delivered','cancelled')
                              DEFAULT 'pending',
    created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- ── Order items table ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS order_items (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    order_id    VARCHAR(20)  NOT NULL,
    product_id  VARCHAR(50)  NOT NULL,
    title       VARCHAR(255) NOT NULL,
    brand       VARCHAR(100) NOT NULL,
    price_inr   INT          NOT NULL,
    qty         INT          NOT NULL,
    image       TEXT         NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(order_id) ON DELETE CASCADE
);
