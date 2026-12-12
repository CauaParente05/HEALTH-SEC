const pacientes = {
  lista: [],
  editando: null,

  async carregar() {
    const aba = document.getElementById('aba-pacientes');
    const [lista, ubs] = await Promise.all([
      api.get('/api/pacientes'),
      api.get('/api/dashboard/ubs')
    ]);
    this.lista = lista;

    aba.innerHTML = `
      ${ui.cabecalho({
        num: '03', sobre: 'Cadastro de pacientes', titulo: 'Pacientes',
        lede: 'Quem é atendido na rede. Cada paciente tem uma UBS de referência e, se for menor de idade, um responsável.',
      })}

      <section class="painel">
        <header class="painel-topo"><h3>Novo paciente</h3><p>Campos com * são obrigatórios.</p></header>
        <form id="form-paciente" class="form-grade">
          ${ui.campo('CNS *', '<input name="cns" placeholder="15 dígitos" maxlength="15" inputmode="numeric" required>')}
          ${ui.campo('CPF', '<input name="cpf" placeholder="11 dígitos" maxlength="11" inputmode="numeric">')}
          ${ui.campo('Nome *', '<input name="nome" autocomplete="off" required>', 'largo')}
          ${ui.campo('Data de nascimento *', '<input name="data_nascimento" type="date" required>')}
          ${ui.campo('Sexo *', `<select name="sexo" required>
              <option value="">Selecione</option>
              <option value="F">Feminino</option>
              <option value="M">Masculino</option>
            </select>`)}
          ${ui.campo('Nome da mãe *', '<input name="nome_mae" autocomplete="off" required>', 'largo')}
          ${ui.campo('Logradouro *', '<input name="logradouro" required>', 'largo')}
          ${ui.campo('Número', '<input name="numero">')}
          ${ui.campo('Bairro *', '<input name="bairro" required>')}
          ${ui.campo('CEP *', '<input name="cep" placeholder="8 dígitos" maxlength="8" inputmode="numeric" required>')}
          ${ui.campo('UBS de referência *', `<select name="cnes" required>
              <option value="">Selecione</option>
              ${ui.opcoes(ubs, 'cnes', 'nome')}
            </select>`)}
          ${ui.campo('Responsável', `<select name="cns_responsavel">
              <option value="">Nenhum</option>
              ${ui.opcoes(lista, 'cns', 'nome')}
            </select>`)}
          ${ui.campo('Telefones', '<input name="telefones" placeholder="Separados por vírgula" inputmode="tel">', 'largo')}
          ${ui.campo('Observações', '<textarea name="observacoes" rows="2"></textarea>', 'inteiro')}
          <div class="form-acoes">
            <button type="button" id="cancelar-paciente" class="secundario" hidden>Cancelar</button>
            <button type="submit" id="salvar-paciente">Cadastrar</button>
          </div>
        </form>
      </section>

      <section class="painel">
        <header class="painel-topo">
          <h3>Pacientes cadastrados <span class="contador">${charts.num(lista.length)}</span></h3>
          ${ui.campo('Buscar', '<input type="search" id="busca-pacientes" placeholder="Nome ou CNS">', 'busca')}
        </header>
        <div id="lista-pacientes"></div>
      </section>`;

    document.getElementById('busca-pacientes').addEventListener('input', () => this.mostrarLista());

    const nascimento = aba.querySelector('[name="data_nascimento"]');
    nascimento.max = new Date().toISOString().slice(0, 10);

    document.getElementById('form-paciente').addEventListener('submit', e => this.salvar(e));
    document.getElementById('cancelar-paciente').addEventListener('click', () => this.limpar());
    this.mostrarLista();
  },

  mostrarLista() {
    const alvo = document.getElementById('lista-pacientes');
    if (!this.lista.length) {
      alvo.innerHTML = '<p class="vazio aviso">Nenhum paciente cadastrado ainda.</p>';
      return;
    }
    const busca = (document.getElementById('busca-pacientes')?.value ?? '').trim().toLowerCase();
    const linhas = this.lista.filter(p => !busca || p.nome.toLowerCase().includes(busca) || String(p.cns).includes(busca));
    if (!linhas.length) {
      alvo.innerHTML = '<p class="vazio aviso">Nenhum paciente encontrado para essa busca.</p>';
      return;
    }

    alvo.innerHTML = `<div class="tabela-env"><table>
      <thead><tr><th>Paciente</th><th>CNS</th><th class="acoes">Ações</th></tr></thead>
      <tbody>${linhas.map(p => `<tr>
        <td>${ui.pessoa(p.nome)}</td>
        <td class="mono">${ui.esc(p.cns)}</td>
        <td class="acoes">
          <div class="botoes-acao">
            <button class="secundario pequeno" data-editar="${ui.esc(p.cns)}">Alterar</button>
            <button class="perigo pequeno" data-excluir="${ui.esc(p.cns)}">Excluir</button>
          </div>
        </td>
      </tr>`).join('')}</tbody>
    </table></div>`;

    alvo.querySelectorAll('[data-editar]').forEach(b => b.addEventListener('click', () => this.editar(b.dataset.editar)));
    alvo.querySelectorAll('[data-excluir]').forEach(b => b.addEventListener('click', () => this.excluir(b.dataset.excluir)));
  },

  async salvar(evento) {
    evento.preventDefault();
    const form = evento.currentTarget;
    const dados = ui.lerForm(form);

    if (dados.data_nascimento > new Date().toISOString().slice(0, 10)) {
      ui.toast('A data de nascimento não pode ser futura', true);
      return;
    }

    if (this.editando) {
      await api.put('/api/pacientes/' + this.editando, dados);
    } else {
      await api.post('/api/pacientes', dados);
    }

    ui.toast(this.editando ? 'Paciente alterado com sucesso' : 'Paciente cadastrado com sucesso');
    await this.carregar();
  },

  async editar(cns) {
    const paciente = await api.get('/api/pacientes/' + cns);
    const form = document.getElementById('form-paciente');
    this.editando = cns;

    for (const [campo, valor] of Object.entries(paciente)) {
      if (form.elements[campo]) form.elements[campo].value = valor ?? '';
    }

    form.elements.cns.readOnly = true;
    document.getElementById('salvar-paciente').textContent = 'Salvar';
    document.getElementById('cancelar-paciente').hidden = false;
    modal.abrir('form-paciente', 'Editar paciente');
  },

  async excluir(cns) {
    if (!(await modal.confirmar('Excluir este paciente? Essa ação não pode ser desfeita.'))) return;
    const resposta = await api.delete('/api/pacientes/' + cns);
    ui.toast(resposta.mensagem);
    await this.carregar();
  },

  limpar() {
    modal.fechar();
    this.editando = null;
    const form = document.getElementById('form-paciente');
    form.reset();
    form.elements.cns.readOnly = false;
    document.getElementById('salvar-paciente').textContent = 'Cadastrar';
    document.getElementById('cancelar-paciente').hidden = true;
  }
};
