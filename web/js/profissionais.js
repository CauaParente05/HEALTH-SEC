const profissionais = {
  editando: null,
  filtroCnes: '',

  CARGOS: {
    ENFERMEIRO: 'Enfermeiro(a)',
    TECNICO_ENFERMAGEM: 'Técnico(a) de enfermagem',
    MEDICO: 'Médico(a)',
  },

  async carregar() {
    const aba = document.getElementById('aba-profissionais');
    const [ubs, todos] = await Promise.all([
      api.get('/api/dashboard/ubs'),
      api.get('/api/profissionais')
    ]);

    aba.innerHTML = `
      ${ui.cabecalho({
        num: '04', sobre: 'Cadastro de profissionais', titulo: 'Profissionais',
        lede: 'A equipe que aplica as doses. Cada cargo guarda só a informação que lhe cabe, ninguém pode supervisionar a si mesmo e quem já aplicou dose não pode ser excluído.',
      })}

      <section class="painel">
        <header class="painel-topo"><h3>Novo profissional</h3><p>Os campos do cargo aparecem quando você escolhe o cargo.</p></header>
        <form id="form-profissional" class="form-grade">
          ${ui.campo('Nome', '<input name="nome" maxlength="100" autocomplete="off" required>', 'largo')}
          ${ui.campo('Cargo', `<select name="cargo" required>
              <option value="">Selecione</option>
              ${Object.entries(this.CARGOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}
            </select>`)}
          ${ui.campo('Registro no conselho', '<input name="registro_conselho" placeholder="COREN ou CRM" maxlength="20" required>')}
          ${ui.campo('UBS de lotação', `<select name="cnes" required>
              <option value="">Selecione</option>
              ${ui.opcoes(ubs, 'cnes', 'nome')}
            </select>`)}
          ${ui.campo('Supervisor', `<select name="id_supervisor">
              <option value="">Sem supervisor</option>
              ${ui.opcoes(todos, 'id_profissional', 'nome')}
            </select>`)}
          ${ui.campo('Coordena a sala de vacina?', `<select name="coordena_sala_vacina">
              <option value="">Selecione</option>
              <option value="1">Sim, coordena</option>
              <option value="0">Não coordena</option>
            </select>`, '', 'data-cargo="ENFERMEIRO" hidden')}
          ${ui.campo('Especialidade', '<input name="especialidade" maxlength="60">', '', 'data-cargo="MEDICO" hidden')}
          ${ui.campo('Última capacitação', '<input name="data_ultima_capacitacao" type="date">', '', 'data-cargo="TECNICO_ENFERMAGEM" hidden')}
          <div class="form-acoes">
            <button type="button" id="cancelar-profissional" class="secundario" hidden>Cancelar</button>
            <button type="submit" id="salvar-profissional">Cadastrar</button>
          </div>
        </form>
      </section>

      <section class="painel">
        <header class="painel-topo">
          <h3>Equipe</h3>
          <form id="filtro-profissionais" class="filtro-simples">
            ${ui.campo('UBS', `<select name="cnes">
                <option value="">Todas</option>
                ${ui.opcoes(ubs, 'cnes', 'nome')}
              </select>`)}
          </form>
        </header>
        <div id="lista-profissionais"></div>
      </section>`;

    const form = document.getElementById('form-profissional');
    form.addEventListener('submit', e => this.salvar(e));
    form.elements.cargo.addEventListener('change', () => this.mostrarSubtipo());
    document.getElementById('cancelar-profissional').addEventListener('click', () => this.limpar());
    const filtro = document.querySelector('#filtro-profissionais [name="cnes"]');
    filtro.value = this.filtroCnes;
    filtro.addEventListener('change', e => {
      this.filtroCnes = e.target.value;
      this.listar();
    });

    this.editando = null;
    await this.listar();
  },

  mostrarSubtipo() {
    const cargo = document.getElementById('form-profissional').elements.cargo.value;
    document.querySelectorAll('#form-profissional [data-cargo]').forEach(el => el.hidden = el.dataset.cargo !== cargo);
  },

  async listar() {
    const linhas = await api.get('/api/profissionais', { cnes: this.filtroCnes || null });
    const alvo = document.getElementById('lista-profissionais');

    if (!linhas.length) {
      alvo.innerHTML = '<p class="vazio aviso">Nenhum profissional encontrado.</p>';
      return;
    }

    const detalhe = p => p.cargo === 'ENFERMEIRO'
      ? (p.coordena_sala_vacina == null ? '' : Number(p.coordena_sala_vacina) ? 'Coordena a sala de vacina' : 'Não coordena')
      : p.cargo === 'MEDICO' ? (p.especialidade ?? '')
      : p.data_ultima_capacitacao ? 'Capacitação em ' + ui.data(p.data_ultima_capacitacao) : '';

    alvo.innerHTML = `<div class="tabela-env"><table>
      <thead><tr>
        <th>Profissional</th><th>Cargo</th><th>Registro</th><th>UBS</th><th>Supervisor</th>
        <th>Detalhe do cargo</th><th class="num">Doses aplicadas</th><th class="acoes">Ações</th>
      </tr></thead>
      <tbody>${linhas.map(p => `<tr>
        <td>${ui.pessoa(p.nome)}</td>
        <td><span class="etiqueta">${ui.esc(this.CARGOS[p.cargo] ?? p.cargo)}</span></td>
        <td class="mono">${ui.esc(p.registro_conselho)}</td>
        <td class="nowrap">${ui.esc(p.ubs)}</td>
        <td>${p.supervisor ? ui.esc(p.supervisor) : '<span class="vazio">—</span>'}</td>
        <td>${ui.esc(ui.data(detalhe(p)))}</td>
        <td class="num">${ui.esc(charts.num(p.doses_aplicadas))}</td>
        <td class="acoes">
          <div class="botoes-acao">
            <button class="secundario pequeno" data-editar="${ui.esc(p.id_profissional)}">Alterar</button>
            <button class="perigo pequeno" data-excluir="${ui.esc(p.id_profissional)}">Excluir</button>
          </div>
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;

    alvo.querySelectorAll('[data-editar]').forEach(b => b.addEventListener('click', () => this.editar(b.dataset.editar)));
    alvo.querySelectorAll('[data-excluir]').forEach(b => b.addEventListener('click', () => this.excluir(b.dataset.excluir)));
  },

  async salvar(evento) {
    evento.preventDefault();
    const dados = ui.lerForm(evento.currentTarget);

    const resposta = this.editando
      ? await api.put('/api/profissionais/' + this.editando, dados)
      : await api.post('/api/profissionais', dados);

    ui.toast(resposta.mensagem);
    await this.carregar();
  },

  async editar(id) {
    const p = await api.get('/api/profissionais/' + id);
    const form = document.getElementById('form-profissional');
    this.editando = id;

    for (const [campo, valor] of Object.entries(p)) {
      if (!form.elements[campo]) continue;
      form.elements[campo].value = typeof valor === 'boolean' ? (valor ? '1' : '0') : valor ?? '';
    }

    this.mostrarSubtipo();
    document.getElementById('salvar-profissional').textContent = 'Salvar';
    document.getElementById('cancelar-profissional').hidden = false;
    modal.abrir('form-profissional', 'Editar profissional');
  },

  async excluir(id) {
    if (!(await modal.confirmar('Excluir este profissional? Essa ação não pode ser desfeita.'))) return;
    const resposta = await api.delete('/api/profissionais/' + id);
    ui.toast(resposta.mensagem);
    await this.carregar();
  },

  limpar() {
    modal.fechar();
    this.editando = null;
    document.getElementById('form-profissional').reset();
    this.mostrarSubtipo();
    document.getElementById('salvar-profissional').textContent = 'Cadastrar';
    document.getElementById('cancelar-profissional').hidden = true;
  }
};
