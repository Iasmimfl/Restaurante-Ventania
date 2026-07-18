    let staffState = {};
    let currentOrder = null;
    let pendingOrder = {
        id_cliente: '',
        id_mesa: '',
        id_funcionario: '',
        items: [],
    };

       document.addEventListener('DOMContentLoaded', () => {
        const tabs = document.querySelectorAll('.top-navbar .tab');
        const panels = document.querySelectorAll('.layout .tab-panel');

        tabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                e.preventDefault();

                tabs.forEach(t => t.classList.remove('active'));
                panels.forEach(p => p.classList.remove('active'));

                tab.classList.add('active');

                const targetId = tab.getAttribute('data-target');
                const targetPanel = document.getElementById(targetId);

                if (targetPanel) {
                    targetPanel.classList.add('active');
                }
            });
        });

        const refreshBtn = document.querySelector('#refresh');
        if (refreshBtn) {
            refreshBtn.addEventListener('click', loadStaff);
        }

        loadStaff();
    });

    async function loadStaff() {
        const keys = ['clients', 'tables', 'dishes', 'employees', 'orders'];
        const results = await Promise.allSettled([
            api('clients'),
            api('tables'),
            api('dishes'),
            api('employees'),
            api('orders')
        ]);

        const [clients, tables, dishes, employees, orders] = results.map(r => r.status === 'fulfilled' ? r.value : null);

        results.forEach((r, i) => {
            if (r.status === 'rejected') {
                toast(`Falha ao carregar "${keys[i]}": ${r.reason?.message || 'erro desconhecido'}`, 'error');
                console.error(`[funcionario] falha em "${keys[i]}":`, r.reason);
            }
        });

        if (currentOrder) {
            try {
                currentOrder = await api('order', null, { id: currentOrder.id_pedido });
            } catch (error) {
                toast(error.message, 'error');
            }
        }

        staffState = {
            clients: clients || [],
            tables: tables || [],
            dishes: dishes || [],
            employees: employees || [],
            orders: orders || []
        };

        const renderers = [renderOrderBuilder, renderTables, renderStock, renderClients, renderSearch];
        renderers.forEach(fn => {
            try {
                fn();
            } catch (error) {
                console.error(`[funcionario] erro ao renderizar ${fn.name}:`, error);
            }
        });
    }


    function renderOrderBuilder() {
        const container = document.querySelector('#new-order');
        if (!container) return;

        const openOrders = (staffState.orders || []).filter(order => isOpenOrderStatus(order.status));
        
        container.innerHTML = `
            <div class="section-title"><h3>Novo Pedido</h3></div>
            <div class="order-builder">
                ${renderOrderForm()}
                ${renderOrderItems()}
            </div>
            <div class="section-title" style="margin-top: 24px;"><h3>Pedidos em aberto</h3></div>
            ${renderOpenOrders(openOrders)}`;
    }

    function renderOpenOrders(openOrders) {
        if (!openOrders.length) {
            return '<p class="empty-state" style="height:auto;padding:16px;">Nenhum pedido em aberto no momento.</p>';
        }

        return `
            <table>
                <thead>
                    <tr>
                        <th>Pedido</th>
                        <th>Cliente</th>
                        <th>Mesa</th>
                        <th>Status</th>
                        <th>Total</th>
                    </tr>
                </thead>
                <tbody>
                    ${openOrders.map(order => `
                        <tr>
                            <td>#${order.id_pedido}</td>
                            <td>${escapeHtml(order.nome_cliente)}</td>
                            <td>${escapeHtml(order.numero_mesa)}</td>
                            <td>${statusBadge(order.status)}</td>
                            <td>${money(order.total)}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`;
    }

    function isOpenOrderStatus(status) {
        const closed = ['finalizado', 'pago', 'cancelado', 'encerrado'];
        return !closed.includes(String(status || '').toLowerCase());
    }

    async function resumeOrder(orderId) {
        try {
            currentOrder = await api('order', null, { id: orderId });
            toast(`Pedido #${orderId} carregado.`);
            renderOrderBuilder();
            switchToTab('new-order');
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    function switchToTab(targetId) {
        const tabs = document.querySelectorAll('.top-navbar .tab');
        const panels = document.querySelectorAll('.layout .tab-panel');

        tabs.forEach(t => t.classList.remove('active'));
        panels.forEach(p => p.classList.remove('active'));

        const targetTab = document.querySelector(`.top-navbar .tab[data-target="${targetId}"]`);
        const targetPanel = document.getElementById(targetId);

        if (targetTab) targetTab.classList.add('active');
        if (targetPanel) targetPanel.classList.add('active');
    }

    function renderOrderForm() {
        if (currentOrder) {
            return `
                <div class="form-box order-summary" style="background:#f0f8ff;border-left:4px solid #0f766e;padding:20px;border-radius:8px;">
                    <h3>Pedido #${currentOrder.id_pedido}</h3>
                    <div style="margin:15px 0; line-height: 1.6;">
                        <p><strong>Cliente:</strong> ${escapeHtml(currentOrder.nome_cliente)}</p>
                        <p><strong>Mesa:</strong> ${escapeHtml(currentOrder.numero_mesa)}</p>
                        <p><strong>Garçom:</strong> ${escapeHtml(currentOrder.nome_funcionario || 'Não vinculado')}</p>
                        <p><strong>Status:</strong> ${statusBadge(currentOrder.status)}</p>
                    </div>
                    <button 
class="success"
style="
width:100%;
margin-bottom:8px;
padding:10px;
cursor:pointer;
background:#0f766e;
color:white;
"
onclick="keepOrderOpen()">
    Finalizar Pedido
</button>


<button 
class="warning"
style="
width:100%;
margin-bottom:8px;
padding:10px;
cursor:pointer;
"
onclick="openPaymentModal()">
    Fechar Pedido e Pagar
</button>


<button 
class="danger"
style="
width:100%;
padding:10px;
cursor:pointer;
"
onclick="cancelOrder()">
    Cancelar Pedido
</button>
                </div>`;
        }

        const freeTables = staffState.tables.filter(table => table.status === 'livre');
        const bodyEl = document.querySelector('body');
        const currentStaffId = bodyEl ? bodyEl.dataset.staffId : '';

        return `
            <div class="form-box" style="padding:20px;background:var(--surface);border:1px solid var(--line);border-radius:8px;">
                <h4 style="margin-bottom:15px;color:#333;"> Dados do Pedido:</h4>
                
                <div style="margin-bottom:15px;">
                    <label style="display:block;margin-bottom:8px;font-weight:600;color:#555;"> Cliente</label>
                    
                    <!-- ABAS DE CLIENTE -->
                    <div style="display:flex;gap:0;border-bottom:2px solid #e2e8f0;margin-bottom:12px;">
                        <button type="button" class="client-tab active" data-tab="select-tab" onclick="switchClientTab(event, 'select-tab')" style="flex:1;background:transparent;color:#555;border:none;border-bottom:3px solid #0f766e;border-radius:0;padding:10px;font-weight:600;box-shadow:none;">Selecionar</button>
                        <button type="button" class="client-tab" data-tab="search-tab" onclick="switchClientTab(event, 'search-tab')" style="flex:1;background:transparent;color:#999;border:none;border-bottom:3px solid transparent;border-radius:0;padding:10px;font-weight:600;box-shadow:none;">Pesquisar</button>
                    </div>
                    
                    <!-- CONTEÚDO ABAS -->
                    <div id="select-tab" class="client-tab-content active" style="display:block;">
                        <select id="select-client" style="width:100%;margin-bottom:8px;">
                            <option value="">-- Selecione um cliente --</option>
                            ${staffState.clients.map(c => `<option value="${c.id_cliente}" ${String(c.id_cliente) === String(pendingOrder.id_cliente) ? 'selected' : ''}>${escapeHtml(c.nome_cliente)}</option>`).join('')}
                        </select>
                    </div>
                    
                    <div id="search-tab" class="client-tab-content" style="display:none;">
                        <input type="text" id="client-search" placeholder="Pesquisar cliente por nome ou telefone..." style="margin-bottom:8px;" oninput="searchClients()">
                        <div id="search-results" style="max-height:300px;overflow-y:auto;border:1px solid #e2e8f0;border-radius:6px;"></div>
                    </div>
                    
                    <button type="button" onclick="showNewClientForm()" style="width:100%;margin-top:8px;padding:8px;background:#f5f5f5;border:1px solid #ddd;border-radius:6px;color:#666;box-shadow:none;">+ Cadastrar novo cliente</button>
                </div>

                <div style="margin-bottom:15px;">
                    <label style="display:block;margin-bottom:8px;font-weight:600;color:#555;"> Mesa (apenas livres)</label>
                    <select id="select-mesa" style="width:100%;">
                        <option value="">-- Selecione uma mesa --</option>
                        ${freeTables.map(t => `<option value="${t.id_mesa}" ${String(t.id_mesa) === String(pendingOrder.id_mesa) ? 'selected' : ''}>Mesa ${t.numero_mesa} (${t.capacidade} lugares)</option>`).join('')}
                    </select>
                    ${freeTables.length === 0 ? '<p style="color:#c33;font-size:12px;margin-top:8px;">⚠ Nenhuma mesa disponível</p>' : ''}
                </div>

                <div style="margin-bottom:15px;">
                    <label style="display:block;margin-bottom:8px;font-weight:600;color:#555;"> Funcionário que atendeu</label>
                    <select id="select-funcionario" style="width:100%;">
                        <option value="">-- Selecione um funcionário --</option>
                        ${staffState.employees.map(f => {
                            const selected = String(f.id_funcionario) === String(pendingOrder.id_funcionario || currentStaffId);
                            return `<option value="${f.id_funcionario}" ${selected ? 'selected' : ''}>${escapeHtml(f.nome_funcionario)}</option>`;
                        }).join('')}
                    </select>
                </div>

                <button type="button" onclick="startNewOrder()" style="width:100%;padding:12px;background:var(--brand);color:white;font-weight:600;"> Criar Pedido com Carrinho</button>
                
                <div id="new-client-form" hidden style="margin-top:15px;padding:15px;background:#f9f9f9;border-radius:6px;border:1px solid #ddd;">
                    <h5 style="margin-bottom:10px;">Novo Cliente</h5>
                    <form onsubmit="createAndSelectClient(event)" style="display:flex;flex-direction:column;gap:10px;">
                        <input type="text" name="nome_cliente" placeholder="Nome completo" required>
                        <input type="text" name="telefone" placeholder="Telefone (opcional)">
                        <input type="date" name="data_nascimento">
                        <div style="display:flex;gap:8px;">
                            <button type="submit" style="flex:1;background:#0f766e;">Cadastrar</button>
                            <button type="button" onclick="hideNewClientForm()" style="flex:1;background:#ddd;color:#666;">Cancelar</button>
                        </div>
                    </form>
                </div>
            </div>`;
    }

    function renderOrderItems() {
        if (!currentOrder) {
            const cartTotal = pendingOrder.items.reduce((sum, item) => sum + Number(item.subtotal || 0), 0);

            return `
                <div class="details">
                    <div class="section-title"><h3>Itens do Pedido (Carrinho)</h3></div>
                    <div class="dish-row">
                        <div>
                            <label style="display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#666;">Prato</label>
                            <select id="dish-select">
                                ${staffState.dishes.map(dish => {
                                    const disabled = Number(dish.estoque) <= 0;
                                    const label = `${escapeHtml(dish.nome_prato)} - ${dish.estoque} em estoque`;
                                    return `<option value="${dish.id_prato}" ${disabled ? 'disabled' : ''}>${label}</option>`;
                                }).join('')}
                            </select>
                        </div>
                        <div>
                            <label style="display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#666;">Qtd</label>
                            <input id="dish-qty" type="number" min="1" value="1" style="text-align:center;">
                        </div>
                        <div>
                            <button type="button" onclick="addDishToCart()">+ Adicionar</button>
                        </div>
                    </div>

                    ${pendingOrder.items.length ? `
                        <table>
                            <thead>
                                <tr>
                                    <th>Prato</th>
                                    <th style="text-align:center;">Qtd</th>
                                    <th style="text-align:right;">Preço</th>
                                    <th style="text-align:right;">Subtotal</th>
                                    <th style="text-align:center;">Ação</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${pendingOrder.items.map(item => `
                                    <tr>
                                        <td>${escapeHtml(item.nome_prato)}</td>
                                        <td style="text-align:center;">${item.quantidade}</td>
                                        <td style="text-align:right;">${money(item.preco_prato)}</td>
                                        <td style="text-align:right;font-weight:600;">${money(item.subtotal)}</td>
                                        <td style="text-align:center;">
                                            <button type="button" class="danger" onclick="removeCartItem(${item.id_prato})" style="padding:4px 8px;font-size:12px;">Remover</button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                        <div style="padding:15px;background:#f0f8ff;border-top:2px solid #bae6fd;margin-top:10px;border-radius:4px; text-align:right;">
                            <div style="font-size:18px;font-weight:700;color:#0369a1;">Total do carrinho: ${money(cartTotal)}</div>
                        </div>
                    ` : '<p class="empty-state">Adicione pratos ao carrinho antes de criar o pedido.</p>'}
                </div>`;
        }

        return `
            <div class="details">
                <div class="section-title"><h3>Itens do Pedido</h3></div>
                <div class="dish-row">
                    <div>
                        <label style="display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#666;">Prato</label>
                        <select id="dish-select">
                            ${staffState.dishes.map(dish => {
                                const disabled = dish.estoque <= 0;
                                const label = `${escapeHtml(dish.nome_prato)} - ${dish.estoque} em estoque`;
                                return `<option value="${dish.id_prato}" ${disabled ? 'disabled' : ''}>${label}</option>`;
                            }).join('')}
                        </select>
                    </div>
                    <div>
                        <label style="display:block;margin-bottom:5px;font-size:12px;font-weight:600;color:#666;">Qtd</label>
                        <input id="dish-qty" type="number" min="1" value="1" style="text-align:center;">
                    </div>
                    <div>
                        <button type="button" onclick="addDishToOrder()">+ Adicionar</button>
                    </div>
                </div>

                <table>
                    <thead>
                        <tr>
                            <th>Prato</th>
                            <th style="text-align:center;">Qtd</th>
                            <th style="text-align:right;">Preço</th>
                            <th style="text-align:right;">Subtotal</th>
                            <th style="text-align:center;">Ação</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${currentOrder.items.map(item => `
                            <tr>
                                <td>${escapeHtml(item.nome_prato)}</td>
                                <td style="text-align:center;">${item.quantidade}</td>
                                <td style="text-align:right;">${money(item.preco_prato)}</td>
                                <td style="text-align:right;font-weight:600;">${money(item.subtotal)}</td>
                                <td style="text-align:center;">
                                    <button type="button" class="danger" onclick="removeOrderItem(${item.id_item})" style="padding:4px 8px;font-size:12px;">Remover</button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
                <div style="padding:15px;background:#f0f8ff;border-top:2px solid #bae6fd;margin-top:10px;border-radius:4px; text-align:right;">
                    <div style="font-size:18px;font-weight:700;color:#0369a1;">Total: ${money(currentOrder.total)}</div>
                </div>
            </div>`;
    }

    function openPaymentModal() {
        if (!currentOrder) return;
        if (currentOrder.items.length === 0) {
            toast('Adicione pelo menos um prato antes de finalizar.', 'error');
            return;
        }

        const modal = document.getElementById('payment-modal');
        const totalBox = document.getElementById('modal-total-value');
        
        if (modal && totalBox) {
            totalBox.textContent = money(currentOrder.total);
            modal.style.display = 'flex';
        }
    }

    function closePaymentModal() {
        const modal = document.getElementById('payment-modal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    async function processPaymentSubmit() {
        if (!currentOrder) return;

        const methodSelect = document.getElementById('payment-method');
        const formaPagamento = methodSelect ? methodSelect.value : 'dinheiro';

        try {
            await api('finalize_order', { 
                id_pedido: currentOrder.id_pedido, 
                status: 'pago',
                forma_pagamento: formaPagamento
            });

            closePaymentModal();
            currentOrder = null;
            toast('Pagamento processado! Mesa liberada automaticamente.');
            await loadStaff();
        } catch (error) {
            toast(error.message, 'error');
        }
    }
    function keepOrderOpen(){

    toast(
        'Pedido mantido em aberto. Ele aparecerá na lista de pedidos em aberto.'
    );

    currentOrder = null;

    loadStaff();
}


    function showNewClientForm() {
        const form = document.querySelector('#new-client-form');
        if (form) form.hidden = false;
    }

    function hideNewClientForm() {
        const form = document.querySelector('#new-client-form');
        if (form) form.hidden = true;
    }

    async function createAndSelectClient(event) {
        event.preventDefault();
        try {
            const newClient = await api('save_client', formData(event.target));
            toast('Cliente cadastrado com sucesso!');
            event.target.reset();
            hideNewClientForm();
            await loadStaff();
            pendingOrder.id_cliente = newClient.id_cliente;
            const selectClient = document.querySelector('#select-client');
            if (selectClient) selectClient.value = newClient.id_cliente;
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    function switchClientTab(event, tabName) {
        event.preventDefault();
        
        const allTabs = document.querySelectorAll('.client-tab');
        const allContents = document.querySelectorAll('.client-tab-content');
        
        allTabs.forEach(tab => {
            tab.classList.remove('active');
            tab.style.color = '#999';
            tab.style.borderBottom = '3px solid transparent';
        });
        allContents.forEach(content => {
            content.style.display = 'none';
        });
        
        event.target.classList.add('active');
        event.target.style.color = '#555';
        event.target.style.borderBottom = '3px solid #0f766e';
        
        const selectedContent = document.getElementById(tabName);
        if (selectedContent) {
            selectedContent.style.display = 'block';
            
            if (tabName === 'search-tab') {
                setTimeout(() => {
                    const searchInput = document.querySelector('#client-search');
                    if (searchInput) searchInput.focus();
                }, 100);
            }
        }
    }

    function searchClients() {
        const searchInput = document.querySelector('#client-search');
        const resultsContainer = document.querySelector('#search-results');
        const searchTerm = (searchInput?.value || '').toLowerCase().trim();
        
        if (!resultsContainer) return;
        
        if (!searchTerm) {
            resultsContainer.innerHTML = '';
            return;
        }
        
        const filtered = (staffState.clients || []).filter(client => {
            const nome = (client.nome_cliente || '').toLowerCase();
            const telefone = (client.telefone || '').toLowerCase();
            return nome.includes(searchTerm) || telefone.includes(searchTerm);
        });
        
        if (filtered.length === 0) {
            resultsContainer.innerHTML = '<div style="padding:12px;text-align:center;color:#999;">Nenhum cliente encontrado</div>';
            return;
        }
        
        resultsContainer.innerHTML = filtered.map(client => `
            <div style="padding:12px;border-bottom:1px solid #e2e8f0;cursor:pointer;hover:background:#f5f5f5;" 
                onclick="selectClientFromSearch(${client.id_cliente}, '${escapeHtml(client.nome_cliente)}')">
                <div style="font-weight:600;color:#0f766e;">${escapeHtml(client.nome_cliente)}</div>
                <div style="font-size:12px;color:#999;">${escapeHtml(client.telefone || 'Sem telefone')}</div>
            </div>
        `).join('');
    }

    function selectClientFromSearch(clientId, clientName) {
        const selectClient = document.querySelector('#select-client');
        if (selectClient) {
            selectClient.value = clientId;
        }
        
        pendingOrder.id_cliente = clientId;
        
        const searchInput = document.querySelector('#client-search');
        if (searchInput) searchInput.value = '';
        
        const resultsContainer = document.querySelector('#search-results');
        if (resultsContainer) resultsContainer.innerHTML = '';
        
        const selectTab = document.querySelector('[data-tab="select-tab"]');
        if (selectTab) {
            selectTab.click();
        }
        
        toast(` Cliente selecionado: ${clientName}`);
    }

    function renderLegacyClients() {
        const container = document.querySelector('#clients');
        if (!container) return;

        container.innerHTML = `
            <div class="section-title"><h3>Lista de Clientes</h3></div>
            <table>
                <thead>
                    <tr>
                        <th>Nome</th>
                        <th>Telefone</th>
                    </tr>
                </thead>
                <tbody>
                    ${staffState.clients.map(c => `
                        <tr>
                            <td>${escapeHtml(c.nome_cliente)}</td>
                            <td>${escapeHtml(c.telefone || 'Não informado')}</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`;
    }
    function viewClient(id) {

        const client = staffState.clients.find(c => Number(c.id_cliente) === Number(id));

        if (!client) return;

        alert(
    `CLIENTE

    Nome: ${client.nome_cliente}

    Telefone: ${client.telefone || "Não informado"}

    Nascimento: ${formatDate(client.data_nascimento)}
    `);
    }

    function renderClients() {
        const container = document.querySelector('#clients');
        if (!container) return;

        const clients = staffState.clients || [];

        container.innerHTML = `
            <div class="clients-header">
                <div class="section-title">
                    <h3>Clientes</h3>
                    <p>Cadastre, pesquise e consulte os dados dos clientes.</p>
                </div>

                <span class="clients-count">
                    ${clients.length} cadastrado${clients.length === 1 ? '' : 's'}
                </span>
            </div>


            <!-- BARRA DE PESQUISA -->
            <div class="search-box" style="margin-bottom:20px;">

                <label>
                    Pesquisar cliente
                </label>

                <input 
                    id="client-search-input"
                    type="search"
                    placeholder="Digite nome ou telefone..."
                    oninput="filterClients(this.value)"
                    autocomplete="off"
                    style="
                        width:100%;
                        padding:12px;
                        border-radius:8px;
                        border:1px solid #ddd;
                    "
                >

            </div>


            <div class="clients-grid">


                <!-- CADASTRAR -->
                <form class="client-form" onsubmit="createClient(event)">

                    <h4>Adicionar cliente</h4>


                    <label>Nome completo</label>

                    <input 
                        type="text"
                        name="nome_cliente"
                        placeholder="Digite o nome"
                        required
                    >


                    <label>Telefone</label>

                    <input 
                        type="tel"
                        name="telefone"
                        placeholder="Telefone"
                    >


                    <label>Data de nascimento</label>

                    <input 
                        type="date"
                        name="data_nascimento"
                    >


                    <button type="submit">
                        + Adicionar cliente
                    </button>

                </form>


                <!-- LISTA -->
                <div class="clients-list">

                    <h4>Clientes cadastrados</h4>

                    <div id="clients-results">
                        ${renderClientsTable(clients)}
                    </div>

                </div>


            </div>
        `;
    }
    function renderClientsTable(clients) {
        if (!clients.length) {
            return '<p class="clients-empty">Nenhum cliente encontrado.</p>';
        }

        return `
        <div class="clients-table-wrap">
            <table>
                <thead>
                    <tr>
                        <th>Nome</th>
                        <th>Telefone</th>
                        <th>Nascimento</th>
                        <th style="text-align:center;">Ações</th>
                    </tr>
                </thead>
                <tbody>
                    ${clients.map(client => `
                        <tr>
                            <td>${escapeHtml(client.nome_cliente)}</td>
                            <td>${escapeHtml(client.telefone || 'Não informado')}</td>
                            <td>${formatDate(client.data_nascimento)}</td>

                            <td style="text-align:center;">
                                <button onclick="viewClient(${client.id_cliente})">
                                    👁 Detalhar
                                </button>

                                <button class="warning"
                                    onclick="editClient(${client.id_cliente})">
                                    ✏ Editar
                                </button>
                            </td>

                        </tr>
                    `).join('')}
                </tbody>
            </table>
        </div>`;
    }

    async function createClient(event) {
        event.preventDefault();
        const button = event.target.querySelector('button[type="submit"]');
        button.disabled = true;
        button.textContent = 'Adicionando...';
        try {
            await api('save_client', formData(event.target));
            event.target.reset();
            toast('Cliente adicionado com sucesso!');
            await loadStaff();
        } catch (error) {
            toast(error.message, 'error');
        } finally {
            button.disabled = false;
            button.textContent = '+ Adicionar cliente';
        }
    }
    function editClient(id) {

        const client = staffState.clients.find(
            c => Number(c.id_cliente) === Number(id)
        );

        if (!client) {
            toast('Cliente não encontrado', 'error');
            return;
        }


        const container = document.querySelector('#clients');

        container.innerHTML = `
            <div class="section-title">
                <h3>Editar Cliente</h3>
            </div>

            <form onsubmit="updateClient(event, ${client.id_cliente})" 
                class="client-form">

                <label>Nome completo</label>
                <input 
                    type="text"
                    name="nome_cliente"
                    value="${escapeHtml(client.nome_cliente)}"
                    required
                >

                <label>Telefone</label>
                <input 
                    type="text"
                    name="telefone"
                    value="${escapeHtml(client.telefone || '')}"
                >

                <label>Data de nascimento</label>
                <input 
                    type="date"
                    name="data_nascimento"
                    value="${client.data_nascimento || ''}"
                >

                <button type="submit">
                     Salvar alteração
                </button>

                <button 
                    type="button"
                    onclick="loadStaff()"
                    style="background:#999">
                    Cancelar
                </button>

            </form>
        `;
    }async function updateClient(event, id) {

        event.preventDefault();

        const form = event.target;

        const data = {
            id_cliente: id,
            nome_cliente: form.nome_cliente.value,
            telefone: form.telefone.value,
            data_nascimento: form.data_nascimento.value
        };


        try {

            await api('save_client', data);

            toast('Cliente atualizado com sucesso!');

            await loadStaff();

        } catch(error){

            toast(error.message,'error');

        }
    }
    function renderSearch() {
        const container = document.querySelector('#search');
        if (!container) return;
        container.innerHTML = `
            <div class="section-title search-title"><h3>Pesquisa de clientes</h3><p>Encontre rapidamente um cliente pelo nome ou telefone.</p></div>
            <div class="search-box">
                <label for="client-search">Buscar cliente</label>
                <div class="search-input-wrap"><span aria-hidden="true">⌕</span><input id="client-search" type="search" placeholder="Ex.: Maria ou (11) 99999-9999" oninput="filterClients(this.value)" autocomplete="off"></div>
                <small id="search-results-count">Digite algo para iniciar a pesquisa.</small>
            </div>
            <div id="search-results" class="search-results"></div>`;
    }

    function filterClients(query) {
        const normalizedQuery = String(query || '').trim().toLocaleLowerCase('pt-BR');
        const results = document.querySelector('#clients-results');
        const count = document.querySelector('#search-results-count');
        if (!results || !count) return;
        if (!normalizedQuery) {
            results.innerHTML = '';
            count.textContent = 'Digite algo para iniciar a pesquisa.';
            return;
        }
        const matches = (staffState.clients || []).filter(client => {
            const name = String(client.nome_cliente || '').toLocaleLowerCase('pt-BR');
            const phone = String(client.telefone || '').replace(/\D/g, '');
            const searchPhone = normalizedQuery.replace(/\D/g, '');
            return name.includes(normalizedQuery) || (searchPhone && phone.includes(searchPhone));
        });
        count.textContent = `${matches.length} cliente${matches.length === 1 ? '' : 's'} encontrado${matches.length === 1 ? '' : 's'}.`;
        results.innerHTML = matches.length ? renderClientsTable(matches) : '<p class="clients-empty">Nenhum cliente encontrado para esta busca.</p>';
    }

    function formatDate(value) {
        if (!value) return 'Não informado';
        const [year, month, day] = String(value).slice(0, 10).split('-');
        return year && month && day ? `${day}/${month}/${year}` : 'Não informado';
    }

    async function startNewOrder() {
        syncPendingOrderFromForm();

        const clientId = Number(pendingOrder.id_cliente);
        const mesaId = Number(pendingOrder.id_mesa);
        const funcionarioId = Number(pendingOrder.id_funcionario);

        if (!clientId) { toast('Selecione um cliente', 'error'); return; }
        if (!mesaId) { toast('Selecione uma mesa', 'error'); return; }
        if (!funcionarioId) { toast('Selecione qual funcionário atendeu', 'error'); return; }
        if (!pendingOrder.items.length) { toast('Adicione itens no carrinho antes de criar o pedido.', 'error'); return; }

        for (const cartItem of pendingOrder.items) {
            const dish = staffState.dishes.find(d => Number(d.id_prato) === Number(cartItem.id_prato));
            if (!dish) {
                toast(`Prato removido do cardápio: ${cartItem.nome_prato}`, 'error');
                return;
            }
            if (Number(cartItem.quantidade) > Number(dish.estoque)) {
                toast(`Estoque insuficiente para ${dish.nome_prato}. Disponível: ${dish.estoque}`, 'error');
                return;
            }
        }

        try {
            currentOrder = await api('create_order', {
                id_cliente: clientId,
                id_mesa: mesaId,
                id_funcionario: funcionarioId,
                status: 'aberto',
                data_pedido: new Date().toISOString().slice(0, 10)
            });

            for (const cartItem of pendingOrder.items) {
                await api('add_order_item', {
                    id_pedido: currentOrder.id_pedido,
                    id_prato: Number(cartItem.id_prato),
                    quantidade: Number(cartItem.quantidade)
                });
            }

            currentOrder = await api('order', null, { id: currentOrder.id_pedido });
            pendingOrder = {
                id_cliente: '',
                id_mesa: '',
                id_funcionario: '',
                items: [],
            };

            toast('Pedido criado com sucesso!');
            await loadStaff();
        } catch (error) {
            toast('X ' + error.message, 'error');
        }
    }

    function syncPendingOrderFromForm() {
        if (currentOrder) return;

        const clientEl = document.querySelector('#select-client');
        const mesaEl = document.querySelector('#select-mesa');
        const employeeEl = document.querySelector('#select-funcionario');

        if (clientEl) pendingOrder.id_cliente = clientEl.value;
        if (mesaEl) pendingOrder.id_mesa = mesaEl.value;
        if (employeeEl) pendingOrder.id_funcionario = employeeEl.value;
    }

    function addDishToCart() {
        syncPendingOrderFromForm();

        const dishId = Number(document.querySelector('#dish-select')?.value || 0);
        const qty = Number(document.querySelector('#dish-qty')?.value || 0);
        const dish = staffState.dishes.find(item => Number(item.id_prato) === dishId);

        if (!dish || qty <= 0) {
            toast('Selecione prato e quantidade válidos.', 'error');
            return;
        }

        const existing = pendingOrder.items.find(item => Number(item.id_prato) === dishId);
        const currentQty = existing ? Number(existing.quantidade) : 0;
        const newQty = currentQty + qty;

        if (newQty > Number(dish.estoque)) {
            toast(`Estoque insuficiente. Disponível: ${dish.estoque}`, 'error');
            return;
        }

        if (existing) {
            existing.quantidade = newQty;
            existing.subtotal = Number(existing.preco_prato) * newQty;
        } else {
            pendingOrder.items.push({
                id_prato: dish.id_prato,
                nome_prato: dish.nome_prato,
                preco_prato: Number(dish.preco_prato),
                quantidade: qty,
                subtotal: Number(dish.preco_prato) * qty,
            });
        }

        toast('Item adicionado ao carrinho.');
        renderOrderBuilder();
    }

    function removeCartItem(dishId) {
        syncPendingOrderFromForm();
        pendingOrder.items = pendingOrder.items.filter(item => Number(item.id_prato) !== Number(dishId));
        toast('Item removido do carrinho.');
        renderOrderBuilder();
    }

    async function addDishToOrder() {
        if (!currentOrder) {
            toast('Crie o pedido antes de adicionar pratos.', 'error');
            return;
        }

        const dishId = Number(document.querySelector('#dish-select').value);
        const qty = Number(document.querySelector('#dish-qty').value);
        const dish = staffState.dishes.find(item => Number(item.id_prato) === dishId);

        if (!dish || qty <= 0) {
            toast('Selecione prato e quantidade válidos.', 'error');
            return;
        }
        if (qty > Number(dish.estoque)) {
            toast(`Estoque insuficiente. Disponível: ${dish.estoque}`, 'error');
            return;
        }

        try {
            currentOrder = await api('add_order_item', {
                id_pedido: currentOrder.id_pedido,
                id_prato: dishId,
                quantidade: qty
            });
            document.querySelector('#dish-qty').value = 1;
            toast('Prato adicionado ao pedido.');
            await loadStaff();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    async function removeOrderItem(id) {
        try {
            currentOrder = await api('remove_order_item', { id_item: id });
            toast('Prato removido e estoque restaurado.');
            await loadStaff();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

    async function cancelOrder() {
        if (!currentOrder) return;
        if (!confirm('Tem certeza que deseja cancelar este pedido?')) return;

        try {
            await api('delete_order', { id_pedido: currentOrder.id_pedido });
            currentOrder = null;
            toast('Pedido cancelado e estoque restaurado.');
            await loadStaff();
        } catch (error) {
            toast(error.message, 'error');
        }
    }

 function renderTables() {
    const container = document.querySelector('#tables');
    if (!container) return;


    container.innerHTML = `
        <div class="section-title">
            <h3>Mesas</h3>
        </div>


        <div style="
            display:grid;
            grid-template-columns:repeat(auto-fill,minmax(280px,1fr));
            gap:20px;
        ">

        ${staffState.tables.map(table => {

         
            const order = (staffState.orders || []).find(order =>
                Number(order.id_mesa) === Number(table.id_mesa)
                &&
                isOpenOrderStatus(order.status)
            );


            const occupied = !!order;


            return `

            <div style="
                background:${occupied ? '#fff7ed' : '#f1f5f9'};
                border:2px solid ${occupied ? '#f97316' : '#cbd5e1'};
                border-radius:10px;
                padding:18px;
            ">


                <h3 style="
                    margin-bottom:10px;
                    color:#333;
                ">
                    Mesa ${table.numero_mesa}
                </h3>


                <p>
                    <strong>Capacidade:</strong>
                    ${table.capacidade} lugares
                </p>


                <p>
                    <strong>Status:</strong>
                    <span class="badge ${occupied ? 'danger':'ok'}">
                        ${occupied ? 'OCUPADA':'LIVRE'}
                    </span>
                </p>



                ${
                occupied ?

                `

                <hr style="margin:15px 0;">


                <h4 style="color:#ea580c;">
                    Pedido Atual
                </h4>


                <p>
                    <strong>Nº Pedido:</strong>
                    #${order.id_pedido}
                </p>


                <p>
                    <strong>Cliente:</strong>
                    ${escapeHtml(order.nome_cliente || 'Não informado')}
                </p>


                <p>
                    <strong>Atendido por:</strong>
                    ${escapeHtml(order.nome_funcionario || 'Não informado')}
                </p>


                <p>
                    <strong>Data:</strong>
                    ${formatDate(order.data_pedido)}
                </p>


                <p>
                    <strong>Total:</strong>
                    ${money(order.total || 0)}
                </p>


                <button 
                    onclick="resumeOrder(${order.id_pedido})"
                    style="
                        width:100%;
                        margin-top:10px;
                    ">
                    👁 Abrir Pedido
                </button>
                `
                :
                `
                <p style="
                    margin-top:15px;
                    color:#16a34a;
                ">
                    ✓ Disponível para novo pedido
                </p>
                `
                }
            </div>
            `;

        }).join('')}
        </div>
    `;
}
    async function setTable(id, status) {
        try {
            await api('set_table_status', { id_mesa: id, status });
            toast('Mesa reservada com sucesso.');
            await loadStaff();
        } catch (error) {
            toast(error.message, 'error');
        }
    }
    function renderStock() {
        const container = document.querySelector('#stock');
        if (!container) return;

        container.innerHTML = `
            <div class="section-title"><h3>Disponibilidade de Pratos (Consulta)</h3></div>
            <table>
                <thead>
                    <tr>
                        <th>Prato</th>
                        <th style="text-align:center;">Disponível</th>
                    </tr>
                </thead>
                <tbody>
                    ${staffState.dishes.map(d => `
                        <tr>
                            <td>${escapeHtml(d.nome_prato)}</td>
                            <td style="text-align:center;font-weight:600;color:${d.estoque > 5 ? '#16a34a' : '#dc2626'};">${d.estoque} unidades</td>
                        </tr>
                    `).join('')}
                </tbody>
            </table>`;
    }
