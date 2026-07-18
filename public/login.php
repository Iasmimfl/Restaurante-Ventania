<?php
require_once __DIR__ . '/../backend/auth.php';

$error_message = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $username = filter_input(INPUT_POST, 'username', FILTER_DEFAULT);
    $password = filter_input(INPUT_POST, 'password', FILTER_DEFAULT);

    if (!empty($username) && !empty($password)) {
        if (login($username, $password)) {
            $role = get_role();
            if ($role === 'admin') {
                header('Location: admin.php');
            } else {
                header('Location: funcionario.php');
            }
            exit;
        } else {
            $error_message = 'Usuário ou senha inválidos.';
        }
    } else {
        $error_message = 'Preencha todos os campos.';
    }
}
?>
<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Login</title>
    <link rel="stylesheet" href="assets/css/login.css">
</head>
<body>
    <div class="login-container">
        <div class="logo-container">
            <img src="../Imagens/logo.jpg" alt="Logo Restaurante">
        </div>
        <h1>Login</h1>

        <?php if (!empty($error_message)): ?>
            <div class="error"><?php echo htmlspecialchars($error_message, ENT_QUOTES, 'UTF-8'); ?></div>
        <?php endif; ?>

        <form method="POST" action="">
            <div class="form-group">
                <label for="username">Usuário</label>
                <input type="text" id="username" name="username" required autofocus>
            </div>

            <div class="form-group">
                <label for="password">Senha</label>
                <input type="password" id="password" name="password" required>
            </div>

            <button type="submit">Entrar</button>
        </form>
    </div>
</body>
</html>