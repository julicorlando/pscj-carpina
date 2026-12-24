export const escapar = (t = '') => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Texto simples para HTML seguro: parágrafos, "## subtítulo", "- item" e links.
export function formatar(texto = '') {
  const linhas = (t) => escapar(t).replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)]/g, (u) => `<a href="${u}" rel="noopener">${u}</a>`);
  return String(texto || '').replace(/\r/g, '').split(/\n{2,}/).map((bloco) => {
    let html = '', p = [], li = [];
    const fecha = () => {
      if (p.length) html += `<p>${p.join('<br>')}</p>`;
      if (li.length) html += `<ul>${li.join('')}</ul>`;
      p = []; li = [];
    };
    for (const l of bloco.split('\n').filter((x) => x.trim())) {
      if (l.startsWith('## ')) { fecha(); html += `<h2>${linhas(l.slice(3))}</h2>`; }
      else if (l.startsWith('- ')) { if (p.length) fecha(); li.push(`<li>${linhas(l.slice(2))}</li>`); }
      else { if (li.length) fecha(); p.push(linhas(l)); }
    }
    fecha();
    return html;
  }).join('\n');
}

export const slugificar = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) || 'noticia';

export const mapa = (c, cidade = 'Carpina, PE') =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.nome, c.endereco, c.bairro, cidade].filter(Boolean).join(', '))}`;

export function dataValida(d) {
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
}
export const horaValida = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(h);

export function telefone(numero = '') {
  const n = numero.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  return n.length >= 10 ? `(${n.slice(0, 2)}) ${n.slice(2, -4)}-${n.slice(-4)}` : numero;
}
