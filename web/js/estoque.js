const estoque = {
  ubs: [],
  lotes: [],
  filtroCnes: '',

  async carregar() {
    const aba = document.getElementById('aba-estoque');
    const [ubs, lotes] = await Promise.all([
      api.get('/api/dashboard/ubs'),
      api.get('/api/lotes')
    ]);
    this.ubs = ubs;
    this.lotes = lotes;

    aba.innerHTML = `
      ${ui.cabecalho({
        num: '06', sobre: 'Logística de estoque', titulo: 'Estoque',
        lede: 'Quantas doses de cada lote estão disponíveis em cada UBS. Registre entradas e ajuste contagens.',
      })}

      <section class="painel">
        <header class="painel-topo"><h3>Registrar entrada</h3><p>Soma a quantidade ao estoque do lote na UBS.</p></header>
        <form id="form-entrada-estoque" class="form-linha">
          ${ui.campo('UBS', `<select name="cnes" required>
              <option value="">Selecione</option>
              ${ui.opcoes(ubs, 'cnes', 'nome')}
            </select>`)}
          ${ui.campo('Lote', `<select name="id_lote" required>
              <option value="">Selecione</option>
              ${lotes.map(l => `<option value="${ui.esc(l.id_lote)}">${ui.esc(l.vacina)} · ${ui.esc(l.numero_lote)} · ${ui.esc(l.fabricante)}</option>`).join('')}
            </select>`, 'largo')}
          ${ui.campo('Quantidade', '<input name="quantidade" type="number" min="1" inputmode="numeric" required>', 'estreito')}
          <button type="submit">Registrar entrada</button>
        </form>
      </section>

      <div hidden>
        <form id="form-ajuste-estoque" class="form-grade">
          <input type="hidden" name="cnes">
          <input type="hidden" name="id_lote">
          ${ui.campo('Nova quantidade disponível', '<input name="quantidade" type="number" min="0" inputmode="numeric" required>', 'inteiro')}
          <div class="form-acoes">
            <button type="button" id="cancelar-ajuste" class="secundario">Cancelar</button>
            <button type="submit">Salvar</button>
          </div>
        </form>
      </div>

      <section class="painel">
        <header class="painel-topo">
          <h3>Estoque por UBS</h3>
          <form id="filtro-estoque" class="filtro-simples">
            ${ui.campo('UBS', `<select name="cnes">
                <option value="">Todas</option>
                ${ui.opcoes(ubs, 'cnes', 'nome')}
              </select>`)}
          </form>
        </header>
        <div id="resumo-estoque" class="kpis-mini"></div>
        <div id="lista-estoque"></div>
      </section>`;

    document.getElementById('form-entrada-estoque').addEventListener('submit', e => this.entrada(e));
    const filtro = document.querySelector('#filtro-estoque [name="cnes"]');
    filtro.value = this.filtroCnes; // mantém a UBS escolhida ao voltar para a aba
    filtro.addEventListener('change', e => {
      this.filtroCnes = e.target.value;
      this.listar();
    });
    document.getElementById('form-ajuste-estoque').addEventListener('submit', e => this.salvarAjuste(e));
    document.getElementById('cancelar-ajuste').addEventListener('click', () => modal.fechar());

    await this.listar();
  },

  async listar() {
    const linhas = await api.get('/api/estoque', { cnes: this.filtroCnes || null });
    const alvo = document.getElementById('lista-estoque');

    const hoje = dashboard.iso(new Date());
    const total = linhas.reduce((t, e) => t + Number(e.quantidade_disponivel), 0);
    const vencidas = linhas.filter(e => e.data_validade < hoje).reduce((t, e) => t + Number(e.quantidade_disponivel), 0);
    document.getElementById('resumo-estoque').innerHTML = linhas.length ? `
      <div class="kpi"><span class="kpi-rotulo">Doses disponíveis</span><b class="kpi-valor">${charts.num(total)}</b></div>
      <div class="kpi"><span class="kpi-rotulo">Lotes nesta seleção</span><b class="kpi-valor">${charts.num(new Set(linhas.map(e => e.id_lote)).size)}</b></div>
      <div class="kpi critico"><span class="kpi-rotulo">Doses em lotes vencidos</span><b class="kpi-valor">${charts.num(vencidas)}</b></div>` : '';

    if (!linhas.length) {
      alvo.innerHTML = '<p class="vazio aviso">Nenhum estoque encontrado.</p>';
      return;
    }

    alvo.innerHTML = `<div class="tabela-env"><table>
      <thead><tr>
        <th>UBS</th><th>Vacina</th><th>Lote · fabricante</th><th>Validade</th>
        <th class="num">Disponível</th><th>Atualizado em</th><th class="acoes">Ações</th>
      </tr></thead>
      <tbody>${linhas.map(e => `<tr>
        <td class="nowrap">${ui.esc(e.ubs)}</td>
        <td><b>${ui.esc(e.vacina)}</b></td>
        <td class="lote"><span class="mono">${ui.esc(e.numero_lote)}</span><small>${ui.esc(e.fabricante)}</small></td>
        <td>${e.data_validade < hoje ? `<span class="data-vencida" title="Lote vencido">${ui.esc(ui.data(e.data_validade))}</span>` : ui.esc(ui.data(e.data_validade))}</td>
        <td class="num">${ui.esc(charts.num(e.quantidade_disponivel))}</td>
        <td>${ui.esc(ui.data(e.data_atualizacao))}</td>
        <td class="acoes">
          <div class="botoes-acao">
            <button class="secundario pequeno" data-ajustar="${ui.esc(e.id_lote)}" data-cnes="${ui.esc(e.cnes)}" data-qtd="${ui.esc(e.quantidade_disponivel)}">Ajustar</button>
            <button class="perigo pequeno" data-remover="${ui.esc(e.id_lote)}" data-cnes="${ui.esc(e.cnes)}">Remover</button>
          </div>
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;

    alvo.querySelectorAll('[data-ajustar]').forEach(b => b.addEventListener('click', () => this.ajustar(b)));
    alvo.querySelectorAll('[data-remover]').forEach(b => b.addEventListener('click', () => this.remover(b)));
  },

  async entrada(evento) {
    evento.preventDefault();
    const dados = ui.lerForm(evento.currentTarget);
    await api.post('/api/estoque', dados);
    ui.toast('Entrada registrada com sucesso');
    evento.currentTarget.reset();
    await this.listar();
  },

  ajustar(botao) {
    const form = document.getElementById('form-ajuste-estoque');
    
    form.elements.cnes.value = botao.dataset.cnes;
    form.elements.id_lote.value = botao.dataset.ajustar;
    form.elements.quantidade.value = botao.dataset.qtd;
    
    modal.abrir('form-ajuste-estoque', 'Ajustar quantidade em estoque');
  },

  async salvarAjuste(evento) {
    evento.preventDefault();
    const dados = ui.lerForm(evento.currentTarget);
    
    if (!/^\d+$/.test(dados.quantidade)) {
      ui.toast('Informe uma quantidade inteira maior ou igual a zero', true);
      return;
    }

    const resposta = await api.put(`/api/estoque/${dados.cnes}/${dados.id_lote}`, { quantidade: dados.quantidade });
    ui.toast(resposta.mensagem);
    
    modal.fechar();
    await this.listar();
  },

  async remover(botao) {
    if (!(await modal.confirmar('Remover este lote do estoque da UBS? Essa ação não pode ser desfeita.'))) return;
    const resposta = await api.delete(`/api/estoque/${botao.dataset.cnes}/${botao.dataset.remover}`);
    ui.toast(resposta.mensagem);
    await this.listar();
  }
};
