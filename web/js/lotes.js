const lotes = {
  editando: null,
  filtroVacina: '',

  async carregar() {
    const aba = document.getElementById('aba-lotes');
    const vacinas = await api.get('/api/vacinas');

    aba.innerHTML = `
      ${ui.cabecalho({
        num: '05', sobre: 'Logística de lotes', titulo: 'Lotes',
        lede: 'Cada lote tem vacina, fabricante e validade. Lotes já vencidos não podem ser cadastrados, e um lote com estoque ou dose aplicada não pode ser excluído.',
      })}

      <section class="painel">
        <header class="painel-topo"><h3>Novo lote</h3><p>Todos os campos são obrigatórios.</p></header>
        <form id="form-lote" class="form-grade">
          ${ui.campo('Vacina', `<select name="codigo_vacina" required>
              <option value="">Selecione</option>
              ${ui.opcoes(vacinas, 'codigo_vacina', 'nome')}
            </select>`, 'largo')}
          ${ui.campo('Número do lote', '<input name="numero_lote" maxlength="30" autocomplete="off" required>')}
          ${ui.campo('Fabricante', '<input name="fabricante" maxlength="80" required>')}
          ${ui.campo('Validade', '<input name="data_validade" type="date" required>')}
          ${ui.campo('Quantidade total', '<input name="quantidade_total" type="number" min="1" inputmode="numeric" required>')}
          <div class="form-acoes">
            <button type="button" id="cancelar-lote" class="secundario" hidden>Cancelar</button>
            <button type="submit" id="salvar-lote">Cadastrar</button>
          </div>
        </form>
      </section>

      <section class="painel">
        <header class="painel-topo">
          <h3>Lotes cadastrados</h3>
          <form id="filtro-lotes" class="filtro-simples">
            ${ui.campo('Vacina', `<select name="codigo_vacina">
                <option value="">Todas</option>
                ${ui.opcoes(vacinas, 'codigo_vacina', 'nome')}
              </select>`)}
          </form>
        </header>
        <div id="lista-lotes"></div>
      </section>`;

    document.getElementById('form-lote').addEventListener('submit', e => this.salvar(e));
    document.getElementById('cancelar-lote').addEventListener('click', () => this.limpar());
    const filtro = document.querySelector('#filtro-lotes [name="codigo_vacina"]');
    filtro.value = this.filtroVacina;
    filtro.addEventListener('change', e => {
      this.filtroVacina = e.target.value;
      this.listar();
    });

    this.editando = null;
    await this.listar();
  },

  async listar() {
    const linhas = await api.get('/api/lotes', { codigo_vacina: this.filtroVacina || null });
    const alvo = document.getElementById('lista-lotes');

    if (!linhas.length) {
      alvo.innerHTML = '<p class="vazio aviso">Nenhum lote encontrado.</p>';
      return;
    }

    // Barra de uso: quanto do lote está em estoque e quanto já foi aplicado.
    const uso = l => {
      const t = Number(l.quantidade_total) || 1;
      const e = Math.min(100, 100 * Number(l.em_estoque) / t), a = Math.min(100 - e, 100 * Number(l.aplicadas) / t);
      return `<span class="uso" title="${ui.esc(l.em_estoque)} em estoque · ${ui.esc(l.aplicadas)} aplicadas de ${ui.esc(l.quantidade_total)}">
        <i class="em-estoque" style="width:${e}%"></i><i class="aplicadas" style="width:${a}%"></i></span>`;
    };

    alvo.innerHTML = `<div class="tabela-env"><table>
      <thead><tr>
        <th>Vacina</th><th>Lote · fabricante</th><th>Validade</th><th>Situação</th>
        <th class="num">Total</th><th class="num">Em estoque</th><th class="num">Aplicadas</th><th>Uso</th><th class="acoes">Ações</th>
      </tr></thead>
      <tbody>${linhas.map(l => `<tr>
        <td><b>${ui.esc(l.vacina)}</b></td>
        <td class="lote"><span class="mono">${ui.esc(l.numero_lote)}</span><small>${ui.esc(l.fabricante)}</small></td>
        <td>${ui.esc(ui.data(l.data_validade))}</td>
        <td>${ui.selo(l.situacao_validade)}</td>
        <td class="num">${ui.esc(charts.num(l.quantidade_total))}</td>
        <td class="num">${ui.esc(charts.num(l.em_estoque))}</td>
        <td class="num">${ui.esc(charts.num(l.aplicadas))}</td>
        <td>${uso(l)}</td>
        <td class="acoes">
          <div class="botoes-acao">
            <button class="secundario pequeno" data-editar="${ui.esc(l.id_lote)}">Alterar</button>
            <button class="perigo pequeno" data-excluir="${ui.esc(l.id_lote)}">Excluir</button>
          </div>
        </td>
      </tr>`).join('')}</tbody>
    </table></div>
    <p class="legenda"><span><i class="cor-em-estoque"></i>Em estoque</span><span><i class="cor-aplicadas"></i>Aplicadas</span></p>`;

    alvo.querySelectorAll('[data-editar]').forEach(b => b.addEventListener('click', () => this.editar(b.dataset.editar)));
    alvo.querySelectorAll('[data-excluir]').forEach(b => b.addEventListener('click', () => this.excluir(b.dataset.excluir)));
  },

  async salvar(evento) {
    evento.preventDefault();
    const dados = ui.lerForm(evento.currentTarget);

    const resposta = this.editando
      ? await api.put('/api/lotes/' + this.editando, dados)
      : await api.post('/api/lotes', dados);

    ui.toast(resposta.mensagem);
    this.limpar();
    await this.listar();
  },

  async editar(id) {
    const lote = await api.get('/api/lotes/' + id);
    const form = document.getElementById('form-lote');
    this.editando = id;

    for (const [campo, valor] of Object.entries(lote)) {
      if (form.elements[campo]) form.elements[campo].value = valor ?? '';
    }

    form.elements.codigo_vacina.disabled = true;
    document.getElementById('salvar-lote').textContent = 'Salvar';
    document.getElementById('cancelar-lote').hidden = false;
    modal.abrir('form-lote', 'Editar lote');
  },

  async excluir(id) {
    if (!(await modal.confirmar('Excluir este lote? Essa ação não pode ser desfeita.'))) return;
    const resposta = await api.delete('/api/lotes/' + id);
    ui.toast(resposta.mensagem);
    await this.listar();
  },

  limpar() {
    modal.fechar();
    this.editando = null;
    const form = document.getElementById('form-lote');
    form.reset();
    form.elements.codigo_vacina.disabled = false;
    document.getElementById('salvar-lote').textContent = 'Cadastrar';
    document.getElementById('cancelar-lote').hidden = true;
  }
};
