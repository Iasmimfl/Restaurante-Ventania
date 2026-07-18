const API = '../backend/api.php';

const money = value => Number(value || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL'
});

async function api(action, data = null, query = {}) {
    const params = new URLSearchParams({ action, ...normalizeQuery(query) });
    
    const options = {
        method: data === null ? 'GET' : 'POST',
        headers: {}
    };

    if (data !== null) {
        if (data instanceof FormData) {
            options.body = data;
        } else {
            // Se for um objeto comum, transforma em JSON
            options.headers['Content-Type'] = 'application/json';
            options.body = JSON.stringify(data);
        }
    }

    const response = await fetch(`${API}?${params}`, options);
    const raw = await response.text();

    let payload;
    try {
        payload = JSON.parse(raw);
    } catch {
        throw new Error(`Resposta invalida da API (HTTP ${response.status}).`);
    }

    if (!response.ok || !payload.ok) {
        throw new Error(payload.message || 'Erro na operacao.');
    }
    return payload.data;
}

function normalizeQuery(query) {
    if (!query) {
        return {};
    }

    if (query instanceof URLSearchParams) {
        return Object.fromEntries(query.entries());
    }

    if (query instanceof FormData) {
        return Object.fromEntries(query.entries());
    }

    return query;
}

function toast(message, type = 'ok') {
    const el = document.querySelector('#toast');
    if (!el) return;
    
    el.textContent = message;
    el.className = `toast show ${type === 'error' ? 'error' : ''}`;
    window.setTimeout(() => el.className = 'toast', 3200);
}

function formData(form) {
    return new FormData(form);
}

function statusBadge(status) {
    const normalized = String(status || '').toLowerCase();
    const cls = normalized.includes('livre') || normalized.includes('pago') || normalized.includes('final')
        ? 'ok'
        : normalized.includes('reserv') || normalized.includes('aberto')
            ? 'warn'
            : 'danger';
    return `<span class="badge ${cls}">${status || 'sem status'}</span>`;
}

function options(rows, valueKey, labelKey, selected = '') {
    return rows.map(row => {
        const value = row[valueKey];
        const label = row[labelKey];
        return `<option value="${value}" ${String(value) === String(selected) ? 'selected' : ''}>${label}</option>`;
    }).join('');
}

function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    }[char]));
}