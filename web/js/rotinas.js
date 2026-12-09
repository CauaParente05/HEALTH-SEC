const rotinas = {
  ubs: [],
  vacinas: [],
  dosesAplicaveis: [],

  async carregar() {
    const aba = document.getElementById('aba-rotinas');
    [rotinas.ubs, rotinas.vacinas] = await Promise.all([api.get('/api/dashboard/ubs'), api.get('/api/vacinas')]);
    const ubsOpc = ui.opcoes(rotinas.ubs, 'cnes', 'nome');
    const vacOpc = ui.opcoes(rotinas.vacinas, 'codigo_vacina', 'nome');
    const hoje = new Date().toISOString().slice(0, 10);

    aba.innerHTML = `
      ${ui.cabecalho({
        num: '07', sobre: 'Sala de vacina', titulo: 'Operações',
        lede: 'O dia a dia da sala: aplicar e cancelar doses, dar baixa no estoque e conferir as regras que o sistema aplica sozinho. Tudo o que grava fica registrado no histórico.',
      })}

      <div class="rotinas">
        <article class="rotina larga destaque">
          <div class="rotina-topo"><span class="tipo">Ação</span><h3>Registrar aplicação de dose</h3></div>
          <p class="pergunta">Escolha a UBS, a dose pendente, o lote e quem aplicou. A dose passa a constar como aplicada hoje,
            o estoque do lote perde uma unidade e a mudança entra no histórico de alterações.</p>
          <form id="form-pr-aplicar" class="form-grade">
            ${ui.campo('UBS da aplicação', `<select name="cnes" required><option value="">Selecione</option>${ubsOpc}</select>`)}
            ${ui.campo('Dose pendente', '<select name="dose" required disabled><option value="">Escolha a UBS primeiro</option></select>', 'largo')}
            ${ui.campo('Lote', '<select name="id_lote" required disabled><option value="">Lote</option></select>')}
            ${ui.campo('Profissional', '<select name="id_profissional" required disabled><option value="">Profissional</option></select>')}
            ${ui.campo('Local anatômico', '<input name="local_anatomico" placeholder="Ex.: deltoide esquerdo" maxlength="30">')}
            <div class="form-acoes">
              <button type="button" id="btn-cancelar-dose" class="perigo">Cancelar a dose</button>
              <button type="submit">Registrar aplicação</button>
            </div>
          </form>
          <p class="nota">Aparecem só as doses pendentes de pacientes desta UBS cuja vacina tem estoque dentro da validade aqui.
            "Cancelar a dose" marca a dose como cancelada, e isso também fica no histórico.</p>
          <div id="res-pr-aplicar"></div>
        </article>

        <article class="rotina larga">
          <div class="rotina-topo"><span class="tipo">Ação</span><h3>Baixa de estoque por validade</h3></div>
          <p class="pergunta">Dá baixa de uma quantidade de doses começando pelo lote que vence primeiro, lote a lote,
            para que nada se perca por vencimento.</p>
          <form id="form-pr-fifo" class="form-linha">
            ${ui.campo('UBS', `<select name="cnes" required><option value="">Selecione</option>${ubsOpc}</select>`)}
            ${ui.campo('Vacina', `<select name="codigo_vacina" required><option value="">Selecione</option>${vacOpc}</select>`, 'largo')}
            ${ui.campo('Quantidade', '<input name="quantidade" type="number" min="1" inputmode="numeric" required>', 'estreito')}
            <button type="submit">Dar baixa</button>
          </form>
          <div id="res-pr-fifo"></div>
        </article>

        <article class="rotina">
          <div class="rotina-topo"><span class="tipo">Verificação</span><h3>Situação de uma dose</h3></div>
          <p class="pergunta">Uma dose pendente cuja data prevista já passou conta como atrasada. Teste com uma situação e uma data:</p>
          <form id="form-fn-situacao" class="form-linha">
            ${ui.campo('Situação registrada', `<select name="status" required>
                <option value="PENDENTE">Pendente</option>
                <option value="APLICADA">Aplicada</option>
                <option value="CANCELADA">Cancelada</option>
              </select>`)}
            ${ui.campo('Data prevista', `<input name="data_prevista" type="date" value="${hoje}" required>`)}
            <button type="submit" class="secundario">Verificar</button>
            <span id="res-fn-situacao" class="resultado-rotina" aria-live="polite"></span>
          </form>
          <h4>Em todas as doses registradas</h4>
          <form id="form-fn-situacao-ubs" class="form-linha">
            ${ui.campo('UBS do paciente', `<select name="cnes"><option value="">Todas</option>${ubsOpc}</select>`)}
          </form>
          <div id="graf-fn-situacao"></div>
        </article>

        <article class="rotina">
          <div class="rotina-topo"><span class="tipo">Indicador</span><h3>Saldo aplicável por vacina</h3></div>
          <p class="pergunta">Quanto do estoque de cada vacina ainda pode ser usado na UBS, contando só lotes dentro da validade.
            A diferença para o saldo total são doses em lotes vencidos.</p>
          <form id="form-fn-saldo" class="form-linha">
            ${ui.campo('UBS', `<select name="cnes" required>${ubsOpc}</select>`)}
          </form>
          <div id="graf-fn-saldo"></div>
        </article>

        <article class="rotina larga">
          <div class="rotina-topo"><span class="tipo">Regra automática</span><h3>Bloqueio de lote vencido</h3></div>
          <p class="pergunta">O sistema recusa sozinho o cadastro de um lote com validade já expirada.
            Teste a regra: a simulação é sempre desfeita e nada fica gravado.</p>
          <form id="form-trg-lote" class="form-linha">
            ${ui.campo('Vacina', `<select name="codigo_vacina" required>${vacOpc}</select>`, 'largo')}
            ${ui.campo('Validade', '<input name="data_validade" type="date" required>')}
            <button type="submit" class="secundario">Testar regra</button>
          </form>
          <div id="res-trg-lote" aria-live="polite"></div>
        </article>

        <article class="rotina larga">
          <div class="rotina-topo"><span class="tipo">Auditoria</span><h3>Histórico de alterações</h3></div>
          <p class="pergunta">Toda mudança de situação de uma dose é registrada automaticamente, com data e responsável.
            Últimas 100 alterações:</p>
          <button type="button" id="btn-log" class="secundario">Atualizar histórico</button>
          <div id="res-log"></div>
        </article>
      </div>`;

    rotinas.ligar();
    await Promise.all([rotinas.situacaoRegistradas(), rotinas.saldo(), rotinas.log()]);
  },

  ligar() {
    const $ = id => document.getElementById(id);
    const enviar = (id, fn) => $(id).addEventListener('submit', e => { e.preventDefault(); fn(ui.lerForm(e.currentTarget)).catch(console.error); });

    enviar('form-fn-situacao', async d => {
      const r = await api.get('/api/rotinas/fn-situacao-dose', d);
      $('res-fn-situacao').innerHTML = `<span class="seta" aria-hidden="true">→</span> ${ui.selo(r.situacao)}`;
    });
    $('form-fn-situacao-ubs').addEventListener('change', () => rotinas.situacaoRegistradas());
    $('form-fn-saldo').addEventListener('change', () => rotinas.saldo());

    const fAplicar = $('form-pr-aplicar');
    fAplicar.elements.cnes.addEventListener('change', () => rotinas.carregarDoses());
    fAplicar.elements.dose.addEventListener('change', () => rotinas.carregarLotes());
    enviar('form-pr-aplicar', d => rotinas.aplicar(d));
    $('btn-cancelar-dose').addEventListener('click', () => rotinas.cancelar().catch(console.error));

    enviar('form-pr-fifo', async d => {
      if (!(await modal.confirmar(`Dar baixa de ${d.quantidade} dose(s) no estoque? A alteração fica gravada.`))) return;
      const r = await api.post('/api/rotinas/pr-baixa-estoque-fifo', d);
      $('res-pr-fifo').innerHTML = rotinas.mostrarFifo(r);
    });

    enviar('form-trg-lote', async d => {
      const r = await api.post('/api/rotinas/testar-lote-vencido', d);
      $('res-trg-lote').innerHTML = `<p class="consulta-mensagem ${r.bloqueado ? 'erro' : 'sucesso'}">
        <b>${r.bloqueado ? 'Bloqueado pela regra' : 'Aceito'}</b> ${ui.esc(r.mensagem)}</p>`;
    });
    $('btn-log').addEventListener('click', () => rotinas.log().catch(console.error));
  },

  async situacaoRegistradas() {
    const cnes = document.querySelector('#form-fn-situacao-ubs [name="cnes"]').value || undefined;
    const linhas = await api.get('/api/rotinas/fn-situacao-dose/registradas', { cnes });
    const itens = linhas.map(l => ({
      rotulo: dashboard.SITUACOES[l.situacao]?.nome ?? l.situacao,
      cor: dashboard.SITUACOES[l.situacao]?.cor ?? 'var(--neutro)',
      valor: Number(l.doses), pct: Number(l.percentual),
    }));
    document.getElementById('graf-fn-situacao').innerHTML = itens.length
      ? `<figure class="sem-borda">${charts.barrasH({ itens, rotulo: 'Doses por situação' })}</figure>`
      : '<p class="vazio aviso">Sem doses.</p>';
  },

  async saldo() {
    const cnes = document.querySelector('#form-fn-saldo [name="cnes"]').value;
    const linhas = (await api.get('/api/rotinas/fn-saldo-aplicavel', { cnes }))
      .filter(l => Number(l.saldo_total) > 0);
    const alvo = document.getElementById('graf-fn-saldo');
    if (!linhas.length) { alvo.innerHTML = '<p class="vazio aviso">Esta UBS não tem estoque.</p>'; return; }

    const aplicavel = linhas.reduce((s, l) => s + Number(l.saldo_aplicavel), 0);
    const total = linhas.reduce((s, l) => s + Number(l.saldo_total), 0);
    const itens = linhas.map(l => ({
      rotulo: l.vacina.length > 14 ? l.vacina.slice(0, 13) + '…' : l.vacina,
      cor: Number(l.saldo_aplicavel) < Number(l.saldo_total) ? 'var(--critico)' : 'var(--serie-1)',
      valor: Number(l.saldo_aplicavel),
      pct: aplicavel ? Number((100 * Number(l.saldo_aplicavel) / aplicavel).toFixed(1)) : 0,
    }));
    alvo.innerHTML = `
      <div class="cards mini">
        <div class="kpi bom"><span class="kpi-rotulo">Saldo aplicável</span><b class="kpi-valor">${charts.num(aplicavel)}</b></div>
        <div class="kpi"><span class="kpi-rotulo">Saldo total</span><b class="kpi-valor">${charts.num(total)}</b></div>
        <div class="kpi critico"><span class="kpi-rotulo">Em lotes vencidos</span><b class="kpi-valor">${charts.num(total - aplicavel)}</b></div>
      </div>
      <figure class="sem-borda">${charts.barrasH({ itens, rotulo: 'Saldo aplicável por vacina' })}
        ${charts.legenda([{ nome: 'Todo o estoque é aplicável', cor: 'var(--serie-1)' }, { nome: 'Parte do estoque está vencida', cor: 'var(--critico)' }])}
        <details><summary>Ver dados</summary>${ui.tabela(linhas.map(l => ({ Vacina: l.vacina, 'Saldo aplicável': l.saldo_aplicavel, 'Saldo total': l.saldo_total })))}</details>
      </figure>`;
  },

  async carregarDoses() {
    const f = document.getElementById('form-pr-aplicar');
    const cnes = f.elements.cnes.value;
    for (const n of ['dose', 'id_lote', 'id_profissional']) f.elements[n].disabled = !cnes;
    if (!cnes) return;

    const [doses, profs] = await Promise.all([
      api.get('/api/rotinas/doses-aplicaveis', { cnes }),
      api.get('/api/profissionais', { cnes }),
    ]);
    rotinas.dosesAplicaveis = doses;
    f.elements.dose.innerHTML = `<option value="">${doses.length ? `Selecione (${doses.length} pendentes)` : 'Nenhuma dose aplicável nesta UBS'}</option>` +
      doses.map((d, i) => `<option value="${i}">${ui.esc(d.paciente)} · ${ui.esc(d.vacina)} dose ${d.numero_dose} · prevista ${ui.esc(ui.data(d.data_prevista))}${d.situacao === 'ATRASADA' ? ' (atrasada)' : ''}</option>`).join('');
    f.elements.id_profissional.innerHTML = '<option value="">Profissional</option>' +
      profs.map(p => `<option value="${ui.esc(p.id_profissional)}">${ui.esc(p.nome)} (${ui.esc(profissionais.CARGOS[p.cargo] ?? p.cargo)})</option>`).join('');
    f.elements.id_lote.innerHTML = '<option value="">Lote</option>';
  },

  async carregarLotes() {
    const f = document.getElementById('form-pr-aplicar');
    const d = rotinas.dosesAplicaveis[f.elements.dose.value];
    if (!d) { f.elements.id_lote.innerHTML = '<option value="">Lote</option>'; return; }
    const lotes = await api.get('/api/rotinas/lotes-aplicaveis', { cnes: f.elements.cnes.value, codigo_vacina: d.codigo_vacina });
    f.elements.id_lote.innerHTML = lotes.map(l =>
      `<option value="${ui.esc(l.id_lote)}">${ui.esc(l.numero_lote)} · vence ${ui.esc(ui.data(l.data_validade))} · ${ui.esc(l.quantidade_disponivel)} em estoque</option>`).join('');
  },

  doseEscolhida() {
    const f = document.getElementById('form-pr-aplicar');
    const d = rotinas.dosesAplicaveis[f.elements.dose.value];
    if (!d) ui.toast('Escolha a UBS e uma dose pendente', true);
    return d;
  },

  async aplicar(dados) {
    const d = rotinas.doseEscolhida();
    if (!d) return;
    const r = await api.post('/api/rotinas/pr-registrar-aplicacao-dose', {
      ...dados, dose: undefined, cns: d.cns, codigo_vacina: d.codigo_vacina, numero_dose: d.numero_dose,
    });
    rotinas.mostrarAntesDepois(r, `${d.paciente} · ${d.vacina} dose ${d.numero_dose}`);
    ui.toast('Aplicação registrada');
    await Promise.all([rotinas.carregarDoses(), rotinas.log(), rotinas.situacaoRegistradas(), rotinas.saldo()]);
  },

  async cancelar() {
    const d = rotinas.doseEscolhida();
    if (!d || !(await modal.confirmar(`Cancelar a dose ${d.numero_dose} de ${d.vacina} de ${d.paciente}?`))) return;
    const r = await api.post('/api/rotinas/cancelar-dose', { cns: d.cns, codigo_vacina: d.codigo_vacina, numero_dose: d.numero_dose });
    rotinas.mostrarAntesDepois(r, `${d.paciente} · ${d.vacina} dose ${d.numero_dose}`);
    ui.toast('Dose cancelada');
    await Promise.all([rotinas.carregarDoses(), rotinas.log(), rotinas.situacaoRegistradas()]);
  },

  mostrarAntesDepois(r, titulo) {
    const campos = Object.keys(r.depois).filter(c => c !== 'estoque_do_lote' || r.antes[c] !== null);
    const valor = (c, v) => v === null || v === undefined ? '—'
      : /status|situacao/.test(c) && ui.CLASSE_SELO[v] !== undefined ? ui.selo(v) : ui.esc(ui.data(v));
    document.getElementById('res-pr-aplicar').innerHTML = `
      <div class="resultado-bloco">
        <h4>${ui.esc(titulo)}</h4>
        <div class="tabela-env"><table class="antes-depois">
          <thead><tr><th>Campo</th><th>Antes</th><th>Depois</th></tr></thead>
          <tbody>${campos.map(c => {
            const mudou = String(r.antes[c]) !== String(r.depois[c]);
            return `<tr class="${mudou ? 'mudou' : ''}"><td>${ui.esc(ui.rotulo(c))}</td><td>${valor(c, r.antes[c])}</td><td>${valor(c, r.depois[c])}</td></tr>`;
          }).join('')}</tbody>
        </table></div>
        <h4>Registrado no histórico de alterações</h4>
        ${ui.tabela(r.log)}
      </div>`;
  },

  mostrarFifo(r) {
    const series = [
      { nome: 'Antes', cor: 'var(--neutro)', valores: r.lotes.map(l => l.antes) },
      { nome: 'Depois', cor: 'var(--serie-1)', valores: r.lotes.map(l => l.depois) },
    ];
    return `
      <div class="kpis-mini">
        <div class="kpi"><span class="kpi-rotulo">Solicitado</span><b class="kpi-valor">${charts.num(r.solicitado)}</b></div>
        <div class="kpi bom"><span class="kpi-rotulo">Baixado</span><b class="kpi-valor">${charts.num(r.baixado)}</b></div>
        <div class="kpi critico"><span class="kpi-rotulo">Não atendido (sem saldo)</span><b class="kpi-valor">${charts.num(r.nao_atendido)}</b></div>
      </div>
      <figure class="sem-borda">
        ${charts.barrasAgrupadas({ categorias: r.lotes.map(l => l.numero_lote), series, rotulo: 'Estoque por lote antes e depois da baixa' })}
        ${charts.legenda(series)}
      </figure>
      ${ui.tabela(r.lotes.map((l, i) => ({ Ordem: i + 1, Lote: l.numero_lote, Validade: l.data_validade, Antes: l.antes, Baixado: l.baixado, Depois: l.depois })))}`;
  },

  async log() {
    document.getElementById('res-log').innerHTML = ui.tabela(await api.get('/api/rotinas/log-status-dose'));
  },
};
