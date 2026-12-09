const api = {
  async get(caminho, params = {}) {
    const qs = new URLSearchParams(limpar(params)).toString();
    return requisitar(caminho + (qs ? '?' + qs : ''));
  },
  async post(caminho, dados = {}) {
    return requisitar(caminho, { method: 'POST', body: new URLSearchParams(limpar(dados)) });
  },
  async put(caminho, dados = {}) {
    return requisitar(caminho, { method: 'PUT', body: new URLSearchParams(limpar(dados)) });
  },
  async delete(caminho) {
    return requisitar(caminho, { method: 'DELETE' });
  },
};

function limpar(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null));
}

async function requisitar(caminho, opcoes) {
  let resp;
  try {
    resp = await fetch(caminho, opcoes);
  } catch (e) {
    ui.conexao(false);
    ui.toast('Sem conexão com o servidor', true);
    throw e;
  }
  ui.conexao(true);
  return tratar(resp);
}

async function tratar(resp) {
  const json = await resp.json();
  if (!resp.ok) {
    ui.toast(json.erro || 'Erro inesperado', true);
    throw new Error(json.erro);
  }
  return json;
}

const ui = {
  // Nomes de coluna que vêm do banco e ficam melhores com um rótulo humano.
  ROTULOS: {
    id_log: 'Nº', usuario_banco: 'Usuário', numero_dose: 'Dose', status_anterior: 'Antes',
    status_novo: 'Depois', data_alteracao: 'Quando', estoque_do_lote: 'Estoque do lote',
    data_aplicacao: 'Data da aplicação', data_prevista: 'Data prevista', id_lote: 'Lote',
    id_profissional: 'Profissional', local_anatomico: 'Local anatômico', cns: 'CNS', cnes: 'CNES', ubs: 'UBS',
  },

  rotulo(c) {
    if (ui.ROTULOS[c]) return ui.ROTULOS[c];
    const t = String(c).replace(/_/g, ' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  },

  toast(msg, erro = false) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.className = erro ? 'mostrar erro' : 'mostrar';
    clearTimeout(ui._timer);
    ui._timer = setTimeout(() => (t.className = erro ? 'erro' : ''), 4000);
  },

  conexao(ok) {
    const el = document.getElementById('status-banco');
    if (!el || el.dataset.ok === String(ok)) return;
    el.dataset.ok = String(ok);
    el.textContent = ok ? 'Banco de dados conectado' : 'Sem conexão com o servidor';
  },

  esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  // AAAA-MM-DD → DD/MM/AAAA; AAAA-MM-DDTHH:MM(:SS) → DD/MM/AAAA HH:MM. Outros valores passam direto.
  data(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(String(v ?? ''));
    if (!m) return v;
    return `${m[3]}/${m[2]}/${m[1]}${m[4] ? ` ${m[4]}:${m[5]}` : ''}`;
  },

  celula(coluna, v) {
    if (v === null || v === undefined) return '<td class="vazio">—</td>';
    // inteiros pequenos (anos, números de dose) ficam sem separador de milhar
    if (typeof v === 'number') return `<td class="num">${Number.isInteger(v) && Math.abs(v) < 10000 ? v : ui.esc(charts.num(v))}</td>`;
    if (/status|situacao/.test(coluna) && ui.CLASSE_SELO[v] !== undefined) return `<td>${ui.selo(v)}</td>`;
    return `<td>${ui.esc(ui.data(v))}</td>`;
  },

  tabela(linhas) {
    if (!linhas.length) return '<p class="vazio">Nenhum resultado.</p>';
    const cols = Object.keys(linhas[0]);
    const num = c => typeof linhas[0][c] === 'number' ? ' class="num"' : '';
    return `<div class="tabela-env"><table><thead><tr>${cols.map(c => `<th${num(c)}>${ui.esc(ui.rotulo(c))}</th>`).join('')}</tr></thead><tbody>${
      linhas.map(l => `<tr>${cols.map(c => ui.celula(c, l[c])).join('')}</tr>`).join('')
    }</tbody></table></div>`;
  },

  CLASSE_SELO: {
    'VENCIDO': 'critico', 'VENCE EM 30 DIAS': 'alerta', 'VENCE EM ATÉ 30 DIAS': 'alerta', 'VÁLIDO': 'bom',
    'ATRASADA': 'critico', 'APLICADA': 'bom', 'PENDENTE': 'info', 'CANCELADA': '',
    'SÓ ESTOQUE': '', 'SÓ APLICAÇÕES': 'alerta', 'ESTOQUE E APLICAÇÕES': 'bom',
  },

  selo(situacao) {
    return `<span class="selo ${ui.CLASSE_SELO[situacao] ?? ''}">${ui.esc(situacao)}</span>`;
  },

  opcoes(lista, valor, texto) {
    return lista.map(x => `<option value="${ui.esc(x[valor])}">${ui.esc(x[texto])}</option>`).join('');
  },

  lerForm(form) { return Object.fromEntries(new FormData(form)); },

  // Cabeçalho comum das telas: numeração editorial, título e linha de apoio.
  cabecalho({ num, sobre, titulo, lede = '', acoes = '' }) {
    return `<header class="pagina-topo">
      <div>
        <p class="sobretitulo"><span>${ui.esc(num)}</span>${ui.esc(sobre)}</p>
        <h2>${titulo}</h2>
        ${lede ? `<p class="lede">${lede}</p>` : ''}
      </div>
      ${acoes}
    </header>`;
  },

  // Campo com rótulo visível (o placeholder sozinho não serve de rótulo).
  campo(rotulo, controle, classe = '', atributos = '') {
    return `<label class="campo ${classe}" ${atributos}><span>${ui.esc(rotulo)}</span>${controle}</label>`;
  },

  iniciais(nome) {
    const p = String(nome ?? '').trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p.at(-1)[0] : '')).toUpperCase();
  },

  pessoa(nome, detalhe = '') {
    return `<span class="pessoa"><span class="avatar" aria-hidden="true">${ui.esc(ui.iniciais(nome))}</span>
      <span><b>${ui.esc(nome)}</b>${detalhe ? `<small>${ui.esc(detalhe)}</small>` : ''}</span></span>`;
  },

  semMovimento: matchMedia('(prefers-reduced-motion: reduce)'),

  // Conta de 0 até o valor (só em momentos raros, como a abertura do painel).
  contar(el, valor, { dur = 1400, sufixo = '' } = {}) {
    const fim = Number(valor) || 0;
    if (ui.semMovimento.matches) { el.textContent = charts.num(fim) + sufixo; return; }
    const t0 = performance.now();
    const passo = t => {
      const p = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - p, 4);
      el.textContent = charts.num(Math.round(fim * e)) + sufixo;
      if (p < 1) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  },
};
