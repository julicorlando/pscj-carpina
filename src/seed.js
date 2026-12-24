// Dados iniciais. Fontes: destaques e publicações do Instagram @pscjcarpina, Facebook da paróquia
// e página da Região Pastoral Carpina, da Diocese de Nazaré. Tudo pode ser alterado no painel.
export function semear(db) {
  const ins = (tabela, linhas) => {
    for (const l of linhas) {
      const c = Object.keys(l);
      db.prepare(`INSERT INTO ${tabela} (${c.join(',')}) VALUES (${c.map((x) => '@' + x).join(',')})`).run(l);
    }
  };
  db.transaction(() => {
    ins('config', Object.entries({
      nome: 'Paróquia do Sagrado Coração de Jesus', cidade: 'Bairro Novo, Carpina, Pernambuco',
      endereco: 'Rua José Jaime Coutinho Dias, 211, Bairro Novo, Carpina, PE', cep: '55819-380',
      whatsapp: '558136220567', telefone: '', email: 'pascom.scj.5@gmail.com',
      instagram: 'https://www.instagram.com/pscjcarpina/', facebook: 'https://www.facebook.com/PSCJCarpina/',
      youtube: 'https://www.youtube.com/@paroquiasagradocoracaodeje1852',
      aviso: '', pix_chave: '', pix_titular: '', dizimo_texto: '', brasao: '', retencao_dias: '90',
    }).map(([chave, valor]) => ({ chave, valor })));

    const M = 1, MR = 2, SA = 3, CM = 4, ST = 5, VJ = 6, SM = 7;
    ins('comunidades', [
      [M, 'Igreja Matriz', 'Rua José Jaime Coutinho Dias, 211', 'Bairro Novo', ''],
      [MR, 'Comunidade Mãe Rainha', 'Rua Lylia Vieira da Cunha (Rua 14), 156', 'Bairro Novo', ''],
      [SA, "Comunidade Sant'Ana", 'Rua Sizenando Carneiro Leão, 265, Loteamento Santana', 'Bairro Novo', ''],
      [CM, 'Comunidade Chã do Meio', 'Capela Nossa Senhora Auxiliadora', 'Chã do Meio', ''],
      [ST, 'Comunidade Santa Terezinha', '', '', ''],
      [VJ, 'Condomínio Vale do Jacarandá', '', '', ''],
      [SM, 'Comunidade São Miguel', 'Rua Maria Anunciada Pinheiro Dias (Rua 6)', 'Bairro Novo', 'Missa na 4ª sexta-feira do mês. Confirme o horário com a secretaria.'],
    ].map(([id, nome, endereco, bairro, descricao], ordem) => ({ id, nome, endereco, bairro, descricao, matriz: id === M ? 1 : 0, ordem })));

    ins('missas', [
      [4, '19:00', M], [6, '19:00', M], [0, '06:00', M], [0, '09:00', M], [0, '19:00', M],
      [6, '17:00', MR], [6, '19:00', CM], [0, '17:00', SA], [5, '19:00', ST, '2'], [3, '19:00', VJ, '3'],
    ].map(([dia, hora, comunidade_id, semana_mes = '']) => ({ dia, hora, comunidade_id, semana_mes })));

    ins('atividades', [
      { titulo: 'Escola Bíblica', dia: 3, inicio: '19:00', fim: null, local: 'Igreja Matriz' },
      { titulo: 'Adoração ao Santíssimo', dia: 4, inicio: '08:00', fim: '12:00', local: 'Igreja Matriz' },
    ]);
    ins('atendimentos', [
      ...[2, 3, 4, 5].flatMap((dia) => [{ tipo: 'secretaria', dia, inicio: '08:00', fim: '12:00' }, { tipo: 'secretaria', dia, inicio: '14:00', fim: '17:00' }]),
      { tipo: 'secretaria', dia: 6, inicio: '08:00', fim: '12:00' },
      { tipo: 'confissao', dia: 6, inicio: '09:00', fim: '12:00' },
    ]);

    ins('dias_especiais', [['2026-12-24', 'Véspera de Natal'], ['2026-12-25', 'Natal do Senhor'], ['2026-12-31', 'Véspera de Santa Maria, Mãe de Deus'], ['2027-01-01', 'Santa Maria, Mãe de Deus']].map(([data, titulo]) => ({ data, titulo })));
    ins('celebracoes', [
      ...['2026-12-24', '2026-12-31'].flatMap((d) => [[d, '17:00', CM], [d, '17:00', MR], [d, '20:00', M]]),
      ...['2026-12-25', '2027-01-01'].flatMap((d) => [[d, '17:00', SA], [d, '19:00', M]]),
    ].map(([data, hora, comunidade_id]) => ({ data, hora, comunidade_id })));

    ins('eventos', [
      { titulo: 'Festa dos 20 anos da paróquia', data: '2027-01-28', data_fim: '2027-02-02', local: 'Igreja Matriz', destaque: 1,
        descricao: 'Tema: “Alargar a tenda: por uma Igreja sinodal, missionária e servidora da vida”.' },
      { titulo: 'Solenidade do Sagrado Coração de Jesus', data: '2027-06-04', data_fim: null, local: 'Igreja Matriz', destaque: 0,
        descricao: 'Dia do nosso padroeiro. A programação da festa será divulgada pela paróquia.' },
    ]);

    ins('noticias', [
      { titulo: 'Missas de Natal e Ano Novo: veja os horários', slug: 'missas-natal-e-ano-novo-2026', data: '2026-12-21',
        resumo: "Há celebrações na Matriz, na Chã do Meio, na Mãe Rainha e em Sant'Ana.",
        corpo: "Confira onde e quando participar das missas de fim de ano na paróquia.\n\n## Natal do Senhor\n- 24 de dezembro, às 17h: Chã do Meio e Mãe Rainha\n- 24 de dezembro, às 20h: Igreja Matriz\n- 25 de dezembro, às 17h: Sant'Ana\n- 25 de dezembro, às 19h: Igreja Matriz\n\n## Santa Maria, Mãe de Deus\n- 31 de dezembro, às 17h: Chã do Meio e Mãe Rainha\n- 31 de dezembro, às 20h: Igreja Matriz\n- 1º de janeiro, às 17h: Sant'Ana\n- 1º de janeiro, às 19h: Igreja Matriz" },
      { titulo: 'Paróquia celebra 20 anos em janeiro', slug: 'paroquia-celebra-20-anos', data: '2026-12-14',
        resumo: 'A festa vai de 28 de janeiro a 2 de fevereiro de 2027.',
        corpo: 'A Paróquia do Sagrado Coração de Jesus completa 20 anos de criação canônica. A festa começa em 28 de janeiro e termina em 2 de fevereiro de 2027.\n\nO tema é “Alargar a tenda: por uma Igreja sinodal, missionária e servidora da vida”.' },
    ]);

    ins('clero', [
      ['Pe. Ayrton Barbosa da Silva Filho', 'Pároco'], ['Pe. Alexandre Rufino', 'Vigário paroquial'],
      ['Pe. José Vieira de Lemos Cavalcanti', 'Pároco emérito'], ['Diác. Roni Alves de Amorim', 'Diácono permanente'],
    ].map(([nome, funcao], ordem) => ({ nome, funcao, ordem })));

    const sec = 'Fale com a secretaria para saber as próximas datas e os documentos necessários.';
    ins('sacramentos', [
      ['Batismo', 'Celebrado no 2º e no 4º domingo de cada mês.', 'Traga para a inscrição:\n- Cópia da certidão de nascimento da criança\n- Cópia do RG dos padrinhos e da certidão de casamento civil\n- Declaração do casamento religioso, da igreja onde se casaram\n\nOs padrinhos devem ser casados na Igreja ou solteiros. A taxa é de R$ 80,00, com vela e lembrança incluídas. Os dias das reuniões com pais e padrinhos são informados na inscrição.'],
      ['Primeira Eucaristia', 'A catequese prepara para receber a comunhão pela primeira vez.', 'As inscrições para a catequese são feitas na secretaria.'],
      ['Crisma', 'Confirma a graça do Batismo e fortalece com os dons do Espírito Santo.', 'As inscrições para a preparação são feitas na secretaria.'],
      ['Confissão', 'É o encontro com o perdão e a misericórdia de Deus.', 'Aos sábados, das 9h às 12h, na Igreja Matriz.'],
      ['Matrimônio', 'Os noivos recebem a bênção de Deus para a vida a dois.', 'Procure a secretaria com antecedência, antes de marcar a festa. ' + sec],
      ['Unção dos Enfermos', 'Dá força e consolo a quem enfrenta uma doença grave ou a fragilidade da idade.', 'Para pedir a visita de um padre, fale com a secretaria.'],
    ].map(([nome, descricao, orientacao], ordem) => ({ nome, descricao, orientacao, ordem })));
  })();
}
