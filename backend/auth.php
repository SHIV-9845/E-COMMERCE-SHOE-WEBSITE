<?php
require_once 'config.php';

// ── Only run action handler if this file is called directly ──
if (basename($_SERVER['SCRIPT_FILENAME']) === 'auth.php') {
    $action = $_GET['action'] ?? '';
    match ($action) {
        'signup'  => handleSignup(),
        'login'   => handleLogin(),
        'logout'  => handleLogout(),
        'me'      => handleMe(),
        default   => respond(false, 'Unknown action.')
    };
}

// ── SIGNUP ────────────────────────────────────────────────────
function handleSignup(): void {
    $body = getBody();

    $name     = trim($body['name']     ?? '');
    $email    = trim($body['email']    ?? '') ?: null;
    $phone    = trim($body['phone']    ?? '') ?: null;
    $password = $body['password']      ?? '';

    // Validation
    if (strlen($name) < 2)
        respond(false, 'Name must be at least 2 characters.');

    if (!$email && !$phone)
        respond(false, 'Email or mobile number is required.');

    if ($email && !filter_var($email, FILTER_VALIDATE_EMAIL))
        respond(false, 'Invalid email address.');

    if ($phone && !preg_match('/^[6-9]\d{9}$/', $phone))
        respond(false, 'Invalid Indian mobile number.');

    if (strlen($password) < 6)
        respond(false, 'Password must be at least 6 characters.');

    $db   = getDB();
    $hash = password_hash($password, PASSWORD_BCRYPT);

    // Check duplicate
    if ($email) {
        $stmt = $db->prepare('SELECT id FROM users WHERE email = ?');
        $stmt->bind_param('s', $email);
        $stmt->execute();
        if ($stmt->get_result()->num_rows > 0)
            respond(false, 'This email is already registered.');
    }

    if ($phone) {
        $stmt = $db->prepare('SELECT id FROM users WHERE phone = ?');
        $stmt->bind_param('s', $phone);
        $stmt->execute();
        if ($stmt->get_result()->num_rows > 0)
            respond(false, 'This mobile number is already registered.');
    }

    $stmt = $db->prepare(
        'INSERT INTO users (name, email, phone, password) VALUES (?, ?, ?, ?)'
    );
    $stmt->bind_param('ssss', $name, $email, $phone, $hash);

    if (!$stmt->execute())
        respond(false, 'Registration failed. Please try again.');

    $userId = $db->insert_id;
    $token  = createSession($db, $userId);

    respond(true, 'Account created successfully!', [
        'token' => $token,
        'user'  => ['id' => $userId, 'name' => $name, 'email' => $email, 'phone' => $phone]
    ]);
}

// ── LOGIN ─────────────────────────────────────────────────────
function handleLogin(): void {
    $body = getBody();

    $email    = trim($body['email']    ?? '') ?: null;
    $phone    = trim($body['phone']    ?? '') ?: null;
    $password = $body['password']      ?? '';

    if (!$email && !$phone)
        respond(false, 'Email or mobile number is required.');

    if (!$password)
        respond(false, 'Password is required.');

    $db = getDB();

    if ($email) {
        $stmt = $db->prepare('SELECT id, name, email, phone, password FROM users WHERE email = ?');
        $stmt->bind_param('s', $email);
    } else {
        $stmt = $db->prepare('SELECT id, name, email, phone, password FROM users WHERE phone = ?');
        $stmt->bind_param('s', $phone);
    }

    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();

    if (!$user || !password_verify($password, $user['password']))
        respond(false, 'Invalid credentials. Please check your email/phone and password.');

    $token = createSession($db, $user['id']);

    // Clean up expired sessions for this user
    $clean = $db->prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < NOW()');
    $clean->bind_param('i', $user['id']);
    $clean->execute();

    respond(true, 'Login successful!', [
        'token' => $token,
        'user'  => [
            'id'    => $user['id'],
            'name'  => $user['name'],
            'email' => $user['email'],
            'phone' => $user['phone']
        ]
    ]);
}

// ── LOGOUT ────────────────────────────────────────────────────
function handleLogout(): void {
    $token = getBearerToken();
    if (!$token) respond(false, 'No token provided.');

    $db   = getDB();
    $stmt = $db->prepare('DELETE FROM sessions WHERE token = ?');
    $stmt->bind_param('s', $token);
    $stmt->execute();

    respond(true, 'Logged out successfully.');
}

// ── ME (get current user) ─────────────────────────────────────
function handleMe(): void {
    $db   = getDB();
    $user = requireAuth($db);
    respond(true, 'OK', ['user' => $user]);
}

// ── Helpers ───────────────────────────────────────────────────
function createSession(mysqli $db, int $userId): string {
    $token     = bin2hex(random_bytes(32));
    $expiresAt = date('Y-m-d H:i:s', strtotime('+30 days'));

    $stmt = $db->prepare(
        'INSERT INTO sessions (user_id, token, expires_at) VALUES (?, ?, ?)'
    );
    $stmt->bind_param('iss', $userId, $token, $expiresAt);
    $stmt->execute();

    return $token;
}

function getBearerToken(): ?string {
    // Try all possible locations Apache/XAMPP pe header store karta hai
    $header = $_SERVER['HTTP_AUTHORIZATION']
           ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
           ?? '';

    // Agar dono empty hain toh getallheaders() try karo
    if (!$header && function_exists('getallheaders')) {
        $all = getallheaders();
        // Case-insensitive search
        foreach ($all as $key => $val) {
            if (strtolower($key) === 'authorization') {
                $header = $val;
                break;
            }
        }
    }

    if ($header && preg_match('/Bearer\s+(.+)/i', $header, $m)) {
        return trim($m[1]);
    }

    return null;
}

function requireAuth(mysqli $db): array {
    $token = getBearerToken();
    if (!$token) {
        http_response_code(401);
        respond(false, 'Authentication required.');
    }

    $stmt = $db->prepare(
        'SELECT u.id, u.name, u.email, u.phone
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token = ? AND s.expires_at > NOW()'
    );
    $stmt->bind_param('s', $token);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();

    if (!$user) {
        http_response_code(401);
        respond(false, 'Session expired. Please login again.');
    }

    return $user;
}
