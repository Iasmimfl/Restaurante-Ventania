let adminState = {};
let charts = {};

function destroyChart(id) {
    if (charts[id]) {
        charts[id].destroy();
        delete charts[id];
    }
}

function makeChart(id, config) {
    destroyChart(id);
    const canvas = document.getElementById(id);
    if (!canvas) return;

    if (typeof Chart === 'undefined') {
        console.error('[admin] Chart.js não está disponível — verifique se cdnjs.cloudflare.com está acessível.');
        const box = canvas.closest('.chart-box');
        if (box) {
            box.innerHTML = '<p class="empty-state" style="height:auto;padding:20px;color:#c33;">⚠ Não foi possível carregar a biblioteca de gráficos (Chart.js). Verifique a conexão com a internet ou instale a lib localmente.</p>';
        }
        return;
    }

    charts[id] = new Chart(canvas, config);
}

function formatDateBR(value) {
    if (!value) return '-';
    const [y, m, d] = String(value).split('-');
    return (y && m && d) ? `${d}/${m}/${y}` : value;
}

document.addEventListener('DOMContentLoaded', () => {
    const tabs = document.querySelectorAll('.top-navbar .nav-links .tab');
    const panels = document.querySelectorAll('.layout .panel');

    tabs.forEach(tab => {
        tab.addEventListener('click', (event) => {
            event.preventDefault();

            tabs.forEach(t => t.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));

            tab.classList.add('active');

            const targetPanel = document.getElementById(tab.getAttribute('data-target'));
            if (targetPanel) targetPanel.classList.add('active');
        });
    });

    const refreshBtn = document.querySelector('#refresh');
    if (refreshBtn) refreshBtn.addEventListener('click', loadAdmin);

    loadAdmin();
});

async function loadAdmin() {
    const keys = ['dashboard', 'orders', 'dishes', 'tables', 'employees', 'clients', 'finance', 'reports'];
    const results = await Promise.allSettled([
        api('dashboard'),
        api('orders'),
        api('dishes'),
        api('tables'),
        api('employees'),
        api('clients'),
        api('finance'),
        api('reports')
    ]);

    const values = results.map(r => r.status === 'fulfilled' ? r.value : null);
    const [dashboard, orders, dishes, tables, employees, clients, finance, reports] = values;

    adminState = {
        dashboard: dashboard || { total_pedidos: 0, total_clientes: 0, total_funcionarios: 0, total_mesas: 0, faturamento: 0, a_receber: 0, despesas: 0, folha_salarial: 0, lucro: 0, lucro_liquido: 0 },
        orders: orders || [],
        dishes: dishes || [],
        tables: tables || [],
        employees: employees || [],
        clients: clients || [],
        finance: finance || { por_forma_pagamento: [], despesas: [] },
        expenses: (finance && finance.despesas) || [],
        reports: reports || { pratos_mais_vendidos: [], clientes_mais_compraram: [], pedidos_periodo: [] }
    };

    results.forEach((r, i) => {
        if (r.status === 'rejected') {
            toast(`Falha ao carregar "${keys[i]}": ${r.reason?.message || 'erro desconhecido'}`, 'error');
            console.error(`[admin] falha em "${keys[i]}":`, r.reason);
        }
    });

    const renderers = [renderDashboard, renderOrders, renderDishes, renderTables, renderEmployees, renderClients, renderFinance, renderReports];
    renderers.forEach(fn => {
        try {
            fn();
        } catch (error) {
            console.error(`[admin] erro ao renderizar ${fn.name}:`, error);
        }
    });
}

function renderDashboard() {
    const d = adminState.dashboard;
    const lucroClass = Number(d.lucro) >= 0 ? 'metric-ok' : 'metric-danger';
    const liquidoClass = Number(d.lucro_liquido) >= 0 ? 'metric-ok' : 'metric-danger';

    document.querySelector('#dashboard').innerHTML = [
        ['Total de pedidos', d.total_pedidos, ''],
        ['Clientes cadastrados', d.total_clientes, ''],
        ['\u200dFuncionários', d.total_funcionarios, ''],
        ['Mesas', d.total_mesas, ''],
        ['Faturamento (pago)', money(d.faturamento), 'metric-ok'],
        ['A receber', money(d.a_receber), 'metric-warn'],
        ['Despesas', money(d.despesas), 'metric-danger'],
        ['Lucro operacional', money(d.lucro), lucroClass],
        ['Lucro líquido (c/ folha)', money(d.lucro_liquido), liquidoClass],
    ].map(([label, value, cls]) => `<article class="metric ${cls}"><span>${label}</span><strong>${value}</strong></article>`).join('');
}

function renderOrders() {
    document.querySelector('#orders').innerHTML = `
        <div class="section-title"><h3>Gerenciamento de pedidos</h3></div>
        <table>
            <thead><tr><th>Pedido</th><th>Cliente</th><th>Mesa</th><th>Funcionário</th><th>Data</th><th>Status</th><th>Total</th><th>Ações</th></tr></thead>
            <tbody>${adminState.orders.map(order => `
                <tr>
                    <td>#${order.id_pedido}</td>
                    <td>${escapeHtml(order.nome_cliente)}</td>
                    <td>${order.numero_mesa}</td>
                    <td>${escapeHtml(order.nome_funcionario || '-')}</td>
                    <td>${order.data_pedido}</td>
                    <td>${statusBadge(order.status)}</td>
                    <td>${money(order.total)}</td>
                    <td class="actions">
                        <button class="ghost" onclick="showOrder(${order.id_pedido})">Detalhes</button>
                    </td>
                </tr>`).join('')}</tbody>
        </table>
        <div id="order-details" class="details" hidden></div>`;
}

async function showOrder(id) {
    try {
        const order = await api('order', null, { id });
        document.querySelector('#order-details').hidden = false;
        document.querySelector('#order-details').innerHTML = `
            <div class="section-title">
                <h3>Pedido #${order.id_pedido}</h3>
                <form onsubmit="saveOrderStatus(event, ${order.id_pedido})" class="actions">
                    <select name="status">
                        ${['aberto', 'preparando', 'finalizado', 'pago', 'cancelado'].map(s => `<option ${s === order.status ? 'selected' : ''}>${s}</option>`).join('')}
                    </select>
                    <button>Salvar status</button>
                </form>
            </div>
            <table>
                <thead><tr><th>Prato</th><th>Quantidade</th><th>Preço</th><th>Subtotal</th></tr></thead>
                <tbody>${order.items.map(item => `
                    <tr><td>${escapeHtml(item.nome_prato)}</td><td>${item.quantidade}</td><td>${money(item.preco_prato)}</td><td>${money(item.subtotal)}</td></tr>`).join('')}</tbody>
            </table>
            <div class="total-line">Total: ${money(order.total)}</div>`;
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function saveOrderStatus(event, id) {
    event.preventDefault();
    try {
        const fields = Object.fromEntries(formData(event.target).entries());
        await api('save_order_status', { id_pedido: id, ...fields });
        toast('Status atualizado.');
        await loadAdmin();
        await showOrder(id);
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function deleteOrder(id) {
    if (!confirm('Excluir este pedido e restaurar o estoque dos itens?')) return;
    try {
        await api('delete_order', { id_pedido: id });
        toast('Pedido excluído.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function renderDishes() {
    document.querySelector('#dishes').innerHTML = `
        <div class="section-title"><h3>Gerenciamento de pratos</h3></div>
        <form class="form-grid" onsubmit="saveDish(event)">
            <input type="hidden" name="id_prato">
            <label>Nome<input name="nome_prato" required></label>
            <label>Preço<input name="preco_prato" type="number" step="0.01" min="0" required></label>
            <label>Categoria<input name="categoria" required></label>
            <label>Estoque<input name="estoque" type="number" min="0" required></label>
            <button>Salvar prato</button>
        </form>
        ${tableCrud(adminState.dishes, ['nome_prato','categoria','preco_prato','estoque'], 'id_prato', 'editDish', 'deleteDish')}`;
}

async function saveDish(event) {
    event.preventDefault();
    try {
        await api('save_dish', formData(event.target));
        event.target.reset();
        toast('Prato salvo.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function editDish(id) {
    fillForm('#dishes form', adminState.dishes.find(item => item.id_prato == id));
}

async function deleteDish(id) {
    if (!confirm('Remover este prato?')) return;
    try {
        await api('delete_dish', { id_prato: id });
        toast('Prato removido.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function renderTables() {
    document.querySelector('#tables').innerHTML = `
        <div class="section-title"><h3>Gerenciamento de mesas</h3></div>
        <form class="form-grid" onsubmit="saveTable(event)">
            <input type="hidden" name="id_mesa">
            <label>Número<input name="numero_mesa" type="number" min="1" required></label>
            <label>Capacidade<input name="capacidade" type="number" min="1" required></label>
            <label>Status<select name="status"><option>livre</option><option>ocupada</option><option>reservada</option></select></label>
            <button>Salvar mesa</button>
        </form>
        ${tableCrud(adminState.tables, ['numero_mesa','capacidade','status'], 'id_mesa', 'editTable', 'deleteTable', true)}`;
}

async function saveTable(event) {
    event.preventDefault();
    try {
        await api('save_table', formData(event.target));
        event.target.reset();
        toast('Mesa salva.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function editTable(id) {
    fillForm('#tables form', adminState.tables.find(item => item.id_mesa == id));
}

async function deleteTable(id) {
    if (!confirm('Remover esta mesa?')) return;
    try {
        await api('delete_table', { id_mesa: id });
        toast('Mesa removida.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function renderEmployees() {
    document.querySelector('#employees').innerHTML = `
        <div class="section-title"><h3>Gerenciamento de funcionários</h3></div>
        <form class="form-grid" onsubmit="saveEmployee(event)">
            <input type="hidden" name="id_funcionario">
            <label>Nome<input name="nome_funcionario" required></label>
            <label>Cargo<input name="cargo" required></label>
            <label>Telefone<input name="telefone" required></label>
            <label>Contratação<input name="data_contratacao" type="date" required></label>
            <label>Salário<input name="salario" type="number" step="0.01" min="0" required></label>
            <button>Salvar funcionário</button>
        </form>
        ${tableCrud(adminState.employees, ['nome_funcionario','cargo','telefone','data_contratacao','salario'], 'id_funcionario', 'editEmployee', 'deleteEmployee')}`;
}

async function saveEmployee(event) {
    event.preventDefault();
    try {
        await api('save_employee', formData(event.target));
        event.target.reset();
        toast('Funcionário salvo.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function editEmployee(id) {
    fillForm('#employees form', adminState.employees.find(item => item.id_funcionario == id));
}

async function deleteEmployee(id) {
    if (!confirm('Remover este funcionário?')) return;
    try {
        await api('delete_employee', { id_funcionario: id });
        toast('Funcionário removido.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function renderClients() {
    const searchInput = document.querySelector('#clients-search');
    const term = (searchInput?.value || '').trim().toLowerCase();
    const filteredClients = term
        ? adminState.clients.filter(client => {
            const haystack = [
                client.nome_cliente,
                client.telefone,
                client.data_nascimento,
            ].map(value => String(value ?? '').toLowerCase()).join(' ');
            return haystack.includes(term);
        })
        : adminState.clients;

    document.querySelector('#clients').innerHTML = `
        <div class="section-title"><h3>Gerenciamento de clientes</h3></div>
        <form class="form-grid" onsubmit="saveClient(event)">
            <input type="hidden" name="id_cliente">
            <label>Nome<input name="nome_cliente" required></label>
            <label>Telefone<input name="telefone"></label>
            <label>Nascimento<input name="data_nascimento" type="date"></label>
            <button>Salvar cliente</button>
        </form>
        <div class="section-title clients-toolbar">
            <h3>Lista de clientes</h3>
            <div class="clients-search-form">
                <input id="clients-search" type="search" placeholder="Pesquisar por nome, telefone ou nascimento" value="${escapeHtml(term)}">
                <button type="button" class="secondary" onclick="searchClients()">Pesquisar</button>
            </div>
        </div>
        ${tableCrud(filteredClients, ['nome_cliente','telefone','data_nascimento'], 'id_cliente', 'editClient', 'deleteClient', false, 'historyClient')}`;
}

function searchClients() {
    renderClients();
}

async function saveClient(event) {
    event.preventDefault();
    try {
        await api('save_client', formData(event.target));
        event.target.reset();
        toast('Cliente salvo.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function editClient(id) {
    fillForm('#clients form', adminState.clients.find(item => item.id_cliente == id));
}

async function deleteClient(id) {
    if (!confirm('Remover este cliente?')) return;
    try {
        await api('delete_client', { id_cliente: id });
        toast('Cliente removido.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

async function historyClient(id) {
    try {
        const rows = await api('client_history', null, { id });
        alert(rows.map(row => `Pedido #${row.id_pedido} - ${row.data_pedido} - ${row.status} - ${money(row.total)}`).join('\n') || 'Cliente sem pedidos.');
    } catch (error) {
        toast(error.message, 'error');
    }
}

function renderFinance() {
    const d = adminState.dashboard;
    const expenses = adminState.expenses || [];
    const totalDespesas = expenses.reduce((sum, e) => sum + Number(e.valor || 0), 0);
    const porForma = adminState.finance?.por_forma_pagamento || [];

    document.querySelector('#finance').innerHTML = `
        <div class="section-title"><h3>Painel Financeiro</h3></div>

        <div class="metrics">
            <article class="metric"><span>Faturamento (pago)</span><strong>${money(d.faturamento)}</strong></article>
            <article class="metric"><span>A receber (em aberto)</span><strong>${money(d.a_receber)}</strong></article>
            <article class="metric"><span>Despesas lançadas</span><strong>${money(d.despesas)}</strong></article>
            <article class="metric"><span>Folha salarial (mensal)</span><strong>${money(d.folha_salarial)}</strong></article>
            <article class="metric ${Number(d.lucro) >= 0 ? 'metric-ok' : 'metric-danger'}"><span>Lucro operacional</span><strong>${money(d.lucro)}</strong></article>
            <article class="metric ${Number(d.lucro_liquido) >= 0 ? 'metric-ok' : 'metric-danger'}"><span>Lucro líquido (c/ folha)</span><strong>${money(d.lucro_liquido)}</strong></article>
        </div>

        <div class="chart-grid">
            <div class="chart-card">
                <h4>Faturamento x Despesas x Folha x Lucro</h4>
                <div class="chart-box"><canvas id="chart-finance-overview"></canvas></div>
            </div>
            <div class="chart-card">
                <h4>Recebimentos por forma de pagamento</h4>
                <div class="chart-box">
                    ${porForma.length ? '<canvas id="chart-payment-methods"></canvas>' : '<p class="empty-state" style="height:auto;padding:20px;">Nenhum recebimento registrado.</p>'}
                </div>
            </div>
        </div>

        <div class="section-title"><h3>Recebimentos por forma de pagamento</h3></div>
        <table>
            <thead><tr><th>Forma de pagamento</th><th>Pedidos pagos</th><th>Total recebido</th></tr></thead>
            <tbody>${porForma.map(p => `
                <tr>
                    <td>${escapeHtml(p.forma_pagamento)}</td>
                    <td>${p.pedidos}</td>
                    <td>${money(p.total)}</td>
                </tr>`).join('') || '<tr><td colspan="3">Nenhum recebimento registrado.</td></tr>'}</tbody>
        </table>

        <div class="section-title"><h3>Lançar despesa</h3></div>
        <form class="form-grid" onsubmit="saveExpense(event)">
            <input type="hidden" name="id_despesa">
            <label>Descrição<input name="descricao" required></label>
            <label>Valor<input name="valor" type="number" step="0.01" min="0.01" required></label>
            <label>Data<input name="data_despesa" type="date" required></label>
            <button>Salvar despesa</button>
        </form>

        <div class="section-title"><h3>Despesas registradas</h3></div>
        <table>
            <thead><tr><th>Descrição</th><th>Valor</th><th>Data</th><th>Ações</th></tr></thead>
            <tbody>${expenses.map(e => `
                <tr>
                    <td>${escapeHtml(e.descricao)}</td>
                    <td>${money(e.valor)}</td>
                    <td>${escapeHtml(e.data_despesa ?? '-')}</td>
                    <td class="actions">
                        <button class="ghost" onclick="editExpense(${e.id_despesa})">Editar</button>
                        <button class="danger" onclick="deleteExpense(${e.id_despesa})">Remover</button>
                    </td>
                </tr>`).join('')}</tbody>
            <tfoot><tr><th>Total</th><th>${money(totalDespesas)}</th><th colspan="2"></th></tr></tfoot>
        </table>`;

    makeChart('chart-finance-overview', {
        type: 'bar',
        data: {
            labels: ['Faturamento', 'Despesas', 'Folha salarial', 'Lucro líquido'],
            datasets: [{
                label: 'R$',
                data: [Number(d.faturamento), Number(d.despesas), Number(d.folha_salarial), Number(d.lucro_liquido)],
                backgroundColor: ['#0f766e', '#dc2626', '#d97706', Number(d.lucro_liquido) >= 0 ? '#16a34a' : '#dc2626'],
                borderRadius: 6,
                maxBarThickness: 60
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: { callbacks: { label: ctx => money(ctx.parsed.y) } }
            },
            scales: {
                y: { beginAtZero: true, ticks: { callback: v => money(v) } }
            }
        }
    });

    if (porForma.length) {
        makeChart('chart-payment-methods', {
            type: 'doughnut',
            data: {
                labels: porForma.map(p => p.forma_pagamento),
                datasets: [{
                    data: porForma.map(p => Number(p.total)),
                    backgroundColor: ['#0f766e', '#ea580c', '#0369a1', '#d97706', '#7c3aed', '#dc2626', '#16a34a'],
                    borderWidth: 0
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'bottom' },
                    tooltip: { callbacks: { label: ctx => `${ctx.label}: ${money(ctx.parsed)}` } }
                }
            }
        });
    }
}

async function saveExpense(event) {
    event.preventDefault();
    try {
        await api('save_expense', formData(event.target));
        event.target.reset();
        toast('Despesa salva.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function editExpense(id) {
    fillForm('#finance form', adminState.expenses.find(item => item.id_despesa == id));
}

async function deleteExpense(id) {
    if (!confirm('Remover esta despesa?')) return;
    try {
        await api('delete_expense', { id_despesa: id });
        toast('Despesa removida.');
        await loadAdmin();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function renderReports() {
    const r = adminState.reports;
    const dishesTop = (r.pratos_mais_vendidos || []).slice(0, 10);
    const clientsTop = (r.clientes_mais_compraram || []).slice(0, 10);
    const periodRows = [...(r.pedidos_periodo || [])].sort((a, b) => String(a.data_pedido).localeCompare(String(b.data_pedido)));

    document.querySelector('#reports').innerHTML = `
        <div class="section-title"><h3>Relatórios</h3></div>
        <form class="form-grid" onsubmit="filterReports(event)">
            <label>De<input type="date" name="from"></label>
            <label>Até<input type="date" name="to"></label>
            <button>Filtrar período</button>
        </form>

<div class="chart-grid">
          <div class="chart-card">
        <h4>Faturamento Semanal</h4>
    <div class="chart-box">
    <canvas id="chart-weekly-revenue"></canvas>
</div>
    </div>
    
            
            <div class="chart-card">
                <h4>Pratos mais vendidos (qtd)</h4>
                <div class="chart-box">
                    ${dishesTop.length ? '<canvas id="chart-top-dishes"></canvas>' : '<p class="empty-state" style="height:auto;padding:20px;">Sem vendas no período.</p>'}
                </div>
            </div>
            <div class="chart-card">
                <h4>Clientes que mais compraram (R$)</h4>
                <div class="chart-box">
                    ${clientsTop.length ? '<canvas id="chart-top-clients"></canvas>' : '<p class="empty-state" style="height:auto;padding:20px;">Sem compras no período.</p>'}
                </div>
            </div>

        </div>

        <div class="grid">
            ${reportBlock('Pratos mais vendidos', dishesTop, ['nome_prato','quantidade','total'])}
            ${reportBlock('Clientes que mais compraram', clientsTop, ['nome_cliente','pedidos','total'])}
            ${reportBlock('Pedidos por período', periodRows, ['data_pedido','pedidos','total'])}
        </div>`;
        const dias = [
    'Dom',
    'Seg',
    'Ter',
    'Qua',
    'Qui',
    'Sex',
    'Sáb'
];

const semanal = [0,0,0,0,0,0,0];

periodRows.forEach(p => {
    const dia = new Date(p.data_pedido).getDay();
    semanal[dia] += Number(p.total);
});

makeChart('chart-weekly-revenue', {
    type: 'bar',
    data: {
        labels: dias,
        datasets: [{
            label: 'Faturamento (R$)',
            data: semanal,
            backgroundColor: [
                '#2563eb', // Domingo
                '#16a34a', // Segunda
                '#ea580c', // Terça
                '#9333ea', // Quarta
                '#dc2626', // Quinta
                '#0891b2', // Sexta
                '#ca8a04'  // Sábado
            ],
            borderRadius: 8,
            maxBarThickness: 55
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                display: false
            },
            tooltip: {
                callbacks: {
                    label: ctx => money(ctx.parsed.y)
                }
            }
        },
        scales: {
            y: {
                beginAtZero: true,
                ticks: {
                    callback: value => money(value)
                }
            }
        }
    }
});

    if (periodRows.length) {
        makeChart('chart-revenue-period', {
            type: 'bar',
            data: {
                labels: periodRows.map(p => formatDateBR(p.data_pedido)),
               datasets: [{
    label: 'Faturamento (R$)',
    data: periodRows.map(p => Number(p.total)),
    backgroundColor: [
        '#2563eb',
        '#16a34a',
        '#ea580c',
        '#9333ea',
        '#dc2626',
        '#0891b2',
        '#ca8a04'
    ],
    borderRadius: 8,
    maxBarThickness: 45
}]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: ctx => money(ctx.parsed.y) } }
                },
                scales: { y: { beginAtZero: true, ticks: { callback: v => money(v) } } }
            }
        });
    }

    if (dishesTop.length) {
        makeChart('chart-top-dishes', {
            type: 'bar',
            data: {
                labels: dishesTop.map(p => p.nome_prato),
                datasets: [{
                    label: 'Quantidade',
                    data: dishesTop.map(p => Number(p.quantidade)),
                    backgroundColor: '#ea580c',
                    borderRadius: 6
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { x: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    }

    if (clientsTop.length) {
        makeChart('chart-top-clients', {
            type: 'bar',
            data: {
                labels: clientsTop.map(p => p.nome_cliente),
                datasets: [{
                    label: 'Total gasto',
                    data: clientsTop.map(p => Number(p.total)),
                    backgroundColor: '#0369a1',
                    borderRadius: 6
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: { callbacks: { label: ctx => money(ctx.parsed.x) } }
                },
                scales: { x: { beginAtZero: true, ticks: { callback: v => money(v) } } }
            }
        });
    }
}
s
async function filterReports(event) {
    event.preventDefault();
    try {
        const data = formData(event.target);
        adminState.reports = await api('reports', null, data);
        renderReports();
    } catch (error) {
        toast(error.message, 'error');
    }
}

function reportBlock(title, rows, keys) {
    return `<div class="form-box"><div class="panel active"><h3>${title}</h3><table><tbody>${rows.map(row => `
        <tr>${keys.map(key => `<td>${key === 'total' ? money(row[key]) : escapeHtml(row[key])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div>`;
}

function tableCrud(rows, keys, idKey, editFn, deleteFn, badgeStatus = false, extraFn = null) {
    return `<table><thead><tr>${keys.map(k => `<th>${k.replace('_', ' ')}</th>`).join('')}<th>Ações</th></tr></thead><tbody>${rows.map(row => `
        <tr>
            ${keys.map(k => `<td>${k.includes('preco') || k === 'salario' ? money(row[k]) : badgeStatus && k === 'status' ? statusBadge(row[k]) : escapeHtml(row[k] ?? '-')}</td>`).join('')}
            <td class="actions">
                <button class="ghost" onclick="${editFn}(${row[idKey]})">Editar</button>
                ${extraFn ? `<button class="secondary" onclick="${extraFn}(${row[idKey]})">Histórico</button>` : ''}
                <button class="danger" onclick="${deleteFn}(${row[idKey]})">Remover</button>
            </td>
        </tr>`).join('')}</tbody></table>`;
}

function fillForm(selector, data) {
    const form = document.querySelector(selector);
    Object.entries(data).forEach(([key, value]) => {
        if (form.elements[key]) form.elements[key].value = value ?? '';
    });
    form.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
