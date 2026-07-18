<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/auth.php';

ob_start();
ini_set('display_errors', '0');
set_error_handler(static function (int $severity, string $message, string $file, int $line): bool {
    if (!(error_reporting() & $severity)) {
        return false;
    }
    throw new ErrorException($message, 0, $severity, $file, $line);
});

const ADMIN_ONLY_ACTIONS = [
    'save_employee', 'delete_employee',
    'save_expense', 'delete_expense',
    'finance', 'reports',
];

try {
    if (!is_logged_in()) {
        send_json(['ok' => false, 'message' => 'Sessão expirada ou não autenticada. Faça login novamente.'], 401);
    }

    $method = $_SERVER['REQUEST_METHOD'];
    $action = $_GET['action'] ?? '';
    $input = request_input();

    if (in_array($action, ADMIN_ONLY_ACTIONS, true) && get_role() !== 'admin') {
        send_json(['ok' => false, 'message' => 'Acesso restrito ao administrador.'], 403);
    }

    $result = route($method, $action, $input);
    send_json(['ok' => true, 'data' => $result]);
} catch (Throwable $e) {
    send_json(['ok' => false, 'message' => $e->getMessage()], 400);
}

function request_input(): array
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'GET') {
        return [];
    }

    $contentType = strtolower(trim((string)strtok($_SERVER['CONTENT_TYPE'] ?? '', ';')));
    $rawBody = file_get_contents('php://input');

    if ($contentType === 'application/json' || $contentType === 'text/json') {
        $decoded = json_decode($rawBody ?: '[]', true);
        if (!is_array($decoded)) {
            throw new RuntimeException('JSON invalido no corpo da requisicao.');
        }
        return $decoded;
    }

    if (!empty($_POST)) {
        return $_POST;
    }

    if ($rawBody === false || trim($rawBody) === '') {
        return [];
    }

    parse_str($rawBody, $parsed);
    return is_array($parsed) ? $parsed : [];
}

function send_json(array $payload, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');

    while (ob_get_level() > 0) {
        ob_end_clean();
    }

    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function route(string $method, string $action, array $input): mixed
{
    return match ($action) {
        'dashboard' => dashboard(),
        'orders' => orders(),
        'order' => order_details((int)($_GET['id'] ?? 0)),
        'save_order_status' => save_order_status($input),
        'delete_order' => delete_order((int)$input['id_pedido']),
        'create_order' => create_order($input),
        'add_order_item' => add_order_item_route($input),
        'remove_order_item' => remove_order_item((int)$input['id_item']),
        'finalize_order' => finalize_order($input),
        'clients' => list_clients(),
        'save_client' => save_client($input),
        'delete_client' => delete_row('cliente', 'id_cliente', (int)$input['id_cliente']),
        'client_history' => client_history((int)($_GET['id'] ?? 0)),
        'dishes' => list_dishes(),
        'save_dish' => save_dish($input),
        'delete_dish' => delete_row('prato', 'id_prato', (int)$input['id_prato']),
        'update_stock' => update_stock($input),
        'tables' => list_tables(),
        'save_table' => save_table($input),
        'delete_table' => delete_row('mesa', 'id_mesa', (int)$input['id_mesa']),
        'set_table_status' => set_table_status($input),
        'employees' => list_employees(),
        'save_employee' => save_employee($input),
        'delete_employee' => delete_row('funcionario', 'id_funcionario', (int)$input['id_funcionario']),
        'expenses' => list_expenses(),
        'save_expense' => save_expense($input),
        'delete_expense' => delete_row('despesa', 'id_despesa', (int)$input['id_despesa']),
        'finance' => finance($_GET['from'] ?? null, $_GET['to'] ?? null),
        'reports' => reports($_GET['from'] ?? null, $_GET['to'] ?? null),
        default => throw new RuntimeException('Ação inválida.'),
    };
}

function dashboard(): array
{
    $totals = fetch_one("
        SELECT
            (SELECT COUNT(*) FROM pedido) AS total_pedidos,
            (SELECT COUNT(*) FROM cliente) AS total_clientes,
            (SELECT COUNT(*) FROM funcionario) AS total_funcionarios,
            (SELECT COUNT(*) FROM mesa) AS total_mesas,
            -- Faturamento realizado: apenas pedidos efetivamente pagos
            COALESCE((SELECT SUM(ip.quantidade * p.preco_prato)
                FROM item_pedido ip
                JOIN prato p ON p.id_prato = ip.id_prato
                JOIN pedido pe ON pe.id_pedido = ip.id_pedido
                WHERE pe.status = 'pago'), 0) AS faturamento,
            -- A receber: pedidos em aberto que ainda não foram pagos nem cancelados
            COALESCE((SELECT SUM(ip.quantidade * p.preco_prato)
                FROM item_pedido ip
                JOIN prato p ON p.id_prato = ip.id_prato
                JOIN pedido pe ON pe.id_pedido = ip.id_pedido
                WHERE pe.status NOT IN ('pago', 'cancelado')), 0) AS a_receber,
            COALESCE((SELECT SUM(valor) FROM despesa), 0) AS despesas,
            -- Folha salarial mensal (custo recorrente com a equipe)
            COALESCE((SELECT SUM(salario) FROM funcionario), 0) AS folha_salarial
    ");

    $faturamento = (float)$totals['faturamento'];
    $despesas = (float)$totals['despesas'];
    $folha = (float)$totals['folha_salarial'];

    $totals['lucro'] = $faturamento - $despesas;
    $totals['lucro_liquido'] = $faturamento - $despesas - $folha;

    return $totals;
}

function orders(): array
{
    return fetch_all("
        SELECT pe.id_pedido, pe.data_pedido, pe.status, pe.id_cliente, pe.id_mesa, pe.id_funcionario,
               c.nome_cliente, m.numero_mesa, f.nome_funcionario,
               COALESCE(SUM(ip.quantidade * pr.preco_prato), 0) AS total
        FROM pedido pe
        JOIN cliente c ON c.id_cliente = pe.id_cliente
        JOIN mesa m ON m.id_mesa = pe.id_mesa
        LEFT JOIN funcionario f ON f.id_funcionario = pe.id_funcionario
        LEFT JOIN item_pedido ip ON ip.id_pedido = pe.id_pedido
        LEFT JOIN prato pr ON pr.id_prato = ip.id_prato
        GROUP BY pe.id_pedido
        ORDER BY pe.data_pedido DESC, pe.id_pedido DESC
    ");
}

function order_details(int $id): array
{
    require_id($id);
    $order = fetch_one("
        SELECT pe.*, c.nome_cliente, m.numero_mesa, f.nome_funcionario
        FROM pedido pe
        JOIN cliente c ON c.id_cliente = pe.id_cliente
        JOIN mesa m ON m.id_mesa = pe.id_mesa
        LEFT JOIN funcionario f ON f.id_funcionario = pe.id_funcionario
        WHERE pe.id_pedido = ?
    ", [$id]);
    if (!$order) {
        throw new RuntimeException('Pedido não encontrado.');
    }
    $items = fetch_all("
        SELECT ip.id_item, ip.id_prato, pr.nome_prato, pr.preco_prato, ip.quantidade,
               ip.quantidade * pr.preco_prato AS subtotal
        FROM item_pedido ip
        JOIN prato pr ON pr.id_prato = ip.id_prato
        WHERE ip.id_pedido = ?
        ORDER BY ip.id_item
    ", [$id]);
    $order['items'] = $items;
    $order['total'] = array_reduce($items, fn($sum, $item) => $sum + (float)$item['subtotal'], 0.0);
    return $order;
}

function save_order_status(array $input): array
{
    require_id((int)$input['id_pedido']);
    $status = trim((string)$input['status']);
    if ($status === '') {
        throw new RuntimeException('Informe o status.');
    }
    return update_order_status((int)$input['id_pedido'], $status);
}

function create_order(array $input): array
{
    require_id((int)($input['id_cliente'] ?? 0));
    require_id((int)($input['id_mesa'] ?? 0));

    $table = fetch_one('SELECT status FROM mesa WHERE id_mesa = ?', [(int)$input['id_mesa']]);
    if (!$table) {
        throw new RuntimeException('Mesa não encontrada.');
    }
    if ($table['status'] !== 'livre') {
        throw new RuntimeException('Escolha uma mesa livre para criar o pedido.');
    }

    $pdo = db();
    $pdo->beginTransaction();
    try {
        execute_sql(
            'INSERT INTO pedido (id_cliente, id_mesa, data_pedido, status, id_funcionario) VALUES (?, ?, ?, ?, ?)',
            [
                (int)$input['id_cliente'],
                (int)$input['id_mesa'],
                $input['data_pedido'] ?? date('Y-m-d'),
                $input['status'] ?? 'aberto',
                empty($input['id_funcionario']) ? null : (int)$input['id_funcionario'],
            ]
        );
        $orderId = (int)$pdo->lastInsertId();

        execute_sql("UPDATE mesa SET status = 'ocupada' WHERE id_mesa = ?", [(int)$input['id_mesa']]);
        $pdo->commit();
        return order_details($orderId);
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

function add_order_item_route(array $input): array
{
    require_id((int)($input['id_pedido'] ?? 0));
    require_id((int)($input['id_prato'] ?? 0));

    $order = order_details((int)$input['id_pedido']);
    if (is_closed_status((string)$order['status'])) {
        throw new RuntimeException('Não é possível adicionar pratos a um pedido finalizado.');
    }

    $pdo = db();
    $pdo->beginTransaction();
    try {
        add_order_item((int)$input['id_pedido'], (int)$input['id_prato'], (int)$input['quantidade']);
        $pdo->commit();
        return order_details((int)$input['id_pedido']);
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

function add_order_item(int $orderId, int $dishId, int $quantity): void
{
    require_id($orderId);
    if ($quantity <= 0) {
        throw new RuntimeException('A quantidade deve ser maior que zero.');
    }
    $dish = fetch_one('SELECT estoque, nome_prato FROM prato WHERE id_prato = ?', [$dishId]);
    if (!$dish) {
        throw new RuntimeException('Prato não encontrado.');
    }
    if ((int)$dish['estoque'] < $quantity) {
        throw new RuntimeException('Estoque insuficiente para ' . $dish['nome_prato'] . '.');
    }
    execute_sql('INSERT INTO item_pedido (id_pedido, id_prato, quantidade) VALUES (?, ?, ?)', [$orderId, $dishId, $quantity]);
    execute_sql('UPDATE prato SET estoque = estoque - ? WHERE id_prato = ?', [$quantity, $dishId]);
}

function remove_order_item(int $id): array
{
    require_id($id);
    $item = fetch_one('SELECT id_item, id_pedido, id_prato, quantidade FROM item_pedido WHERE id_item = ?', [$id]);
    $order = $item ? order_details((int)$item['id_pedido']) : null;
    if (!$item) {
        throw new RuntimeException('Item não encontrado.');
    }
    if (is_closed_status((string)$order['status'])) {
        throw new RuntimeException('Não é possível remover itens de um pedido finalizado.');
    }
    $pdo = db();
    $pdo->beginTransaction();
    try {
        execute_sql('DELETE FROM item_pedido WHERE id_item = ?', [$id]);
        execute_sql('UPDATE prato SET estoque = estoque + ? WHERE id_prato = ?', [(int)$item['quantidade'], (int)$item['id_prato']]);
        $pdo->commit();
        return order_details((int)$item['id_pedido']);
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

function delete_order(int $id): array
{
    require_id($id);
    $order = order_details($id);
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $items = fetch_all('SELECT id_prato, quantidade FROM item_pedido WHERE id_pedido = ?', [$id]);
        foreach ($items as $item) {
            execute_sql('UPDATE prato SET estoque = estoque + ? WHERE id_prato = ?', [(int)$item['quantidade'], (int)$item['id_prato']]);
        }
        execute_sql('DELETE FROM item_pedido WHERE id_pedido = ?', [$id]);
        execute_sql('DELETE FROM pedido WHERE id_pedido = ?', [$id]);
        execute_sql("UPDATE mesa SET status = 'livre' WHERE id_mesa = ?", [(int)$order['id_mesa']]);
        $pdo->commit();
        return ['deleted' => $id];
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

function list_clients(): array
{
    return fetch_all('SELECT * FROM cliente ORDER BY nome_cliente');
}

function save_client(array $input): array
{
    $name = trim((string)$input['nome_cliente']);
    if ($name === '') {
        throw new RuntimeException('Informe o nome do cliente.');
    }
    if (!empty($input['id_cliente'])) {
        execute_sql(
            'UPDATE cliente SET nome_cliente = ?, telefone = ?, data_nascimento = ? WHERE id_cliente = ?',
            [$name, $input['telefone'] ?? '', nullable($input['data_nascimento'] ?? null), (int)$input['id_cliente']]
        );
        return fetch_one('SELECT * FROM cliente WHERE id_cliente = ?', [(int)$input['id_cliente']]);
    }
    execute_sql(
        'INSERT INTO cliente (nome_cliente, telefone, data_nascimento) VALUES (?, ?, ?)',
        [$name, $input['telefone'] ?? '', nullable($input['data_nascimento'] ?? null)]
    );
    return fetch_one('SELECT * FROM cliente WHERE id_cliente = ?', [(int)db()->lastInsertId()]);
}

function client_history(int $id): array
{
    require_id($id);
    return fetch_all("
        SELECT pe.id_pedido, pe.data_pedido, pe.status, COALESCE(SUM(ip.quantidade * pr.preco_prato), 0) AS total
        FROM pedido pe
        LEFT JOIN item_pedido ip ON ip.id_pedido = pe.id_pedido
        LEFT JOIN prato pr ON pr.id_prato = ip.id_prato
        WHERE pe.id_cliente = ?
        GROUP BY pe.id_pedido
        ORDER BY pe.data_pedido DESC
    ", [$id]);
}

function list_dishes(): array
{
    return fetch_all('SELECT * FROM prato ORDER BY categoria, nome_prato');
}

function save_dish(array $input): array
{
    $name = trim((string)$input['nome_prato']);
    if ($name === '') {
        throw new RuntimeException('Informe o nome do prato.');
    }
    if ((float)$input['preco_prato'] < 0 || (int)$input['estoque'] < 0) {
        throw new RuntimeException('Preço e estoque não podem ser negativos.');
    }
    if (!empty($input['id_prato'])) {
        execute_sql(
            'UPDATE prato SET nome_prato = ?, preco_prato = ?, categoria = ?, estoque = ? WHERE id_prato = ?',
            [$name, (float)$input['preco_prato'], trim((string)$input['categoria']), (int)$input['estoque'], (int)$input['id_prato']]
        );
        return fetch_one('SELECT * FROM prato WHERE id_prato = ?', [(int)$input['id_prato']]);
    }
    execute_sql(
        'INSERT INTO prato (nome_prato, preco_prato, categoria, estoque) VALUES (?, ?, ?, ?)',
        [$name, (float)$input['preco_prato'], trim((string)$input['categoria']), (int)$input['estoque']]
    );
    return fetch_one('SELECT * FROM prato WHERE id_prato = ?', [(int)db()->lastInsertId()]);
}

function update_stock(array $input): array
{
    require_id((int)$input['id_prato']);
    $stock = (int)$input['estoque'];
    if ($stock < 0) {
        throw new RuntimeException('Estoque não pode ser negativo.');
    }
    execute_sql('UPDATE prato SET estoque = ? WHERE id_prato = ?', [$stock, (int)$input['id_prato']]);
    return fetch_one('SELECT * FROM prato WHERE id_prato = ?', [(int)$input['id_prato']]);
}

function list_tables(): array
{
    return fetch_all('SELECT * FROM mesa ORDER BY numero_mesa');
}

function save_table(array $input): array
{
    if ((int)$input['numero_mesa'] <= 0 || (int)$input['capacidade'] <= 0) {
        throw new RuntimeException('Número e capacidade da mesa devem ser maiores que zero.');
    }
    $status = $input['status'] ?? 'livre';
    if (!empty($input['id_mesa'])) {
        execute_sql(
            'UPDATE mesa SET numero_mesa = ?, capacidade = ?, status = ? WHERE id_mesa = ?',
            [(int)$input['numero_mesa'], (int)$input['capacidade'], $status, (int)$input['id_mesa']]
        );
        return fetch_one('SELECT * FROM mesa WHERE id_mesa = ?', [(int)$input['id_mesa']]);
    }
    execute_sql(
        'INSERT INTO mesa (numero_mesa, capacidade, status) VALUES (?, ?, ?)',
        [(int)$input['numero_mesa'], (int)$input['capacidade'], $status]
    );
    return fetch_one('SELECT * FROM mesa WHERE id_mesa = ?', [(int)db()->lastInsertId()]);
}

function set_table_status(array $input): array
{
    require_id((int)$input['id_mesa']);
    $status = trim((string)$input['status']);
    if (!in_array($status, ['livre', 'ocupada', 'reservada'], true)) {
        throw new RuntimeException('Status de mesa inválido.');
    }
    execute_sql('UPDATE mesa SET status = ? WHERE id_mesa = ?', [$status, (int)$input['id_mesa']]);
    return fetch_one('SELECT * FROM mesa WHERE id_mesa = ?', [(int)$input['id_mesa']]);
}

function list_employees(): array
{
    return fetch_all('SELECT * FROM funcionario ORDER BY nome_funcionario');
}

function save_employee(array $input): array
{
    $name = trim((string)$input['nome_funcionario']);
    if ($name === '') {
        throw new RuntimeException('Informe o nome do funcionário.');
    }
    $params = [
        $name,
        trim((string)$input['cargo']),
        trim((string)$input['telefone']),
        nullable($input['data_contratacao'] ?? date('Y-m-d')) ?? date('Y-m-d'),
        (float)$input['salario'],
    ];
    if (!empty($input['id_funcionario'])) {
        $params[] = (int)$input['id_funcionario'];
        execute_sql('UPDATE funcionario SET nome_funcionario = ?, cargo = ?, telefone = ?, data_contratacao = ?, salario = ? WHERE id_funcionario = ?', $params);
        return fetch_one('SELECT * FROM funcionario WHERE id_funcionario = ?', [(int)$input['id_funcionario']]);
    }
    execute_sql('INSERT INTO funcionario (nome_funcionario, cargo, telefone, data_contratacao, salario) VALUES (?, ?, ?, ?, ?)', $params);
    return fetch_one('SELECT * FROM funcionario WHERE id_funcionario = ?', [(int)db()->lastInsertId()]);
}

function list_expenses(): array
{
    return fetch_all('SELECT * FROM despesa ORDER BY data_despesa DESC, id_despesa DESC');
}

function save_expense(array $input): array
{
    $descricao = trim((string)($input['descricao'] ?? ''));
    if ($descricao === '') {
        throw new RuntimeException('Informe a descrição da despesa.');
    }
    if ((float)($input['valor'] ?? 0) <= 0) {
        throw new RuntimeException('O valor da despesa deve ser maior que zero.');
    }
    $data = nullable($input['data_despesa'] ?? null) ?? date('Y-m-d');

    if (!empty($input['id_despesa'])) {
        execute_sql(
            'UPDATE despesa SET descricao = ?, valor = ?, data_despesa = ? WHERE id_despesa = ?',
            [$descricao, (float)$input['valor'], $data, (int)$input['id_despesa']]
        );
        return fetch_one('SELECT * FROM despesa WHERE id_despesa = ?', [(int)$input['id_despesa']]);
    }
    execute_sql(
        'INSERT INTO despesa (descricao, valor, data_despesa) VALUES (?, ?, ?)',
        [$descricao, (float)$input['valor'], $data]
    );
    return fetch_one('SELECT * FROM despesa WHERE id_despesa = ?', [(int)db()->lastInsertId()]);
}

function finance(?string $from, ?string $to): array
{
    $orderWhere = '';
    $orderParams = [];
    $expenseWhere = '';
    $expenseParams = [];
    if ($from && $to) {
        $orderWhere = 'WHERE pe.status = ? AND pe.data_pedido BETWEEN ? AND ?';
        $orderParams = ['pago', $from, $to];
        $expenseWhere = 'WHERE data_despesa BETWEEN ? AND ?';
        $expenseParams = [$from, $to];
    } else {
        $orderWhere = "WHERE pe.status = ?";
        $orderParams = ['pago'];
    }

    return [
        'resumo' => dashboard(),
        'por_forma_pagamento' => fetch_all("
            SELECT COALESCE(pe.forma_pagamento, 'não informado') AS forma_pagamento,
                   COUNT(DISTINCT pe.id_pedido) AS pedidos,
                   COALESCE(SUM(ip.quantidade * pr.preco_prato), 0) AS total
            FROM pedido pe
            LEFT JOIN item_pedido ip ON ip.id_pedido = pe.id_pedido
            LEFT JOIN prato pr ON pr.id_prato = ip.id_prato
            $orderWhere
            GROUP BY COALESCE(pe.forma_pagamento, 'não informado')
            ORDER BY total DESC
        ", $orderParams),
        'despesas' => fetch_all("
            SELECT id_despesa, descricao, valor, data_despesa
            FROM despesa
            $expenseWhere
            ORDER BY data_despesa DESC, id_despesa DESC
        ", $expenseParams),
    ];
}

function reports(?string $from, ?string $to): array
{
    $where = '';
    $params = [];
    if ($from && $to) {
        $where = 'WHERE pe.data_pedido BETWEEN ? AND ?';
        $params = [$from, $to];
    }

    return [
        'totais' => dashboard(),
        'pratos_mais_vendidos' => fetch_all("
            SELECT pr.nome_prato, SUM(ip.quantidade) AS quantidade, SUM(ip.quantidade * pr.preco_prato) AS total
            FROM item_pedido ip
            JOIN prato pr ON pr.id_prato = ip.id_prato
            JOIN pedido pe ON pe.id_pedido = ip.id_pedido
            $where
            GROUP BY pr.id_prato
            ORDER BY quantidade DESC, total DESC
            LIMIT 10
        ", $params),
        'clientes_mais_compraram' => fetch_all("
            SELECT c.nome_cliente, COUNT(DISTINCT pe.id_pedido) AS pedidos, SUM(ip.quantidade * pr.preco_prato) AS total
            FROM cliente c
            JOIN pedido pe ON pe.id_cliente = c.id_cliente
            JOIN item_pedido ip ON ip.id_pedido = pe.id_pedido
            JOIN prato pr ON pr.id_prato = ip.id_prato
            $where
            GROUP BY c.id_cliente
            ORDER BY total DESC
            LIMIT 10
        ", $params),
        'pedidos_periodo' => fetch_all("
            SELECT pe.data_pedido, COUNT(DISTINCT pe.id_pedido) AS pedidos, COALESCE(SUM(ip.quantidade * pr.preco_prato), 0) AS total
            FROM pedido pe
            LEFT JOIN item_pedido ip ON ip.id_pedido = pe.id_pedido
            LEFT JOIN prato pr ON pr.id_prato = ip.id_prato
            $where
            GROUP BY pe.data_pedido
            ORDER BY pe.data_pedido DESC
        ", $params),
    ];
}

function finalize_order(array $input): array
{
    require_id((int)($input['id_pedido'] ?? 0));
    return update_order_status(
        (int)$input['id_pedido'],
        $input['status'] ?? 'finalizado',
        nullable($input['forma_pagamento'] ?? null)
    );
}

function update_order_status(int $orderId, string $status, ?string $formaPagamento = null): array
{
    require_id($orderId);
    $status = trim($status);
    if ($status === '') {
        throw new RuntimeException('Informe o status.');
    }

    $order = order_details($orderId);
    $pdo = db();
    $pdo->beginTransaction();
    try {
        if ($formaPagamento !== null) {
            execute_sql(
                'UPDATE pedido SET status = ?, forma_pagamento = ? WHERE id_pedido = ?',
                [$status, $formaPagamento, $orderId]
            );
        } else {
            execute_sql('UPDATE pedido SET status = ? WHERE id_pedido = ?', [$status, $orderId]);
        }
        execute_sql(
            'UPDATE mesa SET status = ? WHERE id_mesa = ?',
            [is_closed_status($status) ? 'livre' : 'ocupada', (int)$order['id_mesa']]
        );
        $pdo->commit();
        return order_details($orderId);
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
}

function is_closed_status(string $status): bool
{
    return in_array(strtolower($status), ['finalizado', 'pago', 'cancelado', 'encerrado'], true);
}

function delete_row(string $table, string $key, int $id): array
{
    require_id($id);
    execute_sql("DELETE FROM $table WHERE $key = ?", [$id]);
    return ['deleted' => $id];
}

function nullable(mixed $value): ?string
{
    $value = trim((string)($value ?? ''));
    return $value === '' ? null : $value;
}

function require_id(int $id): void
{
    if ($id <= 0) {
        throw new RuntimeException('Identificador inválido.');
    }
}
?>