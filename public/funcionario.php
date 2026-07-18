<?php
require_once __DIR__ . '/../backend/auth.php';
require_once __DIR__ . '/../backend/config.php';

require_role('funcionario');
$user = get_user();
$appJsVersion = filemtime(__DIR__ . '/assets/js/app.js');
$staffJsVersion = filemtime(__DIR__ . '/assets/js/funcionario.js');
?>
<!doctype html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Atendimento - <?= APP_NAME ?></title>
    <link rel="stylesheet" href="assets/css/funcionario.css">
</head>
<body data-page="staff" data-staff-id="<?= htmlspecialchars((string)($user['id_funcionario'] ?? '')) ?>">

    <header class="top-navbar">
        <div class="brand-logo-area">
            <img src="../Imagens/logo.jpg" alt="Logo Restaurante">
            <h1>Atendimento</h1>
        </div>

        <nav class="nav-links">
            <a href="#" class="tab active" data-target="new-order">Novo Pedido</a>
            <a href="#" class="tab" data-target="tables">Mesas</a>
            <a href="#" class="tab" data-target="stock">Estoque</a>
            <a href="#" class="tab" data-target="clients">Clientes</a>
            <a href="logout.php" class="logout-btn">Sair</a>
        </nav>
    </header>

    <main class="layout">
        <div class="topbar">
            <div class="title-container">
                <h2>Painel de Atendimento</h2>
                <p>Gerenciamento de pedidos e mesas em tempo real</p>
            </div>
        </div>

        <section id="new-order" class="tab-panel active">
            <div class="empty-state">
                <p>Carregando gerenciador de pedidos...</p>
            </div>
        </section>

        <section id="tables" class="tab-panel">
            <div class="empty-state">
                <p>Carregando mapa de mesas...</p>
            </div>
        </section>

        <section id="stock" class="tab-panel">
            <div class="empty-state">
                <p>Carregando dados do estoque...</p>
            </div>
        </section>

        <section id="clients" class="tab-panel">
            <div class="empty-state">
                <p>Carregando lista de clientes...</p>
            </div>
        </section>

        <section id="search" class="tab-panel">
            <div class="empty-state">
                <p>Carregando pesquisa de clientes...</p>
            </div>
        </section>
    </main>

    <div id="payment-modal" class="modal-backdrop" style="display: none;">
        <div class="modal-content">
            <div class="modal-header">
                <h3> Confirmar Pagamento</h3>
                <button type="button" class="close-modal-btn" onclick="closePaymentModal()">✕</button>
            </div>
            <div class="modal-body">
                <div class="payment-total-box">
                    <span>Total a Pagar:</span>
                    <strong id="modal-total-value">R$ 0,00</strong>
                </div>
                
                <div style="margin-top: 20px;">
                    <label for="payment-method" style="display:block; margin-bottom:8px; font-weight:600;">Forma de Pagamento</label>
                    <select id="payment-method">
                        <option value="dinheiro">Dinheiro</option>
                        <option value="cartao_credito">Cartão de Crédito</option>
                        <option value="cartao_debito">Cartão de Débito</option>
                        <option value="pix">Pix</option>
                    </select>
                </div>
            </div>
            <div class="modal-footer" style="display:flex; gap:10px; margin-top:24px;">
                <button type="button" class="warning" style="flex:1;" onclick="processPaymentSubmit()">✓ Confirmar Pagamento</button>
                <button type="button" class="secondary" style="background:#64748b;" onclick="closePaymentModal()">Cancelar</button>
            </div>
        </div>
    </div>

    <div id="toast" class="toast"></div>

    <script src="assets/js/app.js?v=<?= $appJsVersion ?>"></script>
    <script src="assets/js/funcionario.js?v=<?= $staffJsVersion ?>"></script>
</body>
</html>
