<?php
require_once 'config.php';
require_once 'auth.php';

$db     = getDB();
$user   = requireAuth($db);
$userId = $user['id'];
$method = $_SERVER['REQUEST_METHOD'];

match ($method) {
    'GET'  => getWishlist($db, $userId),
    'POST' => toggleWishlist($db, $userId),
    default => respond(false, 'Method not allowed.')
};

// GET wishlist
function getWishlist(mysqli $db, int $userId): void {
    $stmt = $db->prepare(
        'SELECT product_id, title, brand, category, price_inr, image
         FROM wishlist WHERE user_id = ? ORDER BY added_at DESC'
    );
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $items = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    respond(true, 'OK', ['wishlist' => $items]);
}

// TOGGLE wishlist item (add if not exists, remove if exists)
function toggleWishlist(mysqli $db, int $userId): void {
    $body      = getBody();
    $productId = $body['product_id'] ?? '';

    if (!$productId) respond(false, 'Product ID required.');

    // Check if already in wishlist
    $stmt = $db->prepare('SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?');
    $stmt->bind_param('is', $userId, $productId);
    $stmt->execute();

    if ($stmt->get_result()->num_rows > 0) {
        // Remove
        $del = $db->prepare('DELETE FROM wishlist WHERE user_id = ? AND product_id = ?');
        $del->bind_param('is', $userId, $productId);
        $del->execute();
        respond(true, 'Removed from wishlist.', ['action' => 'removed']);
    } else {
        // Add
        $title    = $body['title']    ?? '';
        $brand    = $body['brand']    ?? '';
        $category = $body['category'] ?? '';
        $priceInr = (int)($body['price_inr'] ?? 0);
        $image    = $body['image']    ?? '';

        // i=userId, s=productId, s=title, s=brand, s=category, i=priceInr, s=image
        $ins = $db->prepare(
            'INSERT INTO wishlist (user_id, product_id, title, brand, category, price_inr, image)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $ins->bind_param('issssis', $userId, $productId, $title, $brand, $category, $priceInr, $image);
        $ins->execute();
        respond(true, 'Added to wishlist.', ['action' => 'added']);
    }
}
