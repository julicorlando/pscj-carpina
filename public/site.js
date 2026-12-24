document.documentElement.classList.add('js');
document.addEventListener('DOMContentLoaded', () => {
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const menu = document.querySelector('.abre-menu');
  menu?.addEventListener('click', () => {
    const aberto = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', aberto); menu.textContent = aberto ? 'Fechar' : 'Menu';
  });

  // Cada raio do Coração leva a um dia: as abas mostram um dia por vez e acendem o raio.
  const arcos = $$('.aba'), raios = $$('.raio');
  if (arcos.length) {
    const dias = $$('.dia');
    const abrir = (i, foco) => arcos.forEach((a, j) => {
      a.setAttribute('aria-selected', i === j); a.tabIndex = i === j ? 0 : -1; dias[j].hidden = i !== j; raios[j].classList.toggle('aceso', i === j);
      if (foco && i === j) a.focus();
    });
    document.querySelector('.semana').setAttribute('role', 'tablist');
    arcos.forEach((a, i) => {
      a.setAttribute('role', 'tab'); a.setAttribute('aria-controls', dias[i].id);
      dias[i].setAttribute('role', 'tabpanel'); dias[i].setAttribute('aria-labelledby', a.id);
      a.addEventListener('click', (e) => { e.preventDefault(); abrir(i); });
      a.addEventListener('keydown', (e) => {
        const n = arcos.length, para = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1, ' ': i }[e.key];
        if (para !== undefined) { e.preventDefault(); abrir(para, true); }
      });
    });
    // Começa no dia da próxima missa, não em um dia que já acabou.
    const inicial = Number(document.querySelector('.santinho').dataset.dia) || 0;
    abrir(inicial);
  }

  $$('[data-envia]').forEach((s) => { s.addEventListener('change', () => s.form.submit()); s.form.querySelector('button').hidden = true; });
  $$('form[data-tipo]').forEach((f) => {
    const ajustar = () => { const t = f.querySelector('[name=tipo]:checked')?.value; $$('[data-so]', f).forEach((x) => { x.hidden = x.dataset.so !== t; }); };
    f.addEventListener('change', ajustar); ajustar();
  });
  $$('[data-copia]').forEach((b) => b.addEventListener('click', async () => {
    const alvo = document.getElementById(b.dataset.copia);
    try { await navigator.clipboard.writeText(alvo.textContent.trim()); b.textContent = 'Chave copiada'; }
    catch { getSelection().selectAllChildren(alvo); b.textContent = 'Selecionada, copie'; }
  }));
  $$('form[data-confirma]').forEach((f) => f.addEventListener('submit', (e) => { if (!confirm(f.dataset.confirma)) e.preventDefault(); }));
});
