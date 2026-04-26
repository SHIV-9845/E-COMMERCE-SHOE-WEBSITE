<?php
// ── Database Configuration ─────────────────────────────────
define('DB_HOST', 'localhost');
define('DB_USER', 'root');        // apna MySQL username
define('DB_PASS', '');            // apna MySQL password
define('DB_NAME', 'sportkart');

// ── CORS Headers (allow frontend to call API) ──────────────
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Content-Type: application/json; charset=UTF-8');

// Preflight request handle karo
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

// ── DB Connection ──────────────────────────────────────────
function getDB(): mysqli {
    $conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
    if ($conn->connect_error) {
        http_response_code(500);
        echo json_encode(['success' => false, 'message' => 'Database connection failed.']);
        exit();
    }
    $conn->set_charset('utf8mb4');
    return $conn;
}

// ── JSON response helper ───────────────────────────────────
function respond(bool $success, string $message, array $data = []): void {
    echo json_encode(array_merge(
        ['success' => $success, 'message' => $message],
        $data
    ));
    exit();
}

// ── Get JSON body ──────────────────────────────────────────
function getBody(): array {
    $raw = file_get_contents('php://input');
    return json_decode($raw, true) ?? [];
}
