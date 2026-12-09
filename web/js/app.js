const abas = { dashboard, consultas, pacientes, estoque, lotes, profissionais, rotinas };
const botoesNav = document.querySelectorAll('#nav-principal button');

// Cada aba tem endereço próprio (#pacientes...): o voltar do navegador e o link direto funcionam.
botoesNav.forEach(btn => btn.addEventListener('click', () => {
  if (location.hash === '#' + btn.dataset.aba) abrir(btn.dataset.aba);
  else location.hash = btn.dataset.aba;
}));

window.addEventListener('hashchange', () => {
  const aba = location.hash.slice(1);
  if (abas[aba]) abrir(aba);
});

function abrir(aba) {
  botoesNav.forEach(b => {
    const ativa = b.dataset.aba === aba;
    b.classList.toggle('ativa', ativa);
    if (ativa) {
      b.setAttribute('aria-current', 'page');
      b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      document.title = `${b.textContent.trim()} · Sala de Vacina`;
    } else {
      b.removeAttribute('aria-current');
    }
  });
  document.querySelectorAll('.aba').forEach(s => s.classList.toggle('ativa', s.id === 'aba-' + aba));
  window.scrollTo({ top: 0 });
  abas[aba].carregar().catch(e => console.error(e));
}

abrir(abas[location.hash.slice(1)] ? location.hash.slice(1) : 'dashboard');

const modal = {
  abrir(formId, titulo) {
    const form = document.getElementById(formId);
    document.getElementById('modal-titulo').textContent = titulo;

    if (!form.dataset.cloneId) {
      const clone = form.cloneNode(true);
      clone.id = 'clone-' + formId;
      clone.style.opacity = '0.4';
      clone.style.pointerEvents = 'none';
      clone.setAttribute('aria-hidden', 'true');

      clone.querySelectorAll('input, select, textarea').forEach(el => {
        if (el.type !== 'submit' && el.type !== 'button') el.value = '';
      });
      const btnSubmit = clone.querySelector('button[type="submit"]');
      if (btnSubmit) btnSubmit.textContent = 'Cadastrar';
      const btnCancel = clone.querySelector('button.secundario');
      if (btnCancel) btnCancel.hidden = true;

      clone.querySelectorAll('[data-cargo]').forEach(el => el.hidden = true);

      clone.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));
      form.parentNode.insertBefore(clone, form);
      form.dataset.cloneId = clone.id;
    }

    modal.origem = document.activeElement;
    document.getElementById('modal-conteudo').appendChild(form);
    document.getElementById('modal-fundo').classList.remove('modal-oculto');
    // Foco no primeiro campo editável (ou no primeiro botão, na confirmação).
    requestAnimationFrame(() => form.querySelector(
      'input:not([type="hidden"]):not([readonly]):not(:disabled), select:not(:disabled), textarea, button')?.focus());
  },

  fechar() {
    const form = document.querySelector('#modal-conteudo form');
    const fundo = document.getElementById('modal-fundo');

    if (form && form.dataset.cloneId) {
      const snapshot = form.cloneNode(true);
      snapshot.removeAttribute('id');
      snapshot.querySelectorAll('[id]').forEach(el => el.removeAttribute('id'));

      const origInputs = form.querySelectorAll('input, select, textarea');
      snapshot.querySelectorAll('input, select, textarea').forEach((el, i) => {
        el.value = origInputs[i].value;
      });
      document.getElementById('modal-conteudo').appendChild(snapshot);

      const bgClone = document.getElementById(form.dataset.cloneId);
      if (bgClone) {
        bgClone.parentNode.insertBefore(form, bgClone);
        bgClone.remove();
      }
      delete form.dataset.cloneId;

      fundo.classList.add('modal-oculto');

      setTimeout(() => snapshot.remove(), 200);
    } else {
      fundo.classList.add('modal-oculto');
    }
    if (modal.origem?.isConnected) modal.origem.focus({ preventScroll: true });
  },

  confirmar(mensagem) {
    return new Promise(resolve => {
      const form = document.getElementById('form-excluir');
      document.getElementById('msg-excluir').textContent = mensagem;

      form.onsubmit = (e) => {
        e.preventDefault();
        modal.fechar();
        resolve(true);
      };

      document.getElementById('cancelar-excluir').onclick = () => {
        modal.fechar();
        resolve(false);
      };

      modal.abrir('form-excluir', 'Confirmar ação');
    });
  }
};

function fecharModal() {
  const form = document.querySelector('#modal-conteudo form');
  const btnCancelar = form ? form.querySelector('[id^="cancelar-"]') : null;

  if (btnCancelar && !btnCancelar.hidden) {
    btnCancelar.click();
  } else {
    modal.fechar();
  }
}

document.getElementById('modal-fechar')?.addEventListener('click', fecharModal);

// Esc fecha o modal pelo mesmo caminho do botão ×.
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !document.getElementById('modal-fundo').classList.contains('modal-oculto')) fecharModal();
});
