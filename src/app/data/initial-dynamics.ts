export type DynamicCategory =
  | 'Quebra-gelo'
  | 'Integração'
  | 'Estudo bíblico'
  | 'Competição'
  | 'Reflexão'
  | 'Oração';

export interface InitialDynamicTemplate {
  title: string;
  category: DynamicCategory;
  duration_minutes: number;
  participants: string;
  objective: string;
  materials: string;
  steps: string[];
  bible_reference: string;
}

export const INITIAL_DYNAMICS: InitialDynamicTemplate[] = [
  {
    title: 'Duas verdades e uma mentira',
    category: 'Quebra-gelo',
    duration_minutes: 10,
    participants: '6 a 30 pessoas',
    objective: 'Quebrar a timidez inicial, gerar risadas e ajudar os jovens a se conhecerem melhor em poucos minutos.',
    materials: 'Nenhum material necessário (opcional: papel e caneta).',
    steps: [
      'Forme um círculo com todos os participantes.',
      'Explique que cada jovem pensará em 3 afirmações sobre si mesmo: duas verdadeiras e uma inventada.',
      'Um por vez, cada jovem fala suas 3 frases em voz alta sem revelar qual é a falsa.',
      'O grupo tem 15 segundos para votar em qual afirmação acha que é a mentira.',
      'O jovem revela a resposta e compartilha brevemente a história por trás das verdades.'
    ],
    bible_reference: 'Romanos 12:5 — Assim também nós, embora muitos, somos um só corpo em Cristo.'
  },
  {
    title: 'Teia de lã',
    category: 'Integração',
    duration_minutes: 15,
    participants: '8 a 25 pessoas',
    objective: 'Mostrar visualmente que todos fazem parte do mesmo corpo em Cristo e dependem uns dos outros.',
    materials: '1 rolo de barbante ou lã colorida.',
    steps: [
      'Peça para todos ficarem em pé formando uma grande roda.',
      'O líder segura a ponta do barbante, diz seu nome, algo pelo qual é grato a Deus e joga o rolo para outro jovem.',
      'Quem recebe segura um pedaço do fio, compartilha sua gratidão ou pedido de oração e lança o rolo para outra pessoa.',
      'Continue até todos estarem conectados formando uma grande teia.',
      'Peça para esticarem a teia e depois um jovem soltar seu fio para mostrar como a ausência de um afeta todo o grupo.',
      'Encerre orando pela unidade da célula ou ministério.'
    ],
    bible_reference: '1 Coríntios 12:12 — Porque, assim como o corpo é um, e tem muitos membros, assim também é Cristo.'
  },
  {
    title: 'Quem sou eu bíblico?',
    category: 'Estudo bíblico',
    duration_minutes: 15,
    participants: '6 a 30 pessoas',
    objective: 'Revisar personagens bíblicos de forma divertida e estimular o interesse pelas histórias das Escrituras.',
    materials: 'Post-its ou papéis adesivos e canetas.',
    steps: [
      'Escreva o nome de um personagem bíblico em cada post-it (ex.: Davi, Ester, Pedro, Paulo, Daniel, Rute).',
      'Cole um papel nas costas ou na testa de cada jovem sem que ele veja o próprio nome.',
      'Todos circulam pela sala fazendo perguntas de resposta "sim" ou "não" para descobrir quem são.',
      'Exemplo de perguntas: "Eu vivi no Antigo Testamento?", "Eu fui rei?", "Eu andei com Jesus?".',
      'Quando descobrir, o jovem ajuda os colegas até todos finalizarem e depois comentam uma lição de vida de seu personagem.'
    ],
    bible_reference: '2 Timóteo 3:16 — Toda a Escritura é inspirada por Deus e útil para o ensino.'
  },
  {
    title: 'Corrida de versículos',
    category: 'Competição',
    duration_minutes: 15,
    participants: '6 a 40 pessoas',
    objective: 'Desenvolver agilidade no manuseio da Bíblia e memorização de versículos-chave.',
    materials: 'Bíblias impressas (ou celulares no modo avião) e lista de 10 referências bíblicas.',
    steps: [
      'Divida os jovens em duas ou três equipes equivalentes.',
      'Cada equipe escolhe um representante por rodada (ou todos participam juntos).',
      'O líder anuncia a referência (ex.: Filipenses 4:13) e só após dizer "Já!" os participantes podem abrir a Bíblia.',
      'Quem encontrar primeiro fica de pé e lê o versículo em voz alta para pontuar.',
      'Ao final de 10 rodadas, faça uma breve aplicação prática de 2 ou 3 versículos lidos.'
    ],
    bible_reference: 'Salmos 119:11 — Guardei no coração a tua palavra para não pecar contra ti.'
  },
  {
    title: 'Cabo de guerra de equipes',
    category: 'Competição',
    duration_minutes: 15,
    participants: '10 a 40 pessoas',
    objective: 'Trabalhar espírito de equipe, estratégia e superação com muita energia.',
    materials: '1 corda resistente, fita crepe ou giz para marcar a linha central no chão.',
    steps: [
      'Escolha um local aberto ou salão amplo e marque uma linha no centro do chão.',
      'Divida o grupo em duas equipes equilibradas em número e força.',
      'Ao sinal do apito ou contagem, as equipes puxam a corda tentando trazer o marcador central para o seu lado.',
      'Faça uma melhor de 3 rodadas, permitindo que as equipes ajustem sua estratégia entre os intervalos.',
      'Conclua falando sobre estarmos unidos na mesma direção quando enfrentamos batalhas espirituais.'
    ],
    bible_reference: 'Eclesiastes 4:12 — O cordão de três dobras não se rompe com facilidade.'
  },
  {
    title: 'Carta para o futuro',
    category: 'Reflexão',
    duration_minutes: 20,
    participants: '5 a 40 pessoas',
    objective: 'Levar cada jovem a refletir sobre seu propósito, metas espirituais e crescimento com Deus nos próximos meses.',
    materials: 'Folhas de papel, envelopes e canetas (música ambiente instrumental opcional).',
    steps: [
      'Coloque uma música calma de fundo e entregue uma folha e um envelope para cada jovem.',
      'Peça que escrevam uma carta para si mesmos daqui a 6 meses ou 1 ano.',
      'Sugira perguntas: "Como quero estar na minha intimidade com Deus?", "Que hábito preciso deixar hoje?", "Pelo que quero agradecer no futuro?".',
      'Cada jovem dobra a carta, coloca no envelope, lacra e escreve seu nome e WhatsApp por fora.',
      'O líder recolhe os envelopes para devolver em um encontro especial no futuro e ora pelo compromisso de cada um.'
    ],
    bible_reference: 'Jeremias 29:11 — Porque sou eu que conheço os planos que tenho para vocês, diz o Senhor.'
  },
  {
    title: 'Batata quente da gratidão',
    category: 'Quebra-gelo',
    duration_minutes: 10,
    participants: '6 a 30 pessoas',
    objective: 'Descontrair o ambiente e despertar um coração grato logo no início da reunião.',
    materials: '1 bola pequena ou objeto macio e celular para tocar música.',
    steps: [
      'Sente os jovens em círculo e entregue a bola para o primeiro participante.',
      'Toque uma música animada enquanto a bola passa rapidamente de mão em mão.',
      'Pause a música de surpresa; quem estiver com a bola cita um motivo específico pelo qual agradece a Deus esta semana.',
      'Retome a música por 6 a 8 rodadas para dar chance a vários jovens participarem.'
    ],
    bible_reference: '1 Tessalonicenses 5:18 — Deem graças em todas as circunstâncias.'
  },
  {
    title: 'Construindo a torre de papel',
    category: 'Integração',
    duration_minutes: 20,
    participants: '8 a 32 pessoas',
    objective: 'Estimular cooperação, escuta ativa e liderança servidora dentro do grupo.',
    materials: 'Folhas de jornal ou sulfite usado e rolos de fita crepe (1 conjunto por grupo).',
    steps: [
      'Divida os jovens em grupos de 4 ou 5 pessoas.',
      'Entregue 15 folhas de papel e 1 metro de fita crepe para cada equipe.',
      'Desafie-os a construir, em 10 minutos, a torre mais alta que consiga ficar em pé sozinha por 10 segundos.',
      'Meça as torres ao final do tempo e parabenize a equipe vencedora.',
      'Pergunte como foi dividir tarefas e relacione a base firme da torre com construir a vida sobre a Rocha (Cristo).'
    ],
    bible_reference: 'Mateus 7:24 — Quem ouve estas minhas palavras e as pratica é como um homem prudente que construiu a sua casa sobre a rocha.'
  },
  {
    title: 'Semáforo dos sentimentos',
    category: 'Reflexão',
    duration_minutes: 15,
    participants: '5 a 25 pessoas',
    objective: 'Abrir espaço seguro para os jovens expressarem como está sua vida emocional e espiritual na semana.',
    materials: '3 cartões ou folhas nas cores verde, amarela e vermelha.',
    steps: [
      'Explique o significado das cores: Verde = semana tranquila e firme com Deus; Amarelo = cansaço, dúvidas ou lutas; Vermelho = momento difícil precisando de oração.',
      'Coloque os três cartões no centro da roda.',
      'Convide quem quiser a pegar ou apontar a cor que representa sua semana e compartilhar em 1 minuto.',
      'Garanta um ambiente sem julgamentos e ore em duplas ou trios pelos que escolheram amarelo e vermelho.'
    ],
    bible_reference: 'Gálatas 6:2 — Levem os fardos pesados uns dos outros e, assim, cumpram a lei de Cristo.'
  },
  {
    title: 'Mímica das parábolas',
    category: 'Estudo bíblico',
    duration_minutes: 20,
    participants: '8 a 30 pessoas',
    objective: 'Relembrar os ensinamentos de Jesus através das parábolas de maneira criativa e participativa.',
    materials: 'Papéis dobrados com nomes de parábolas (Filho Pródigo, Bom Samaritano, Semeador, Ovelha Perdida, Dez Virgens, Talentos).',
    steps: [
      'Divida o grupo em duas equipes.',
      'Um representante sorteia uma parábola e tem 60 segundos para encená-la usando apenas gestos, sem falar.',
      'Se sua equipe acertar dentro do tempo, ganha o ponto.',
      'Ao final de cada encenação, leia a referência bíblica rapidamente e destaque a mensagem central de Jesus.'
    ],
    bible_reference: 'Mateus 13:34 — Jesus falou todas essas coisas à multidão por parábolas.'
  },
  {
    title: 'Caixa de oração anônima',
    category: 'Oração',
    duration_minutes: 15,
    participants: '5 a 40 pessoas',
    objective: 'Promover intercessão sincera uns pelos outros, inclusive por pedidos difíceis de falar em público.',
    materials: '1 caixa ou cesta, tiras de papel e canetas.',
    steps: [
      'Entregue uma tira de papel e uma caneta para cada jovem.',
      'Peça que escrevam um pedido de oração pessoal sem colocar o nome e dobrem o papel.',
      'Recolha todos os papéis na caixa, misture bem e peça para cada jovem retirar um papel (trocando se pegar o próprio).',
      'Em círculo e com música suave, cada um ora em silêncio ou em voz alta pelo pedido que tirou.',
      'Lembre o grupo de continuar orando por aquele pedido durante toda a semana.'
    ],
    bible_reference: 'Tiago 5:16 — Orem uns pelos outros, para serem curados. A oração de um justo é poderosa e eficaz.'
  },
  {
    title: 'Desafio da confiança (Guia cego)',
    category: 'Integração',
    duration_minutes: 15,
    participants: '6 a 24 pessoas',
    objective: 'Ensinar sobre confiar na direção de Deus e na voz certa mesmo diante de distrações.',
    materials: 'Vendas para os olhos (lenços ou faixas) e obstáculos leves (cadeiras, garrafas).',
    steps: [
      'Monte um pequeno percurso com obstáculos simples no espaço.',
      'Forme duplas: um participante coloca a venda e o outro será seu guia usando apenas a voz.',
      'Os demais colegas podem fazer sons suaves ou dar comandos errados (opcional) para representar distrações.',
      'O guia conduz seu parceiro com segurança até o outro lado e depois invertem os papéis.',
      'Converse sobre como discernir a voz do Bom Pastor no dia a dia.'
    ],
    bible_reference: 'João 10:27 — As minhas ovelhas ouvem a minha voz; eu as conheço, e elas me seguem.'
  },
  {
    title: 'Espelho da palavra (Encorajamento)',
    category: 'Reflexão',
    duration_minutes: 15,
    participants: '6 a 25 pessoas',
    objective: 'Fortalecer a autoestima cristã e abençoar cada jovem destacando qualidades dadas por Deus.',
    materials: 'Folhas de papel A4 ou cartões, fita adesiva e canetas.',
    steps: [
      'Cole uma folha nas costas de cada participante e distribua canetas.',
      'Ao som de uma música inspiradora, todos caminham pela sala escrevendo qualidades, palavras de bênção ou versículos nas costas dos amigos.',
      'Após 5 minutos, cada um retira sua folha e lê em silêncio o que o grupo escreveu.',
      'Convide 2 ou 3 jovens para compartilhar qual frase mais tocou seu coração.'
    ],
    bible_reference: '1 Tessalonicenses 5:11 — Por isso, exortem-se e edifiquem-se uns aos outros.'
  },
  {
    title: 'Corrente de oração por alvos',
    category: 'Oração',
    duration_minutes: 10,
    participants: '4 a 30 pessoas',
    objective: 'Unir o grupo em oração direcionada por amigos não cristãos, família e escola/trabalho.',
    materials: 'Nenhum (opcional: post-its para escrever nomes).',
    steps: [
      'Peça que cada jovem pense em 1 amigo ou familiar que precisa conhecer a Jesus.',
      'Forme trios de oração.',
      'No minuto 1, oram pelos familiares; no minuto 2, pelos amigos citados; no minuto 3, pelos estudos e trabalho.',
      'Finalize com todos de mãos dadas declarando fé pela salvação e avivamento da juventude.'
    ],
    bible_reference: '1 Timóteo 2:1 — Antes de tudo, recomendo que se façam súplicas, orações, intercessões e ação de graças por todos os homens.'
  },
  {
    title: 'Stop bíblico',
    category: 'Competição',
    duration_minutes: 25,
    participants: '4 a 30 pessoas',
    objective: 'Testar conhecimentos bíblicos de forma empolgante e rápida em formato de jogo.',
    materials: 'Folhas impressas ou cadernos e canetas.',
    steps: [
      'Cada jovem ou dupla desenha 5 colunas no papel: Personagem, Livro da Bíblia, Lugar/Cidade, Milagre/Evento e Palavra-chave.',
      'Um líder sorteia uma letra (ex.: M, P, S, J, D, E) e dá o sinal de início.',
      'Quem preencher todas as colunas grita "STOP!" e todos param de escrever.',
      'Corrijam juntos: 10 pontos para respostas únicas, 5 pontos para repetidas.',
      'Jogue 4 ou 5 rodadas e celebre os vencedores.'
    ],
    bible_reference: 'Josué 1:8 — Não deixe de falar as palavras deste Livro da Lei e de meditar nele de dia e de noite.'
  }
];
