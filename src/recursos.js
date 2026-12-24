import { DIAS } from './calendario.js';

const dias = DIAS.map((rotulo, valor) => ({ valor, rotulo }));
const semanas = { nome: 'semana_mes', rotulo: 'Quando se repete', tipo: 'select', padrao: '', vazio: 'Toda semana', opcoes: [
  { valor: '1', rotulo: 'Só na 1ª semana do dia no mês' }, { valor: '2', rotulo: 'Só na 2ª' }, { valor: '3', rotulo: 'Só na 3ª' }, { valor: '4', rotulo: 'Só na 4ª' }, { valor: 'u', rotulo: 'Só na última' }],
  ajuda: 'Para uma missa na 2ª sexta-feira do mês, escolha sexta-feira e "Só na 2ª".' };
const publicado = { nome: 'publicado', rotulo: 'Visível no site', tipo: 'checkbox', padrao: 1 };
const ordem = { nome: 'ordem', rotulo: 'Ordem na página', tipo: 'number', padrao: 0, ajuda: 'Números menores aparecem primeiro.' };
const comunidade = { nome: 'comunidade_id', rotulo: 'Comunidade', tipo: 'comunidade', obrigatorio: true };

// Cada recurso gera a lista e o formulário do painel. Nomes de tabela e coluna só saem daqui.
export const recursos = {
  missas: {
    titulo: 'Missas', novo: 'Adicionar missa', ordenar: 'dia, hora',
    ajuda: 'Horários que se repetem toda semana ou uma vez por mês. Para Natal, Semana Santa e festas, use Dias especiais e Celebrações.',
    campos: [
      { nome: 'dia', rotulo: 'Dia da semana', tipo: 'select', opcoes: dias, obrigatorio: true },
      semanas,
      { nome: 'hora', rotulo: 'Horário', tipo: 'time', obrigatorio: true }, comunidade,
      { nome: 'nota', rotulo: 'Observação', ajuda: 'Por exemplo: Transmitida no YouTube.' },
      { nome: 'ativo', rotulo: 'Visível no site', tipo: 'checkbox', padrao: 1 },
    ], lista: ['dia', 'semana_mes', 'hora', 'comunidade_id', 'ativo'],
  },
  atividades: {
    titulo: 'Atividades', novo: 'Adicionar atividade', ordenar: 'dia, inicio',
    ajuda: 'Encontros que se repetem: adoração, escola bíblica, terço, grupos.',
    campos: [
      { nome: 'titulo', rotulo: 'Atividade', obrigatorio: true, max: 120 },
      { nome: 'dia', rotulo: 'Dia da semana', tipo: 'select', opcoes: dias, obrigatorio: true }, semanas,
      { nome: 'inicio', rotulo: 'Começa às', tipo: 'time', obrigatorio: true }, { nome: 'fim', rotulo: 'Termina às', tipo: 'time' },
      { nome: 'local', rotulo: 'Local' }, { nome: 'ativo', rotulo: 'Visível no site', tipo: 'checkbox', padrao: 1 },
    ], lista: ['titulo', 'dia', 'semana_mes', 'inicio', 'local'],
  },
  especiais: {
    tabela: 'dias_especiais', titulo: 'Dias especiais', novo: 'Adicionar dia especial', ordenar: 'data DESC',
    ajuda: 'Dá nome a uma data e define se a programação especial substitui as missas normais daquele dia.',
    campos: [
      { nome: 'data', rotulo: 'Data', tipo: 'date', obrigatorio: true },
      { nome: 'titulo', rotulo: 'Nome do dia', obrigatorio: true, ajuda: 'Por exemplo: Domingo de Ramos.' },
      { nome: 'substitui', rotulo: 'Substitui as missas normais deste dia', tipo: 'checkbox', padrao: 1, ajuda: 'Marcado: o site mostra só o que estiver em Celebrações nesta data.' },
    ], lista: ['data', 'titulo', 'substitui'],
  },
  celebracoes: {
    titulo: 'Celebrações com data', novo: 'Adicionar celebração', ordenar: 'data DESC, hora',
    ajuda: 'Missas que acontecem em uma data específica.',
    campos: [
      { nome: 'data', rotulo: 'Data', tipo: 'date', obrigatorio: true },
      { nome: 'hora', rotulo: 'Horário', tipo: 'time', obrigatorio: true }, comunidade,
      { nome: 'titulo', rotulo: 'Observação', ajuda: 'Por exemplo: Consagração das Famílias.' },
    ], lista: ['data', 'hora', 'comunidade_id', 'titulo'],
  },
  atendimentos: {
    titulo: 'Secretaria e confissões', novo: 'Adicionar horário', ordenar: 'tipo DESC, dia, inicio',
    campos: [
      { nome: 'tipo', rotulo: 'Atendimento', tipo: 'select', obrigatorio: true, opcoes: [{ valor: 'secretaria', rotulo: 'Secretaria' }, { valor: 'confissao', rotulo: 'Confissão' }] },
      { nome: 'dia', rotulo: 'Dia da semana', tipo: 'select', opcoes: dias, obrigatorio: true },
      { nome: 'inicio', rotulo: 'Começa às', tipo: 'time', obrigatorio: true },
      { nome: 'fim', rotulo: 'Termina às', tipo: 'time', obrigatorio: true },
      { nome: 'nota', rotulo: 'Observação' },
    ], lista: ['tipo', 'dia', 'inicio', 'fim', 'nota'],
  },
  noticias: {
    titulo: 'Notícias', novo: 'Escrever notícia', ordenar: 'data DESC, id DESC',
    campos: [
      { nome: 'titulo', rotulo: 'Título', obrigatorio: true, max: 140 },
      { nome: 'resumo', rotulo: 'Resumo', tipo: 'textarea', linhas: 2, max: 240, ajuda: 'Uma frase. Aparece na lista e quando o link é compartilhado.' },
      { nome: 'corpo', rotulo: 'Texto', tipo: 'textarea', linhas: 14, obrigatorio: true, max: 20000, ajuda: 'Deixe uma linha em branco entre parágrafos. Comece a linha com ## para subtítulo ou com - para item de lista.' },
      { nome: 'imagem', rotulo: 'Foto', tipo: 'imagem' },
      { nome: 'data', rotulo: 'Data', tipo: 'date', obrigatorio: true, padrao: 'hoje' }, publicado,
    ], lista: ['titulo', 'data', 'publicado'],
  },
  eventos: {
    titulo: 'Agenda', novo: 'Adicionar evento', ordenar: 'data DESC, hora',
    campos: [
      { nome: 'titulo', rotulo: 'Evento', obrigatorio: true, max: 140 },
      { nome: 'data', rotulo: 'Data', tipo: 'date', obrigatorio: true },
      { nome: 'data_fim', rotulo: 'Último dia', tipo: 'date', ajuda: 'Só para novenas, retiros e outros eventos de vários dias.' },
      { nome: 'hora', rotulo: 'Horário', tipo: 'time' }, { nome: 'local', rotulo: 'Local' },
      { nome: 'descricao', rotulo: 'Detalhes', tipo: 'textarea', linhas: 5 },
      { nome: 'destaque', rotulo: 'Destacar na página inicial', tipo: 'checkbox', padrao: 0, ajuda: 'O próximo evento destacado ganha uma faixa grande, com contagem de dias.' }, publicado,
    ], lista: ['titulo', 'data', 'hora', 'local', 'destaque'],
  },
  comunidades: {
    titulo: 'Comunidades', novo: 'Adicionar comunidade', ordenar: 'ordem, nome',
    apagar: 'As missas cadastradas nesta comunidade também serão apagadas.',
    campos: [
      { nome: 'nome', rotulo: 'Nome', obrigatorio: true }, { nome: 'endereco', rotulo: 'Endereço' }, { nome: 'bairro', rotulo: 'Bairro' },
      { nome: 'descricao', rotulo: 'Sobre a comunidade', tipo: 'textarea', linhas: 4 }, { nome: 'foto', rotulo: 'Foto', tipo: 'imagem' },
      { nome: 'matriz', rotulo: 'É a Igreja Matriz', tipo: 'checkbox', padrao: 0 }, ordem,
    ], lista: ['nome', 'endereco', 'bairro'],
  },
  clero: {
    titulo: 'Padres e religiosos', novo: 'Adicionar pessoa', ordenar: 'ordem, nome',
    campos: [{ nome: 'nome', rotulo: 'Nome', obrigatorio: true }, { nome: 'funcao', rotulo: 'Função' }, { nome: 'foto', rotulo: 'Foto', tipo: 'imagem' }, ordem],
    lista: ['nome', 'funcao', 'ordem'],
  },
  sacramentos: {
    titulo: 'Sacramentos', novo: 'Adicionar sacramento', ordenar: 'ordem, nome',
    campos: [
      { nome: 'nome', rotulo: 'Nome', obrigatorio: true }, { nome: 'descricao', rotulo: 'O que é', tipo: 'textarea', linhas: 3 },
      { nome: 'orientacao', rotulo: 'Como pedir', tipo: 'textarea', linhas: 5, ajuda: 'Documentos, datas, cursos e taxas.' }, ordem,
    ], lista: ['nome', 'ordem'],
  },
};
for (const [k, r] of Object.entries(recursos)) { r.chave = k; r.tabela ||= k; }

export const camposConfig = [
  ['Aviso no topo do site', [{ nome: 'aviso', rotulo: 'Aviso', max: 200, ajuda: 'Aparece em todas as páginas. Deixe vazio para esconder.' }]],
  ['Identificação', [
    { nome: 'nome', rotulo: 'Nome', obrigatorio: true }, { nome: 'cidade', rotulo: 'Cidade' },
    { nome: 'brasao', rotulo: 'Brasão', tipo: 'imagem', ajuda: 'PNG com fundo transparente. Substitui o símbolo no topo do site.' },
  ]],
  ['Contato', [
    { nome: 'endereco', rotulo: 'Endereço' }, { nome: 'cep', rotulo: 'CEP' },
    { nome: 'whatsapp', rotulo: 'WhatsApp', ajuda: 'Só números, com 55 e DDD.' }, { nome: 'telefone', rotulo: 'Telefone fixo' },
    { nome: 'email', rotulo: 'E-mail' },
    { nome: 'instagram', rotulo: 'Instagram', tipo: 'url' }, { nome: 'facebook', rotulo: 'Facebook', tipo: 'url' }, { nome: 'youtube', rotulo: 'YouTube', tipo: 'url' },
  ]],
  ['Dízimo e ofertas', [
    { nome: 'pix_chave', rotulo: 'Chave Pix', ajuda: 'A página do dízimo só mostra o Pix quando este campo estiver preenchido.' },
    { nome: 'pix_titular', rotulo: 'Titular da conta', ajuda: 'O nome que aparece no banco, para o fiel conferir.' },
    { nome: 'dizimo_texto', rotulo: 'Mensagem sobre o dízimo', tipo: 'textarea', linhas: 5 },
  ]],
  ['Privacidade', [{ nome: 'retencao_dias', rotulo: 'Apagar pedidos concluídos depois de quantos dias', tipo: 'number', ajuda: 'Pedidos de oração revelam a fé das pessoas, um dado sensível pela LGPD.' }]],
];
