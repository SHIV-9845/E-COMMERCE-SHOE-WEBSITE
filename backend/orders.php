<?php
require_once 'config.php';
require_once 'auth.php';

$db     = getDB();
$user   = requireAuth($db);
$userId = $user['id'];
$method = $_SERVER['REQUEST_METHOD'];

match ($method) {
    'GET'    => getOrders($db, $userId),
    'POST'   => placeOrder($db, $userId),
    'PATCH'  => cancelOrder($db, $userId),
    default  => respond(false, 'Method not allowed.')
};

// ── GET order history ─────────────────────────────────────────
function getOrders(mysqli $db, int $userId): void {
    $stmt = $db->prepare(
        'SELECT o.order_id, o.name, o.phone, o.address, o.city, o.state,
                o.pincode, o.payment_mode, o.total_amount, o.status, o.created_at
         FROM orders o
         WHERE o.user_id = ?
         ORDER BY o.created_at DESC'
    );
    $stmt->bind_param('i', $userId);
    $stmt->execute();
    $orders = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);

    // Attach items to each order
    foreach ($orders as &$order) {
        $s = $db->prepare(
            'SELECT product_id, title, brand, price_inr, qty, image
             FROM order_items WHERE order_id = ?'
        );
        $s->bind_param('s', $order['order_id']);
        $s->execute();
        $order['items'] = $s->get_result()->fetch_all(MYSQLI_ASSOC);
    }

    respond(true, 'OK', ['orders' => $orders]);
}

// ── PLACE order ───────────────────────────────────────────────
function placeOrder(mysqli $db, int $userId): void {
    $body = getBody();

    $name        = trim($body['name']         ?? '');
    $phone       = trim($body['phone']        ?? '');
    $address     = trim($body['address']      ?? '');
    $city        = trim($body['city']         ?? '');
    $state       = trim($body['state']        ?? '');
    $pincode     = trim($body['pincode']      ?? '');
    $paymentMode = trim($body['payment_mode'] ?? '');
    $items       = $body['items']             ?? [];

    if (!$name || !$phone || !$address || !$city || !$state || !$pincode || !$paymentMode)
        respond(false, 'All delivery fields are required.');

    if (empty($items))
        respond(false, 'Cart is empty.');

    // Calculate total
    $total = 0;
    foreach ($items as $item) {
        $total += (int)($item['price_inr'] ?? 0) * (int)($item['qty'] ?? 1);
    }

    $orderId = 'SK' . strtoupper(bin2hex(random_bytes(4)));

    $db->begin_transaction();

    try {
        // Insert order
        $stmt = $db->prepare(
            'INSERT INTO orders
             (user_id, order_id, name, phone, address, city, state, pincode, payment_mode, total_amount)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->bind_param(
            'issssssssi',
            $userId, $orderId, $name, $phone, $address, $city, $state, $pincode, $paymentMode, $total
        );
        $stmt->execute();

        // Insert order items
        $ins = $db->prepare(
            'INSERT INTO order_items (order_id, product_id, title, brand, price_inr, qty, image)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        foreach ($items as $item) {
            $pid   = $item['product_id'] ?? '';
            $title = $item['title']      ?? '';
            $brand = $item['brand']      ?? '';
            $price = (int)($item['price_inr'] ?? 0);
            $qty   = (int)($item['qty']   ?? 1);
            $img   = $item['image']      ?? '';
            $ins->bind_param('ssssiis', $orderId, $pid, $title, $brand, $price, $qty, $img);
            $ins->execute();
        }

        // Clear user's cart after order
        $del = $db->prepare('DELETE FROM cart WHERE user_id = ?');
        $del->bind_param('i', $userId);
        $del->execute();

        $db->commit();
        respond(true, 'Order placed successfully!', [
            'order_id'     => $orderId,
            'total_amount' => $total
        ]);

    } catch (Exception $e) {
        $db->rollback();
        respond(false, 'Order failed. Please try again.');
    }
}

// ── CANCEL order ──────────────────────────────────────────────
function cancelOrder(mysqli $db, int $userId): void {
    $body    = getBody();
    $orderId = trim($body['order_id'] ?? '');

    if (!$orderId) respond(false, 'Order ID required.');

    // Verify order belongs to this user and is cancellable
    $stmt = $db->prepare(
        'SELECT status FROM orders WHERE order_id = ? AND user_id = ?'
    );
    $stmt->bind_param('si', $orderId, $userId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();

    if (!$row)
        respond(false, 'Order not found.');

    if (!in_array($row['status'], ['pending', 'confirmed']))
        respond(false, 'This order cannot be cancelled (already ' . $row['status'] . ').');

    $upd = $db->prepare(
        'UPDATE orders SET status = ? WHERE order_id = ? AND user_id = ?'
    );
    $status = 'cancelled';
    $upd->bind_param('ssi', $status, $orderId, $userId);
    $upd->execute();

    respond(true, 'Order cancelled successfully.');
}
