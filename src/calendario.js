// Datas sempre como texto 'AAAA-MM-DD' e horas 'HH:MM', no fuso de Pernambuco.
const FUSO = 'America/Recife';
export const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
export const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function agora(momento = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: FUSO, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(momento).map((x) => [x.type, x.value]),
  );
  return { data: `${p.year}-${p.month}-${p.day}`, hora: `${p.hour}:${p.minute}` };
}

const utc = (data) => { const [a, m, d] = data.split('-').map(Number); return new Date(Date.UTC(a, m - 1, d)); };
const texto = (d) => d.toISOString().slice(0, 10);
export const somarDias = (data, n) => { const d = utc(data); d.setUTCDate(d.getUTCDate() + n); return texto(d); };
export const diaDaSemana = (data) => utc(data).getUTCDay();
export const diferenca = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);

export const hora = (h) => { const [a, b] = h.split(':'); return `${Number(a)}h${b === '00' ? '' : b}`; };
export function dataExtensa(data, { semana = false, ano = false } = {}) {
  const [a, m, d] = data.split('-').map(Number);
  const base = `${d === 1 ? '1º' : d} de ${MESES[m - 1]}${ano ? ` de ${a}` : ''}`;
  return semana ? `${DIAS[diaDaSemana(data)].toLowerCase()}, ${base}` : base;
}

// ---- Tempo litúrgico -------------------------------------------------------
// Calendário romano geral como celebrado no Brasil (Epifania no domingo entre 2 e 8 de janeiro).
export function pascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return `${ano}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}

export function tempoLiturgico(data) {
  const ano = Number(data.slice(0, 4));
  const p = pascoa(ano);
  const natal = `${ano}-12-25`;
  const dow = diaDaSemana(natal);
  const advento1 = somarDias(natal, -(dow === 0 ? 7 : dow) - 21);
  let epifania = `${ano}-01-02`;
  while (diaDaSemana(epifania) !== 0) epifania = somarDias(epifania, 1);
  const batismo = Number(epifania.slice(8)) >= 7 ? somarDias(epifania, 1) : somarDias(epifania, 7);

  if (data >= natal || data <= batismo) return { nome: 'Tempo do Natal', cor: 'branco' };
  if (data >= advento1) {
    return data === somarDias(advento1, 14)
      ? { nome: 'Domingo Gaudete', cor: 'rosa' } : { nome: 'Tempo do Advento', cor: 'roxo' };
  }
  const n = diferenca(p, data);
  if (n >= -46 && n <= -1) {
    if (n === -7) return { nome: 'Domingo de Ramos', cor: 'vermelho' };
    if (n === -2) return { nome: 'Sexta-feira da Paixão', cor: 'vermelho' };
    if (n === -3) return { nome: 'Quinta-feira Santa', cor: 'branco' };
    if (n > -7) return { nome: 'Semana Santa', cor: 'roxo' };
    // Se 19 de março cair em domingo da Quaresma, a solenidade passa para a segunda.
    const saoJose = `${ano}-03-19`;
    if (data === (diaDaSemana(saoJose) === 0 ? somarDias(saoJose, 1) : saoJose)) return { nome: 'Solenidade de São José', cor: 'branco' };
    if (n === -21) return { nome: 'Domingo Laetare', cor: 'rosa' };
    return { nome: 'Quaresma', cor: 'roxo' };
  }
  if (n === 68) return { nome: 'Solenidade do Sagrado Coração de Jesus', cor: 'branco' };
  if (n >= 0 && n < 49) return { nome: 'Tempo Pascal', cor: 'branco' };
  if (n === 49) return { nome: 'Pentecostes', cor: 'vermelho' };
  return { nome: 'Tempo Comum', cor: 'verde' };
}

// Algumas missas são mensais: '1' a '4' é a ordem do dia da semana no mês, 'u' é a última.
export const SEMANAS = { 1: '1º', 2: '2º', 3: '3º', 4: '4º', u: 'último' };
export function cabeNoMes(data, regra) {
  if (!regra) return true;
  if (regra === 'u') return somarDias(data, 7).slice(0, 7) !== data.slice(0, 7);
  return Math.ceil(Number(data.slice(8)) / 7) === Number(regra);
}
export function nomeDoDia(dia, regra) {
  if (!regra) return DIAS[dia];
  const fem = dia >= 1 && dia <= 5;
  const o = SEMANAS[regra];
  return `${(fem ? o.replace('º', 'ª').replace('último', 'última') : o).replace(/^ú/, 'Ú')} ${DIAS[dia].toLowerCase()} do mês`;
}

// ---- Missas ----------------------------------------------------------------
export function missasDoDia(db, data) {
  const especial = db.prepare('SELECT * FROM dias_especiais WHERE data = ?').get(data) || null;
  const extras = db.prepare(`
    SELECT c.hora, c.titulo AS nota, k.nome AS local, k.matriz, k.id AS comunidade_id
    FROM celebracoes c JOIN comunidades k ON k.id = c.comunidade_id WHERE c.data = ?`).all(data);
  const fixas = especial?.substitui ? [] : db.prepare(`
    SELECT m.hora, m.nota, m.semana_mes, k.nome AS local, k.matriz, k.id AS comunidade_id
    FROM missas m JOIN comunidades k ON k.id = m.comunidade_id WHERE m.dia = ? AND m.ativo = 1`).all(diaDaSemana(data)).filter((m) => cabeNoMes(data, m.semana_mes));
  const atividades = especial?.substitui ? [] : db.prepare('SELECT * FROM atividades WHERE dia = ? AND ativo = 1 ORDER BY inicio').all(diaDaSemana(data)).filter((a) => cabeNoMes(data, a.semana_mes));
  const missas = [...fixas, ...extras].sort((a, b) =>
    a.hora.localeCompare(b.hora) || b.matriz - a.matriz || a.local.localeCompare(b.local, 'pt-BR'));
  return { data, dow: diaDaSemana(data), especial, missas, atividades };
}

export function semana(db, inicio, dias = 7) {
  return Array.from({ length: dias }, (_, i) => missasDoDia(db, somarDias(inicio, i)));
}

export function proximaMissa(db, ref = agora()) {
  for (let i = 0; i < 14; i++) {
    const dia = missasDoDia(db, somarDias(ref.data, i));
    const m = dia.missas.find((x) => i > 0 || x.hora > ref.hora);
    if (!m) continue;
    const outras = dia.missas.filter((x) => x.hora === m.hora && x !== m);
    const quando = i === 0 ? 'hoje' : i === 1 ? 'amanhã'
      : `${dia.dow === 0 || dia.dow === 6 ? 'no' : 'na'} ${DIAS[dia.dow].toLowerCase()}`;
    return { ...m, data: dia.data, quando, especial: dia.especial, outras };
  }
  return null;
}

// Agrupa horários iguais em dias seguidos: "Segunda a quinta, das 7h às 17h".
export function agruparAtendimentos(linhas) {
  const grupos = [];
  for (const l of linhas) {
    const g = grupos.find((x) => x.inicio === l.inicio && x.fim === l.fim && (x.nota || '') === (l.nota || ''));
    if (g) g.dias.push(l.dia); else grupos.push({ ...l, dias: [l.dia] });
  }
  const nome = (d) => DIAS[d].replace('-feira', '');
  return grupos.map((g) => {
    const d = [...new Set(g.dias)].sort((a, b) => a - b);
    const seguidos = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
    const minus = (x, i) => (i === 0 ? nome(x) : nome(x).toLowerCase());
    const rotulo = seguidos ? `${nome(d[0])} a ${nome(d.at(-1)).toLowerCase()}`
      : d.length === 1 ? DIAS[d[0]]
      : `${d.slice(0, -1).map(minus).join(', ')} e ${nome(d.at(-1)).toLowerCase()}`;
    return { rotulo, horario: `das ${hora(g.inicio)} às ${hora(g.fim)}`, nota: g.nota };
  });
}
