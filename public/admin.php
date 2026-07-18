<?php
require_once __DIR__ . '/../backend/auth.php';
require_once __DIR__ . '/../backend/config.php';
require_role('admin');
$user = get_user();
?>
<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Administrador - <?= APP_NAME ?></title>
    <link rel="stylesheet" href="assets/css/styles.css">
    <link rel="stylesheet" href="assets/css/admin.css">
</head>
<body data-page="admin">
    <header class="top-navbar">
        <div class="brand-logo-area">
            <img src="../Imagens/logo.jpg" alt="Logo Restaurante">
            <h1>Administração</h1>
        </div>

        <nav class="nav-links">
            <a href="#" class="tab active" data-target="orders">Pedidos</a>
            <a href="#" class="tab" data-target="dishes">Pratos</a>
            <a href="#" class="tab" data-target="tables">Mesas</a>
            <a href="#" class="tab" data-target="employees">Funcionários</a>
            <a href="#" class="tab" data-target="clients">Clientes</a>
            <a href="#" class="tab" data-target="finance">Financeiro</a>
            <a href="#" class="tab" data-target="reports">Relatórios</a>
            <a href="logout.php" class="logout-btn">Sair</a>
        </nav>
    </header>

    <main class="layout">
        <div class="topbar">
            <div class="title-container">
                <h2>Painel Administrativo</h2>
                <p>Operação completa do restaurante &bull; <?= htmlspecialchars($user['username']) ?></p>
            </div>
        </div>

        <section class="metrics" id="dashboard"></section>

        <section id="orders" class="panel active"></section>
        <section id="dishes" class="panel"></section>
        <section id="tables" class="panel"></section>
        <section id="employees" class="panel"></section>
        <section id="clients" class="panel"></section>
        <section id="finance" class="panel"></section>
        <section id="reports" class="panel"></section>
    </main>
    <div id="toast" class="toast"></div>
    <!--
        Tenta carregar o Chart.js local primeiro (funciona offline).
        Se o arquivo local não existir (404), cai pro CDN como plano B.
        Para eliminar de vez a dependência de internet, baixe o arquivo:
        https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.5.0/chart.umd.min.js
        e salve em: public/assets/js/chart.umd.min.js
    -->
    <script
        src="assets/js/chart.umd.min.js"
        onerror="this.onerror=null;this.src='https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.5.0/chart.umd.min.js';"
    ></script>
    <script src="assets/js/app.js"></script>
    <script src="assets/js/admin.js"></script>
</body>
</html>

