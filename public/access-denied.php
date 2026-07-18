<?php
require_once __DIR__ . '/../backend/auth.php';
?>
<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Acesso Negado</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            display: flex;
            align-items: center;
            justify-content: center;
            min-height: 100vh;
            padding: 20px;
        }

        .container {
            background: white;
            border-radius: 12px;
            box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
            padding: 40px;
            max-width: 400px;
            width: 100%;
            text-align: center;
        }

        .icon {
            font-size: 48px;
            margin-bottom: 20px;
        }

        h1 {
            color: #c33;
            margin-bottom: 10px;
            font-size: 24px;
        }

        p {
            color: #666;
            margin-bottom: 30px;
            font-size: 14px;
            line-height: 1.6;
        }

        .button-group {
            display: flex;
            gap: 10px;
            margin-bottom: 20px;
        }

        a {
            flex: 1;
            padding: 12px;
            border-radius: 6px;
            text-decoration: none;
            font-weight: 600;
            font-size: 14px;
            transition: all 0.3s;
        }

        .btn-primary {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            color: white;
        }

        .btn-primary:hover {
            transform: translateY(-2px);
            box-shadow: 0 5px 20px rgba(102, 126, 234, 0.4);
        }

        .btn-secondary {
            background: #eee;
            color: #666;
        }

        .btn-secondary:hover {
            background: #ddd;
        }

        .info {
            background: #f5f5f5;
            border-left: 4px solid #667eea;
            padding: 15px;
            border-radius: 4px;
            font-size: 13px;
            color: #555;
            margin-top: 20px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="icon">🔒</div>
        <h1>Acesso Negado</h1>
        
        <?php if (is_logged_in()): ?>
            <p>Sua conta não tem permissão para acessar esta página. Você está logado como <strong><?= htmlspecialchars(get_user()['username']) ?></strong> com o perfil <strong><?= htmlspecialchars(strtoupper(get_role())) ?></strong>.</p>
            <div class="button-group">
                <?php if (get_role() === 'admin'): ?>
                    <a href="admin.php" class="btn-primary">Ir para Administrador</a>
                <?php else: ?>
                    <a href="funcionario.php" class="btn-primary">Ir para Atendimento</a>
                <?php endif; ?>
                <a href="logout.php" class="btn-secondary">Sair</a>
            </div>
        <?php else: ?>
            <p>Você precisa fazer login para acessar esta página.</p>
            <div class="button-group">
                <a href="login.php" class="btn-primary">Fazer Login</a>
            </div>
        <?php endif; ?>

        <div class="info">
            Se você acredita que isto é um erro, contate o administrador.
        </div>
    </div>
</body>
</html>
