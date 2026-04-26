<?php
require_once 'config.php';
require_once 'auth.php';

$db     = getDB();
$user   = requireAuth($db);
$userId = $user['id'];
$method = $_SERVER['REQUEST_METHOD'];

match ($method) {
    'GET'    => getCart($db, $userId),
    'POST'   => addToCart($db, $userId),
    'PUT'    => updateQty($db, $userId),
    'DELETE' => removeFromCart($db, $userId),
    default  => respond(false, 'Method not allowed.')
};

function getCart(mysqli $db, int $userId): void {
    $stmt = $db->prepare(
        'SELECT product_id, title, brand, category, price_inr, image, qty
         FROM cart WHERE user_id = ? ORDER BY added_at DESC'
    );
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    respond(true, 'OK', ['cart' => $items]);
}

function addToCart(mysqli $db, int $userId): void {
    $body      = getBody();
    $productId = $body['product_id'] ?? '';
    $title     = $body['title']      ?? '';
    $brand     = $body['brand']      ?? '';
    $category  = $body['category']   ?? '';
    $priceInr  = (int)($body['price_inr'] ?? 0);
    $image     = $body['image']      ?? '';
    $qty       = (int)($body['qty']  ?? 1);

    if (!$productId || !$title || $priceInr <= 0)
        respond(false, 'Invalid product data.');

    // Types: i=userId, s=productId, s=title, s=brand, s=category, i=priceInr, s=image, i=qty
    $stmt = $db->prepare(
        'INSERT INTO cart (user_id, product_id, title, brand, category, price_inr, image, qty)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE qty = qty + 1'
    );
    $stmt->bind_param('issssisi', $userId, $productId, $title, $brand, $category, $priceInr, $image, $qty);

    if (!$stmt->execute())
        respond(false, 'Failed to add item to cart. Error: ' . $db->error);

    respond(true, 'Item added to cart.');
}

function updateQty(mysqli $db, int $userId): void {
    $body      = getBody();
    $productId = $body['product_id'] ?? '';
    $qty       = (int)($body['qty'] ?? 0);

    if (!$productId) respond(false, 'Product ID required.');

    if ($qty <= 0) {
        $stmt = $db->prepare('DELETE FROM cart WHERE user_id = ? AND product_id = ?');
        $stmt->bind_param('is', $userId, $productId);
    } else {
        $stmt = $db->prepare('UPDATE cart SET qty = ? WHERE user_id = ? AND product_id = ?');
        $stmt->bind_param('iis', $qty, $userId, $productId);
    }
    $stmt->execute();
    respond(true, 'Cart updated.');
}

function removeFromCart(mysqli $db, int $userId): void {
    $productId = $_GET['product_id'] ?? '';
    if (!$productId) respond(false, 'Product ID required.');

    $stmt = $db->prepare('DELETE FROM cart WHERE user_id = ? AND product_id = ?');
    $stmt->bind_param('is', $userId, $productId);
    $stmt->execute();
    respond(true, 'Item removed from cart.');
}
