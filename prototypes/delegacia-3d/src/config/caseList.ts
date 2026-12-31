// PROTOTYPE - NOT FOR PRODUCTION
/**
 * As histórias dos casos, por capítulo, na ordem em que chegam. Regras em cases.ts; prêmio e dificuldade médios em chapters.ts.
 * O resumo do telefone não pode adiantar nada que só a investigação descobriria.
 * `ending` é o que a última etapa revela na primeira vez; `otherEnding`, na segunda. As pistas do meio servem para os dois.
 */
import type { CaseConfig, CaseStep, Clue, ClueKind } from './cases.ts';
import type { CaseTier } from './cases.ts';
import type { Chapter } from './chapters.ts';

const clue = (kind: ClueKind) => (text: string): Clue => ({ kind, text });
const [evidence, testimony, suspect] = [clue('evidence'), clue('testimony'), clue('suspect')];

type Step = Omit<CaseStep, 'clues'> & { clues?: readonly Clue[] };
/** Investigação: nunca falha. */
const look = (id: string, objective: string, officers: number, ...clues: Clue[]): Step => ({ id, kind: 'investigation', objective, officers, clues });
/** Interrogatório na sala própria. Sem dificuldade, não falha. */
const ask = (id: string, objective: string, difficulty: number | undefined, ...clues: Clue[]): Step =>
  ({ id, kind: 'interrogation', objective, officers: 1, requiredRoom: 'interrogation', difficulty, clues });
/** Operação de rua, com viatura. */
const raid = (id: string, objective: string, officers: number, difficulty?: number): Step => ({ id, kind: 'operation', objective, officers, needsVehicle: true, difficulty });
/** Operação grande: três policiais e o Arsenal. */
const siege = (id: string, objective: string, difficulty: number): Step => ({ ...raid(id, objective, 3, difficulty), requiredRoom: 'armory' });

interface Story extends Pick<CaseConfig, 'id' | 'title' | 'type' | 'phoneSummary' | 'description' | 'otherEnding'> {
  pay: readonly [money: number, xp: number];
  steps: readonly Step[];
  ending: readonly Clue[];
}
const chapter = (number: Chapter, tier: CaseTier, urgency: CaseConfig['urgency'], tokens: number, stories: readonly Story[]): CaseConfig[] =>
  stories.map(({ pay: [money, xp], steps, ending, ...story }) => ({
    ...story, chapter: number, tier, urgency, tokens, reward: { money, xp },
    steps: steps.map((s, i) => ({ ...s, clues: i === steps.length - 1 ? ending : s.clues ?? [] })),
  }));

export const CASES: readonly CaseConfig[] = [
  // Quadrilha do Asfalto. Não falham nem ferem: é onde o jogador aprende.
  ...chapter(1, 1, 'baixa', 3, [
    {
      id: 'missing_bikes', title: 'Bicicletas Desaparecidas', type: 'Furto', pay: [600, 40],
      phoneSummary: 'Três bicicletas sumiram na mesma praça em uma semana.',
      description: 'Os donos registraram o sumiço sempre no fim da tarde. A praça tem um único portão aberto nesse horário.',
      steps: [raid('stakeout', 'Vigiar a praça e abordar o suspeito', 2)],
      ending: [evidence('As bicicletas estavam em um depósito atrás da praça.'), testimony('O dono do depósito também guardava celulares do Duas Rodas.')],
      otherEnding: [evidence('As bicicletas estavam em uma van, já pintadas de outra cor.'), suspect('O pintor vendia todas como novas, com laço e tudo.')],
    },
    {
      id: 'night_graffiti', title: 'O Pichador da Escola', type: 'Vandalismo', pay: [900, 60],
      phoneSummary: 'O muro da escola amanheceu pichado pela terceira vez.',
      description: 'A diretora pintou o muro duas vezes neste mês. As pichações aparecem sempre na madrugada de sexta.',
      steps: [
        { ...look('cameras', 'Rever as câmeras da rua', 1, evidence('Alguém de mochila vermelha passa às 3h com uma escada.')), hook: 'Antes de sair, a pessoa olha direto para a câmera e acena. Ela vai voltar.' },
        { id: 'watch', kind: 'operation', objective: 'Esperar o pichador na sexta à noite', officers: 1 },
      ],
      ending: [suspect('Era um ex-aluno, que aceitou pintar um mural no lugar.')],
      otherEnding: [suspect('Era o vendedor de tintas, que lucrava com cada pintura nova.')],
    },
    {
      id: 'fake_tickets', title: 'Ingressos Falsos', type: 'Golpe', pay: [700, 50],
      phoneSummary: 'Torcedores foram barrados no estádio com ingressos repetidos.',
      description: 'Vinte pessoas compraram o mesmo lugar. Todas pagaram em dinheiro, na rua ao lado do estádio.',
      steps: [
        { ...look('compare', 'Comparar os ingressos apreendidos', 1, evidence('Todos têm a mesma mancha de tinta no canto.')), hook: 'No verso de um deles há um recado: “hoje, portão 4, depois do jogo”.' },
        raid('seller', 'Abordar o vendedor na saída do jogo', 2),
      ],
      ending: [suspect('O vendedor guardava a impressora no porta-malas.')],
      otherEnding: [suspect('O vendedor também foi enganado: comprou tudo do porteiro do estádio.')],
    },
    {
      id: 'missing_dog', title: 'O Cachorro do Padeiro', type: 'Desaparecimento', pay: [800, 50],
      phoneSummary: 'O cachorro da padaria sumiu na hora da entrega.',
      description: 'O portão ficou aberto por cinco minutos. O bairro inteiro conhece o animal, mas ninguém viu nada.',
      steps: [
        { ...look('neighbors', 'Ouvir os vizinhos da padaria', 2, testimony('Uma entregadora ouviu latidos no caminhão da farinha.')), hook: 'O caminhão já voltou ao depósito, com a porta de trás aberta.' },
        raid('warehouse', 'Procurar no depósito da farinha', 1),
      ],
      ending: [evidence('O cachorro dormia em cima dos sacos, coberto de farinha.')],
      otherEnding: [evidence('O cachorro desceu na primeira parada: a porta do açougue.')],
    },
    {
      id: 'tow_truck', title: 'O Guincho Fantasma', type: 'Furto de veículos', pay: [750, 50],
      phoneSummary: 'Um guincho levou cinco carros que estavam bem estacionados.',
      description: 'Os donos foram buscar os carros no pátio da prefeitura, mas nenhum deles deu entrada lá.',
      steps: [
        { ...look('receipts', 'Conferir os recibos deixados na calçada', 1, evidence('O telefone do recibo é de uma pizzaria.')), hook: 'A pizzaria desliga ao ouvir a palavra guincho. E um sexto carro acaba de sumir.' },
        raid('bait', 'Deixar um carro de isca e seguir o guincho', 2),
      ],
      ending: [suspect('O motorista entregava tudo a um galpão da Dona Asfalto.')],
      otherEnding: [suspect('O motorista cobrava resgate dos donos, com cartão fidelidade.')],
    },
    {
      id: 'fair_parts', title: 'Peças na Feira', type: 'Receptação', pay: [750, 50],
      phoneSummary: 'Uma barraca da feira vende retrovisores bons demais para o preço.',
      description: 'Um cliente comprou de volta o retrovisor que tinham levado do carro dele na véspera.',
      steps: [
        { ...look('numbers', 'Conferir a numeração das peças', 1, evidence('As peças são de carros roubados nesta semana.')), hook: 'O feirante viu a equipe olhando as peças. Ele já está guardando tudo.' },
        raid('stall', 'Fechar a barraca antes da feira acabar', 2),
      ],
      ending: [testimony('Quem trazia as peças era o Duas Rodas, sempre com pressa.')],
      otherEnding: [testimony('O feirante comprava as peças do próprio cunhado, que é mecânico.')],
    },
  ]),

  // Quadrilha da Arte
  ...chapter(2, 2, 'média', 5, [
    {
      id: 'swapped_painting', title: 'O Quadro Trocado', type: 'Furto de arte', pay: [2300, 110],
      phoneSummary: 'O quadro de um restaurante mudou de cor de um dia para o outro.',
      description: 'O dono jura que o mar da pintura era azul. Agora é verde, e a tinta ainda gruda no dedo.',
      steps: [
        { ...look('paint', 'Analisar a tinta do quadro', 1, evidence('É uma cópia, feita há menos de dois dias.'), suspect('Uma cliente mediu a parede com um guardanapo.')), hook: 'O guardanapo ficou na mesa. No verso, o endereço de um ateliê.' },
        raid('studio', 'Entrar no ateliê do copista', 2, 21),
      ],
      ending: [testimony('A encomenda veio de uma mulher que joga cartas: a Carta Marcada.')],
      otherEnding: [suspect('O copista era o garçom, que achava o original feio.')],
    },
    {
      id: 'forged_bills', title: 'Notas Falsas no Mercado', type: 'Falsificação', pay: [2000, 100],
      phoneSummary: 'Comerciantes do mercado receberam notas falsas.',
      description: 'As notas começaram a circular há dez dias, sempre em compras pequenas.',
      steps: [
        { ...look('evidence', 'Reunir as notas e ouvir os comerciantes', 1, evidence('Todas as notas têm o mesmo número de série.'), suspect('O pagador usa sempre um boné verde.')), hook: 'O boné verde está na fila do mercado agora, com mais uma nota na mão.' },
        ask('questioning', 'Interrogar o suspeito de boné verde', 14),
      ],
      ending: [testimony('O suspeito entregou o endereço da gráfica.')],
      otherEnding: [testimony('Ele achou a mala de notas no ônibus, e entregou quem a esqueceu.')],
    },
    {
      id: 'stolen_cars', title: 'Carros Sem Placa', type: 'Roubo de veículos', pay: [2800, 130],
      phoneSummary: 'Quatro carros sumiram de estacionamentos do centro.',
      description: 'Todos os modelos são iguais e nenhum alarme disparou. Alguém está copiando as chaves.',
      steps: [
        { ...look('lots', 'Visitar os estacionamentos', 2, evidence('Os quatro donos usaram o mesmo lava-rápido.'), suspect('Um funcionário do lava-rápido pediu demissão ontem.')), hook: 'No armário dele ficaram quatro chaves copiadas. E uma quinta, ainda quente.' },
        raid('workshop', 'Entrar na oficina clandestina', 2, 22),
      ],
      ending: [evidence('Os carros estavam na oficina, ainda inteiros.')],
      otherEnding: [evidence('Os carros já estavam em um caminhão, prontos para sair da cidade.')],
    },
    {
      id: 'ghost_guest', title: 'O Hóspede Fantasma', type: 'Estelionato', pay: [2200, 110],
      phoneSummary: 'Um hóspede sumiu de três hotéis sem pagar a conta.',
      description: 'O nome muda, mas a letra na ficha de entrada é a mesma. Ele sempre pede um quarto perto da escada.',
      steps: [
        { ...look('cards', 'Comparar as fichas dos hotéis', 1, evidence('Os três documentos têm a mesma foto.')), hook: 'O porteiro da noite viu a foto, ficou pálido e pediu para sair mais cedo.' },
        { ...ask('porter', 'Interrogar o porteiro da noite', 14, testimony('O porteiro recebia para avisar quais quartos estavam vagos.')), hook: 'O telefone do porteiro toca: “O quarto hotel tem vaga perto da escada?”' },
        raid('lobby', 'Esperar o hóspede no quarto hotel', 2, 20),
      ],
      ending: [suspect('Ele chegou com outro nome e a mesma mala.')],
      otherEnding: [suspect('Eram dois irmãos gêmeos, que se revezavam na recepção.')],
    },
    {
      id: 'pharmacy_raids', title: 'As Farmácias da Madrugada', type: 'Arrombamento', pay: [2600, 120],
      phoneSummary: 'Duas farmácias foram arrombadas na mesma noite.',
      description: 'Só levaram remédios caros, e os alarmes foram cortados do lado de fora. Quem fez sabia o que procurar.',
      steps: [
        { ...look('wires', 'Examinar os alarmes cortados', 2, evidence('Os fios foram cortados com alicate de eletricista.'), suspect('A mesma empresa instalou os dois alarmes.')), hook: 'A empresa atende só mais uma farmácia no bairro. O alarme dela acaba de ficar mudo.' },
        raid('ambush', 'Montar guarda na terceira farmácia', 2, 22),
      ],
      ending: [evidence('Os remédios estavam na van da empresa de alarmes.'), testimony('O instalador aprendeu a cortar alarmes com a Cofre.')],
      otherEnding: [evidence('Os remédios estavam na casa do gerente, com as notas fiscais.')],
    },
    {
      id: 'empty_frame', title: 'A Moldura Vazia', type: 'Furto de arte', pay: [2500, 120],
      phoneSummary: 'Um colecionador acordou e só encontrou a moldura na parede.',
      description: 'A tela foi cortada rente à madeira. O alarme da casa estava ligado a noite inteira.',
      steps: [
        { ...look('room', 'Examinar a sala da casa', 2, evidence('A janela só abre por dentro.')), hook: 'No chão há um fio dourado, igual ao da luva do mordomo.' },
        { ...ask('butler', 'Interrogar o mordomo', 14, testimony('Uma convidada pediu para ver a sala sozinha.')), hook: 'A convidada acaba de comprar uma passagem só de ida. O ônibus sai em uma hora.' },
        raid('station', 'Parar a convidada na rodoviária', 2, 21),
      ],
      ending: [evidence('A tela estava enrolada em um guarda-chuva.'), testimony('Ela levaria o quadro a um leilão da Madame X.')],
      otherEnding: [suspect('A mala estava vazia: o colecionador escondeu a tela pelo seguro.')],
    },
    {
      id: 'silent_auction', title: 'O Leilão das Joias', type: 'Receptação', pay: [2400, 115],
      phoneSummary: 'Uma joalheria viu as próprias joias à venda em um catálogo.',
      description: 'O catálogo chegou pelo correio, sem remetente. As joias tinham sumido do cofre há um mês.',
      steps: [
        { ...look('catalog', 'Rastrear a gráfica do catálogo', 2, evidence('A gráfica imprimiu só doze cópias, todas em papel perfumado.')), hook: 'A última página traz a data do leilão: é hoje à noite.' },
        { ...ask('printer', 'Interrogar o dono da gráfica', 14, testimony('A entrega foi em uma mansão com portão dourado.')), hook: 'Doze carros pretos acabam de passar pelo portão dourado. As luzes se apagaram.' },
        raid('gate', 'Cercar a mansão durante o leilão', 2, 22),
      ],
      ending: [evidence('As joias estavam no piano.'), testimony('Quem abriu o cofre da loja foi a Cofre, com um estetoscópio.')],
      otherEnding: [evidence('As joias estavam no bolso do leiloeiro.'), suspect('Os doze compradores eram parentes dele.')],
    },
  ]),

  // Quadrilha do Porto
  ...chapter(3, 3, 'alta', 11, [
    {
      id: 'museum_heist', title: 'O Roubo do Museu', type: 'Caso Especial', pay: [5500, 320],
      phoneSummary: 'Uma peça valiosa sumiu do museu durante a noite.',
      description: 'O alarme não tocou e nenhuma porta foi forçada. A peça sumiu entre a ronda das 2h e a das 4h.',
      steps: [
        { ...look('scene', 'Examinar o museu', 2, evidence('O alarme foi desligado com um cartão de funcionário.'), evidence('Há fibras de uniforme na vitrine.')), hook: 'O cartão usado é o do vigia da noite. Ele jura que nunca o perdeu.' },
        { ...ask('guard', 'Interrogar o vigia da noite', undefined, testimony('O vigia emprestou o cartão a um antigo colega.'), testimony('A peça será vendida em um galpão do porto.')), hook: 'O comprador antecipou a visita. As luzes do galpão já estão acesas.' },
        siege('raid', 'Entrar no galpão do porto', 60),
      ],
      ending: [evidence('A peça foi recuperada intacta.')],
      otherEnding: [evidence('A peça do galpão era falsa. A verdadeira nunca saiu do depósito do museu.')],
    },
    {
      id: 'dark_lighthouse', title: 'O Farol Apagado', type: 'Sabotagem', pay: [5600, 330],
      phoneSummary: 'O farol do porto apagou três noites seguidas.',
      description: 'A lâmpada é nova e o gerador funciona. Nas três noites, um barco entrou na baía sem se identificar.',
      steps: [
        { ...look('tower', 'Subir no farol e checar os fios', 2, evidence('Há tinta preta fresca nas lentes.')), hook: 'Na escada há um guardanapo de restaurante. O faroleiro diz que jantou em casa.' },
        { ...ask('keeper', 'Interrogar o faroleiro', 18, testimony('Ele ganhou três jantares grátis, sempre longe do farol.')), hook: 'O quarto convite para jantar chegou hoje. O farol vai apagar de novo esta noite.' },
        siege('landing', 'Esperar o barco na praia', 62),
      ],
      ending: [testimony('A tinta nas lentes é trabalho do Fumaça.'), evidence('O barco trazia perfumes sem nota.')],
      otherEnding: [suspect('O barco era de pescadores, que fugiam da multa por pesca proibida.')],
    },
    {
      id: 'port_network', title: 'A Rede do Porto', type: 'Caso Especial', pay: [7000, 390],
      phoneSummary: 'Contêineres vazios chegam ao porto com lacres novos.',
      description: 'Seis cargas de eletrônicos sumiram entre o navio e o depósito. Os lacres eram verdadeiros.',
      steps: [
        { ...look('records', 'Cruzar os registros do porto', 2, evidence('Os seis contêineres passaram pelo mesmo guindaste.'), evidence('Os lacres saíram de um lote dado como perdido.')), hook: 'O operador desse guindaste pediu folga hoje, pela primeira vez em nove anos.' },
        { ...ask('operator', 'Interrogar o operador do guindaste', 18, testimony('O operador recebia ordens por rádio, sempre à noite.'), suspect('A voz no rádio era do chefe do depósito.')), hook: 'O rádio dele chia no meio do interrogatório: “Por que o guindaste parou?”' },
        { ...look('signal', 'Rastrear o sinal do rádio', 2, evidence('O sinal sai de um barco ancorado fora do cais.')), hook: 'O barco acaba de apagar as luzes e começou a recolher a âncora.' },
        siege('boarding', 'Abordar o barco', 70),
      ],
      ending: [evidence('As seis cargas estavam no porão.'), testimony('A tripulação só obedece ao Capitão Maré.')],
      otherEnding: [evidence('O barco estava vazio. As cargas voltaram à noite para o mesmo depósito.')],
    },
    {
      id: 'frozen_fish', title: 'Peixe Congelado', type: 'Contrabando', pay: [5500, 330],
      phoneSummary: 'Um caminhão de peixe pesa o dobro do que deveria.',
      description: 'A balança da estrada foi testada duas vezes. O motorista diz que o peixe este ano está gordo.',
      steps: [
        { ...look('scale', 'Seguir a rota do caminhão', 2, evidence('O caminhão para sempre no mesmo armazém, às 4h.')), hook: 'O motorista viu a equipe no retrovisor e deu três voltas na mesma rotatória.' },
        { ...ask('driver', 'Interrogar o motorista', 18, testimony('Ele nunca viu a carga: um homem de capuz é quem enche o baú.')), hook: 'Outro motorista foi chamado às pressas. A câmara fria já está aberta.' },
        siege('coldroom', 'Entrar na câmara fria', 62),
      ],
      ending: [evidence('Havia relógios dentro dos blocos de gelo.'), suspect('O homem de capuz é o Sombra.')],
      otherEnding: [evidence('Havia só gelo: o dono cobrava água pelo preço de peixe.')],
    },
    {
      id: 'station_leak', title: 'O Vazamento', type: 'Caso Especial', pay: [5800, 340],
      phoneSummary: 'Três operações falharam porque alguém avisou os alvos.',
      description: 'Os galpões estavam vazios, com café ainda quente. Poucas pessoas sabiam os endereços.',
      steps: [
        { ...look('radio_logs', 'Revisar as gravações do rádio', 2, evidence('Há um clique estranho antes de cada operação.'), evidence('O sinal também é ouvido em uma loja de eletrônicos.')), hook: 'A loja fica em frente à delegacia, com a antena virada para cá.' },
        { ...ask('shopkeeper', 'Interrogar o dono da loja', 18, testimony('Ele vendia as conversas do rádio a uma quadrilha.')), hook: 'Ele aceitou passar um endereço falso. Alguém respondeu: “Já estou a caminho”.' },
        siege('trap', 'Armar uma operação falsa e cercar a quadrilha', 62),
      ],
      ending: [suspect('A quadrilha inteira apareceu no endereço errado.')],
      otherEnding: [suspect('Só apareceu um repórter, que comprava as notícias antes de todos.')],
    },
    {
      id: 'lost_container', title: 'O Contêiner 404', type: 'Furto de carga', pay: [5700, 330],
      phoneSummary: 'Um contêiner inteiro sumiu do pátio do porto.',
      description: 'Ele tem doze metros e pesa vinte toneladas. No sistema, o lugar dele nunca foi ocupado.',
      steps: [
        { ...look('yard', 'Medir as marcas no pátio', 2, evidence('Alguém pintou outro número na lateral dele.')), hook: 'O registro foi apagado às 3h, com a senha de quem estava no plantão.' },
        { ...ask('clerk', 'Interrogar o digitador do porto', 18, testimony('Ele apagou o registro em troca de uma dívida perdoada.')), hook: 'Um trem de carga saiu do porto há dez minutos, com um vagão a mais.' },
        siege('train', 'Parar o trem de carga', 64),
      ],
      ending: [evidence('O contêiner estava no último vagão.'), testimony('A troca foi planejada pelo Sombra, em uma só noite.')],
      otherEnding: [evidence('O contêiner virou a casa nova do digitador, com varanda.')],
    },
    {
      id: 'last_train', title: 'O Trem das Onze', type: 'Caso Especial', pay: [6900, 390],
      phoneSummary: 'Um vagão blindado chegou vazio à última estação.',
      description: 'O trem não parou no caminho e o lacre estava inteiro. O carregamento era de joias.',
      steps: [
        { ...look('wagon', 'Examinar o vagão', 2, evidence('O piso tem um alçapão que não está na planta.')), hook: 'O alçapão tem parafusos novos, todos com a marca da mesma oficina.' },
        { ...ask('mechanic', 'Interrogar o mecânico dos vagões', 18, testimony('Pagaram ao mecânico por uma reforma sem nota.'), suspect('Quem pagou usava uniforme da ferrovia.')), hook: 'No mapa da oficina, um túnel foi riscado com força, como se não devesse estar ali.' },
        { ...look('tunnel', 'Percorrer o túnel desativado', 2, evidence('Há trilhos limpos em um túnel fechado há vinte anos.')), hook: 'No fim do túnel, uma luz acaba de acender na plataforma abandonada.' },
        siege('platform', 'Cercar a plataforma abandonada', 66),
      ],
      ending: [evidence('As joias estavam em um carrinho de manutenção.')],
      otherEnding: [evidence('As joias estavam no quepe do maquinista, uma por uma.')],
    },
    {
      id: 'night_divers', title: 'Mergulho Noturno', type: 'Contrabando', pay: [5800, 340],
      phoneSummary: 'Moradores viram luzes debaixo da água, perto do cais.',
      description: 'As luzes aparecem às terças. No dia seguinte, a areia tem marcas de caixas pesadas.',
      steps: [
        { ...look('beach', 'Procurar marcas na praia', 2, evidence('As marcas levam a uma escola de mergulho fechada.')), hook: 'A escola fechou há um ano, mas o piso do vestiário está molhado.' },
        { ...ask('teacher', 'Interrogar o professor de mergulho', 18, testimony('Ele alugou os cilindros para seis alunos que não sabiam nadar.')), hook: 'Os seis cilindros saíram de novo hoje. É terça-feira.' },
        siege('pier', 'Esperar os mergulhadores no cais', 64),
      ],
      ending: [evidence('As caixas tinham motores roubados.'), testimony('O rádio de um deles chamava pelo Capitão Maré.')],
      otherEnding: [evidence('As caixas eram de um barco afundado, com um tesouro de verdade.')],
    },
  ]),

  // Quadrilha dos Golpes
  ...chapter(4, 3, 'alta', 13, [
    {
      id: 'fake_bank', title: 'O Banco de Mentira', type: 'Golpe', pay: [8500, 430],
      phoneSummary: 'Uma agência de banco abriu na segunda e sumiu na sexta.',
      description: 'Tinha fila, senha e cafezinho. Duzentas pessoas depositaram dinheiro em um balcão de papelão.',
      steps: [
        { ...look('office', 'Examinar a sala vazia', 2, evidence('Os móveis foram alugados em nome de um teatro.')), hook: 'Atrás do balcão há um roteiro: “O caixa sorri e pede a senha”.' },
        { ...ask('teller', 'Interrogar o caixa do banco', 30, testimony('Ele é ator e achava que era um filme.')), hook: 'Ele já foi chamado para a próxima gravação: outra agência, amanhã às dez.' },
        siege('second_branch', 'Fechar a próxima agência na inauguração', 98),
      ],
      ending: [suspect('O gerente de terno azul era o Bom de Papo.')],
      otherEnding: [suspect('O diretor do teatro queria pagar a reforma do palco.')],
    },
    {
      id: 'cousin_heritage', title: 'A Herança do Primo', type: 'Estelionato', pay: [8000, 420],
      phoneSummary: 'Dezenas de pessoas herdaram o mesmo castelo.',
      description: 'As cartas pedem uma pequena taxa para liberar a herança. O castelo existe, mas é um parque aquático.',
      steps: [
        { ...look('letters', 'Comparar as cartas', 2, evidence('Todas foram seladas na mesma agência dos correios.')), hook: 'O carteiro dessa agência também herdou o castelo. E já pagou a taxa.' },
        { ...ask('postman', 'Interrogar o carteiro', 30, testimony('As respostas vão para uma caixa postal no centro.')), hook: 'A caixa postal está cheia. Alguém avisou que vem buscar tudo hoje.' },
        siege('mailbox', 'Vigiar a caixa postal', 96),
      ],
      ending: [suspect('Quem buscou as cartas foi um funcionário do cartório.')],
      otherEnding: [suspect('Quem buscou foi uma vovó de 82 anos, com três celulares.')],
    },
    {
      id: 'atm_blast', title: 'O Caixa Que Falava', type: 'Fraude', pay: [8800, 440],
      phoneSummary: 'Um caixa eletrônico pede a senha em voz alta.',
      description: 'A voz é educada e diz bom dia. Quem responde perde o saldo em dez minutos.',
      steps: [
        { ...look('machine', 'Abrir o caixa eletrônico', 2, evidence('Há um celular colado atrás da tela.')), hook: 'O celular tocou na mão da equipe. A voz disse: “Bom dia. Sua senha, por favor?”' },
        { ...look('calls', 'Rastrear as ligações do celular', 2, evidence('A voz vem de uma sala em cima da lotérica.')), hook: 'A lotérica já fechou, mas no andar de cima alguém ensaia: “Bom dia, bom dia”.' },
        siege('upstairs', 'Entrar na sala', 100),
      ],
      ending: [evidence('Havia dez caixas prontos para instalar.'), testimony('O Faísca abria as máquinas sem fazer barulho, para variar.')],
      otherEnding: [suspect('A voz era do dono da lotérica, que já foi locutor de rádio.')],
    },
    {
      id: 'dream_condo', title: 'Condomínio dos Sonhos', type: 'Golpe', pay: [10_000, 480],
      phoneSummary: 'Quarenta famílias compraram a mesma casa na praia.',
      description: 'A maquete é linda. No endereço, há um terreno com duas cabras e uma placa de vende-se.',
      steps: [
        { ...look('land', 'Visitar o terreno', 2, evidence('A placa tem o telefone de uma imobiliária fechada.')), hook: 'A equipe ligou para o número mesmo assim. Um corretor atendeu e ofereceu a mesma casa.' },
        { ...ask('realtor', 'Interrogar o corretor', 30, testimony('Ele só recebia as chaves, sempre de um homem simpático.')), hook: 'A última comissão dele caiu ontem, vinda de uma conta sem nome.' },
        { ...look('accounts', 'Seguir os pagamentos', 2, evidence('O dinheiro passa por nove contas e some na décima.')), hook: 'Hoje, a décima conta pagou o aluguel de um salão, com maquete e champanhe.' },
        siege('showroom', 'Cercar o salão de vendas', 104),
      ],
      ending: [evidence('Havia maquetes de mais seis cidades.'), suspect('O homem simpático é o Bom de Papo.')],
      otherEnding: [suspect('O dono das cabras vendia o próprio terreno, um pouco por dia.')],
    },
    {
      id: 'miracle_cream', title: 'O Creme Milagroso', type: 'Propaganda enganosa', pay: [8200, 420],
      phoneSummary: 'Um creme promete rejuvenescer vinte anos em uma noite.',
      description: 'Os clientes só ganharam manchas verdes. A foto do antes e depois é de avó e neta.',
      steps: [
        { ...look('formula', 'Analisar o creme', 2, evidence('É pasta de abacate com corante.')), hook: 'A modelo da propaganda acaba de ligar: ela também ficou verde.' },
        { ...ask('model', 'Interrogar a modelo da propaganda', 30, testimony('A gravação foi em uma fábrica de sorvete parada.')), hook: 'A fábrica está parada há anos, mas hoje a chaminé solta fumaça.' },
        siege('factory', 'Fechar a fábrica', 96),
      ],
      ending: [suspect('O químico da fábrica nunca passou do primeiro ano.')],
      otherEnding: [evidence('O creme era só fachada: a fábrica imprimia boletos falsos.')],
    },
    {
      id: 'cloned_voices', title: 'Alô, Mãe?', type: 'Golpe por telefone', pay: [9000, 450],
      phoneSummary: 'Mães receberam ligações dos filhos pedindo dinheiro.',
      description: 'A voz era idêntica. Os filhos estavam em casa, no quarto ao lado.',
      steps: [
        { ...look('recordings', 'Ouvir as gravações', 2, evidence('No fundo de todas toca o mesmo relógio de parede.')), hook: 'Todos os filhos levaram o celular para consertar no mesmo mês.' },
        { ...ask('repairman', 'Interrogar o técnico de telefones', 30, testimony('Ele copiou os áudios dos celulares que consertava.')), hook: 'O celular do técnico toca. É a voz dele mesmo, pedindo dinheiro.' },
        siege('callcenter', 'Entrar na central das ligações', 100),
      ],
      ending: [evidence('As vozes eram montadas por computador.'), testimony('O programa foi escrito pelo Doutor Zero.')],
      otherEnding: [suspect('As vozes eram de um imitador famoso, sem trabalho desde o verão.')],
    },
    {
      id: 'rigged_lottery', title: 'O Sorteio Combinado', type: 'Fraude', pay: [10_000, 480],
      phoneSummary: 'A mesma família ganhou o sorteio do bairro nove vezes.',
      description: 'O prêmio é um carro por semana. A família não tem garagem, e ninguém nela dirige.',
      steps: [
        { ...look('globe', 'Examinar o globo do sorteio', 2, evidence('Uma das bolinhas é mais pesada que as outras.')), hook: 'O apresentador tentou trocar a bolinha quando achou que ninguém olhava.' },
        { ...ask('announcer', 'Interrogar o apresentador', 30, testimony('Ele recebe o resultado em um envelope, na véspera.')), hook: 'O envelope do próximo sorteio já chegou. O sobrenome é o de sempre.' },
        { ...look('cars', 'Procurar os nove carros', 2, evidence('Os carros foram vendidos no mesmo dia, na mesma loja.')), hook: 'O décimo carro já está na loja, com placa de vendido. O sorteio é hoje.' },
        siege('draw', 'Interromper o décimo sorteio', 104),
      ],
      ending: [suspect('A loja de carros pagava pelo sorteio e lucrava em dobro.')],
      otherEnding: [suspect('A avó da família escolhia as bolinhas pelo som.')],
    },
    {
      id: 'ghost_school', title: 'A Faculdade Fantasma', type: 'Falsificação', pay: [8500, 430],
      phoneSummary: 'Um hospital contratou três médicos com o mesmo diploma.',
      description: 'O papel, a assinatura e a mancha de café são iguais. A faculdade fica em uma rua que não existe.',
      steps: [
        { ...look('diplomas', 'Examinar os diplomas', 2, evidence('A mancha de café também é impressa.')), hook: 'Um dos três médicos desmaiou ao ver uma injeção.' },
        { ...ask('graduate', 'Interrogar um dos formados', 30, testimony('O curso durou uma tarde, com lanche incluído.')), hook: 'A próxima turma se forma hoje à tarde. São duzentas cadeiras.' },
        siege('campus', 'Fechar a formatura', 98),
      ],
      ending: [evidence('Havia diplomas de piloto prontos.'), testimony('Os pagamentos iam para uma conta que assina com um zero.')],
      otherEnding: [suspect('O reitor era o dono da lanchonete, que só queria vender o lanche.')],
    },
    {
      id: 'blackout_heist', title: 'O Apagão da Avenida', type: 'Assalto', pay: [10_000, 490],
      phoneSummary: 'A luz da avenida cai por quatro minutos, toda quinta.',
      description: 'Em cada apagão, um banco diferente perde o dinheiro do dia. A companhia de luz não registra falha nenhuma.',
      steps: [
        { ...look('substation', 'Examinar a subestação', 2, evidence('Alguém instalou um relógio na chave geral.')), hook: 'O relógio já está armado para esta quinta, com um minuto a mais.' },
        { ...look('pattern', 'Prever o próximo banco', 2, evidence('Os bancos seguem a ordem da lista telefônica.')), hook: 'O próximo da lista é o maior banco da avenida. E o eletricista de lá faltou hoje.' },
        { ...ask('electrician', 'Interrogar o eletricista', 32, testimony('Ele vendeu o relógio a um homem com cheiro de pólvora.')), hook: 'É quinta à noite, e as luzes da avenida começaram a piscar.' },
        siege('fourth_bank', 'Esperar o apagão dentro do banco', 106),
      ],
      ending: [suspect('O cofre estava com explosivos do Faísca.')],
      otherEnding: [suspect('O gerente apagava a luz para esconder o que já tinha levado.')],
    },
  ]),

  // O Sindicato
  ...chapter(5, 3, 'alta', 15, [
    {
      id: 'silent_witness', title: 'A Testemunha Calada', type: 'Ameaça', pay: [11_000, 530],
      phoneSummary: 'A principal testemunha de um julgamento parou de falar.',
      description: 'Ela recebeu uma flor branca por dia, durante uma semana. Na sétima, desistiu de depor.',
      steps: [
        { ...look('flowers', 'Descobrir de onde vêm as flores', 2, evidence('A floricultura só vende para enterros.')), hook: 'Há uma coroa encomendada para o dia do julgamento, com o nome da testemunha.' },
        { ...ask('florist', 'Interrogar a florista', 45, testimony('Quem paga é uma senhora de véu, que nunca mostra o rosto.')), hook: 'A testemunha aceitou falar. Na porta dela, alguém deixou mais uma flor.' },
        siege('escort', 'Levar a testemunha ao tribunal', 146),
      ],
      ending: [testimony('Ela contou tudo: a senhora de véu é a Viúva.')],
      otherEnding: [suspect('O advogado do réu mandava as flores e punha a culpa em outros.')],
    },
    {
      id: 'judge_letter', title: 'O Juiz e a Carta', type: 'Chantagem', pay: [12_000, 550],
      phoneSummary: 'Um juiz soltou três réus no mesmo dia e pediu férias.',
      description: 'Na mesa dele havia uma carta queimada pela metade. A parte que sobrou só diz: "nós sabemos do barco".',
      steps: [
        { ...look('ashes', 'Recuperar a carta queimada', 2, evidence('O papel tem a marca de um hotel de luxo.')), hook: 'Um quarto desse hotel está pago até o fim do mês, com ordem de ninguém entrar.' },
        { ...look('hotel', 'Revistar o quarto do hotel', 2, evidence('Há fotos de doze juízes em um envelope.')), hook: 'No verso de uma das fotos há um horário, com a letra do secretário do juiz.' },
        { ...ask('secretary', 'Interrogar o secretário do juiz', 45, testimony('Ele entregava a agenda do juiz toda segunda-feira.')), hook: 'O próximo encontro é hoje. E o juiz já saiu de casa, com uma mala.' },
        siege('meeting', 'Cercar o encontro da chantagem', 152),
      ],
      ending: [evidence('As fotos foram recuperadas.'), testimony('Os bilhetes eram levados pelo Dedos Leves.')],
      otherEnding: [suspect('O secretário fazia tudo sozinho, para ficar com o barco.')],
    },
    {
      id: 'theater_box', title: 'O Camarote Reservado', type: 'Associação criminosa', pay: [11_000, 530],
      phoneSummary: 'Um camarote do teatro está pago até o fim do século.',
      description: 'Ninguém o ocupa, mas toda noite aparece uma taça usada. O teatro não quer falar do assunto.',
      steps: [
        { ...look('glass', 'Examinar a taça', 2, evidence('Há uma passagem atrás da cortina do camarote.')), hook: 'O lanterninha apagou a lanterna assim que a equipe abriu a cortina.' },
        { ...ask('usher', 'Interrogar o lanterninha', 45, testimony('Quatro pessoas entram pela passagem no segundo ato.')), hook: 'Hoje há quatro taças limpas no camarote. A peça começa em uma hora.' },
        siege('intermission', 'Fechar as saídas no intervalo', 148),
      ],
      ending: [evidence('Havia um mapa da cidade dividido em quatro.'), suspect('A cadeira do meio tem as iniciais do Barão.')],
      otherEnding: [suspect('Era o clube secreto de cartas da orquestra.')],
    },
    {
      id: 'bridge_toll', title: 'O Pedágio da Ponte', type: 'Extorsão', pay: [12_500, 560],
      phoneSummary: 'Comerciantes pagam para os caminhões atravessarem a ponte.',
      description: 'A ponte é pública. Quem não paga encontra os pneus murchos do outro lado.',
      steps: [
        { ...look('trucks', 'Atravessar a ponte em um caminhão comum', 2, evidence('O sinal é um lenço amarelo no retrovisor.')), hook: 'O cobrador mandou parar o caminhão. Ele já sabia o nome de quem dirigia.' },
        { ...ask('collector', 'Interrogar o cobrador', 45, testimony('Ele troca o dinheiro por fichas de um cassino.')), hook: 'A ficha no bolso dele está molhada e cheira a rio.' },
        { ...look('casino', 'Encontrar o cassino', 2, evidence('O cassino fica embaixo da própria ponte.')), hook: 'A roleta parou de girar. Alguém avisou que há gente nova na ponte.' },
        siege('arches', 'Entrar pelos arcos da ponte', 154),
      ],
      ending: [evidence('Os cofres guardavam um ano de pedágio.')],
      otherEnding: [suspect('O engenheiro da ponte cobrava para pagar um conserto que ninguém autorizou.')],
    },
    {
      id: 'pickpocket_ball', title: 'O Baile dos Bolsos Vazios', type: 'Furto', pay: [11_000, 530],
      phoneSummary: 'Oitenta convidados saíram de um baile sem as carteiras.',
      description: 'Todas voltaram pelo correio, com o dinheiro dentro. Só faltavam os cartões de visita.',
      steps: [
        { ...look('wallets', 'Examinar as carteiras devolvidas', 2, evidence('Só sumiram cartões de quem trabalha na prefeitura.')), hook: 'O garçom do baile apareceu com mais uma carteira: a do prefeito.' },
        { ...ask('waiter', 'Interrogar o garçom do baile', 45, testimony('Um convidado abraçou todo mundo na entrada.')), hook: 'O próximo baile é amanhã, e a lista de convidados tem um nome a mais.' },
        siege('second_ball', 'Vigiar o próximo baile', 146),
      ],
      ending: [suspect('O convidado abraçador é o Dedos Leves.')],
      otherEnding: [suspect('Era um vendedor de seguros, montando a lista de clientes.')],
    },
    {
      id: 'old_debt', title: 'A Dívida de Trinta Anos', type: 'Extorsão', pay: [12_500, 560],
      phoneSummary: 'Uma padaria recebeu a cobrança de uma dívida de 30 anos.',
      description: 'O avô do dono assinou o papel. Os juros já valem o quarteirão inteiro.',
      steps: [
        { ...look('contract', 'Examinar o contrato', 2, evidence('A tinta é nova, mas a assinatura é verdadeira.')), hook: 'Enquanto a equipe lia, um envelope igual passou por baixo da porta do vizinho.' },
        { ...look('archive', 'Procurar no arquivo da cidade', 2, evidence('Mais dezoito lojas da rua têm um papel igual.')), hook: 'Todos os papéis têm o mesmo carimbo: o do tabelião da praça.' },
        { ...ask('notary', 'Interrogar o tabelião', 45, testimony('Ele guarda os papéis em branco, já assinados, em um cofre.')), hook: 'Um carro parou nos fundos do cartório. Vieram esvaziar o cofre.' },
        siege('vault', 'Abrir o cofre do tabelião', 152),
      ],
      ending: [evidence('Os papéis foram queimados na praça, com festa.'), testimony('As cobranças eram escolhidas pela Viúva.')],
      otherEnding: [suspect('O avô nunca assinou: o tabelião treinava a letra dele desde jovem.')],
    },
    {
      id: 'double_mayor', title: 'O Prefeito em Dois Lugares', type: 'Falsidade ideológica', pay: [12_500, 560],
      phoneSummary: 'O prefeito inaugurou duas obras ao mesmo tempo.',
      description: 'As fotos são da mesma hora, em lados opostos da cidade. Só um dos dois sabia o hino.',
      steps: [
        { ...look('photos', 'Comparar as fotos', 2, evidence('Um deles usa o relógio no braço errado.')), hook: 'Os dois ternos têm o mesmo botão dourado. Só um alfaiate da cidade usa esse botão.' },
        { ...ask('tailor', 'Interrogar o alfaiate', 45, testimony('Ele fez dois ternos iguais e recebeu em dinheiro vivo.')), hook: 'Um dos ternos voltou para ajuste, com uma caneta da prefeitura no bolso.' },
        { ...look('papers', 'Conferir o que foi assinado', 2, evidence('O falso assinou a venda do velho teatro.')), hook: 'Há outra inauguração amanhã. O prefeito diz que não foi convidado.' },
        siege('ribbon', 'Pegar o sósia na próxima inauguração', 154),
      ],
      ending: [testimony('O sósia foi contratado pelo Barão, que queria o teatro.')],
      otherEnding: [suspect('O próprio prefeito pagou o sósia, para poder pescar.')],
    },
    {
      id: 'chess_messages', title: 'Xeque na Praça', type: 'Mensagens secretas', pay: [11_000, 530],
      phoneSummary: 'Dois senhores jogam xadrez há um mês e nunca terminam.',
      description: 'As peças mudam de lugar à noite. Depois de cada jogada, some um carregamento na cidade.',
      steps: [
        { ...look('board', 'Anotar as posições do tabuleiro', 2, evidence('Cada casa do tabuleiro é uma rua do centro.')), hook: 'Debaixo do banco caiu um bilhete. Nele só há uma jogada: a de hoje.' },
        { ...ask('player', 'Interrogar um dos jogadores', 45, testimony('Ele só move a peça que o bilhete manda.')), hook: 'A peça já foi movida. A rua marcada fica a três quadras da delegacia.' },
        siege('checkmate', 'Esperar na rua da próxima jogada', 148),
      ],
      ending: [evidence('O carregamento foi salvo.')],
      otherEnding: [suspect('O outro jogador trapaceava, e os bilhetes eram só reclamações.')],
    },
    {
      id: 'blank_newspaper', title: 'O Jornal em Branco', type: 'Censura', pay: [12_500, 560],
      phoneSummary: 'O jornal da cidade saiu com a capa toda em branco.',
      description: 'A reportagem sumiu entre a redação e a gráfica. O autor dela também não apareceu para trabalhar.',
      steps: [
        { ...look('newsroom', 'Revistar a redação', 2, evidence('O rascunho fala de quatro quadrilhas e um só dono.')), hook: 'A última linha do rascunho foi arrancada. O editor tem tinta nos dedos.' },
        { ...ask('editor', 'Interrogar o editor', 45, testimony('Ele trocou a capa depois de um telefonema.')), hook: 'O telefone da redação tocou de novo. Perguntaram onde está o repórter.' },
        { ...look('reporter', 'Encontrar o repórter', 2, evidence('Ele se escondeu na casa de barcos, com as provas.')), hook: 'As provas chegaram à gráfica. Dois carros sem placa também.' },
        siege('presses', 'Proteger a gráfica até a impressão', 156),
      ],
      ending: [evidence('A reportagem saiu na edição da tarde.')],
      otherEnding: [suspect('O editor apagou a capa porque ela tinha um erro de português.')],
    },
    {
      id: 'four_keys', title: 'As Quatro Chaves', type: 'Caso Especial', pay: [14_000, 600],
      phoneSummary: 'Quatro presos, de quatro quadrilhas, tinham a mesma chave.',
      description: 'As chaves são de latão, sem número. Nenhum dos quatro quis dizer o que elas abrem.',
      steps: [
        { ...look('locksmith', 'Levar as chaves a um chaveiro', 2, evidence('As quatro juntas formam uma chave só.')), hook: 'Ao saber disso, o preso mais antigo pediu para trocar de cela.' },
        { ...ask('prisoner', 'Interrogar o preso mais antigo', 45, testimony('A porta fica embaixo do palco do velho teatro.')), hook: 'O velho teatro anunciou uma reforma urgente. Começa amanhã, pelo palco.' },
        { ...look('stage', 'Achar a porta sem ser visto', 2, evidence('A porta é nova, e o palco tem cem anos.')), hook: 'Por baixo da porta, uma luz acabou de se apagar.' },
        siege('strongroom', 'Entrar na sala-forte', 158),
      ],
      ending: [evidence('Os livros têm cada pagamento da cidade.'), suspect('Todas as páginas foram assinadas pelo Barão.')],
      otherEnding: [evidence('A sala estava vazia, com um bilhete: "cedo demais, Chefe".')],
    },
  ]),
  // Quadrilha dos Apagões
  ...chapter(6, 3, 'alta', 17, [
    {
      id: 'last_lamp', title: 'A Última Janela Acesa', type: 'Furto em série', pay: [14_000, 625],
      phoneSummary: 'Uma rua inteira ficou sem luz, menos uma janela.',
      description: 'O apagão durou vinte minutos e seis lojas foram esvaziadas. A janela acesa fica bem em frente a elas.',
      steps: [
        { ...look('window', 'Visitar o apartamento da janela', 2, evidence('A lâmpada está ligada a um fio que vem do poste.')), hook: 'O fio não termina no poste: ele desce por um bueiro, e ainda está quente.' },
        { ...ask('tenant', 'Interrogar o morador', 60, testimony('Um eletricista pagou para usar a janela por uma noite.')), hook: 'O morador recebeu uma mensagem durante a conversa: "hoje de novo, às nove".' },
        siege('nine', 'Esperar o apagão das nove', 195),
      ],
      ending: [suspect('A janela era o sinal do Curto-Circuito para o resto da quadrilha.')],
      otherEnding: [suspect('O dono de uma das lojas pagou tudo, para receber o seguro.')],
    },
    {
      id: 'frozen_elevator', title: 'Preso no Sétimo Andar', type: 'Roubo', pay: [15_500, 665],
      phoneSummary: 'O elevador de um banco parou com o gerente dentro.',
      description: 'A luz caiu só naquele prédio. Quando o gerente saiu do elevador, a chave do cofre não estava mais no bolso dele.',
      steps: [
        { ...look('elevator', 'Examinar o elevador', 2, evidence('Há marcas de sapato no teto da cabine.')), hook: 'As marcas sobem pelos cabos e param no oitavo andar, que está vazio há um ano.' },
        { ...look('eighth', 'Revistar o oitavo andar', 2, evidence('Alguém montou ali uma cópia do quadro de luz do prédio.')), hook: 'Na cópia do quadro, um disjuntor tem um nome escrito: o do porteiro.' },
        { ...ask('doorman', 'Interrogar o porteiro', 60, testimony('Ele abria a porta dos fundos para uma equipe de manutenção.')), hook: 'O porteiro olha para o relógio. A equipe de manutenção volta hoje.' },
        siege('crew', 'Receber a equipe de manutenção', 203),
      ],
      ending: [testimony('A equipe era do Curto-Circuito, e o cofre já tinha comprador.')],
      otherEnding: [suspect('O gerente nunca perdeu a chave: ele a jogou pelo vão do elevador.')],
    },
    {
      id: 'dark_bakery', title: 'O Pão das Três da Manhã', type: 'Furto de energia', pay: [14_000, 625],
      phoneSummary: 'Uma padaria assa pão toda noite em um bairro sem luz.',
      description: 'O bairro está apagado há dois dias. O forno da padaria é elétrico e nunca esfriou.',
      steps: [
        { ...look('oven', 'Seguir os fios do forno', 2, evidence('A energia vem do prédio ao lado, que está abandonado.')), hook: 'O prédio abandonado zumbe. Lá dentro há dezenas de baterias de caminhão.' },
        { ...ask('baker', 'Interrogar o padeiro', 60, testimony('Ele aluga energia por hora e paga em dinheiro.')), hook: 'O padeiro entrega o recibo do aluguel. O próximo pagamento é nesta madrugada.' },
        siege('batteries', 'Cercar o prédio das baterias', 197),
      ],
      ending: [evidence('As baterias alimentavam os rádios do Blecaute.')],
      otherEnding: [suspect('Os vizinhos montaram tudo para dividir a luz entre si.')],
    },
    {
      id: 'green_wave', title: 'A Onda Verde', type: 'Fuga', pay: [15_500, 665],
      phoneSummary: 'Um carro cruzou a cidade sem pegar um sinal fechado.',
      description: 'Foram trinta e dois semáforos verdes seguidos. Todas as outras ruas travaram ao mesmo tempo.',
      steps: [
        { ...look('timing', 'Conferir os horários dos semáforos', 2, evidence('Cada sinal abriu dez segundos antes de o carro chegar.')), hook: 'O mesmo caminho verde se abriu em outras três noites, sempre antes de um roubo.' },
        { ...ask('operator', 'Interrogar o operador do trânsito', 60, testimony('Alguém entra no sistema com a senha de um funcionário aposentado.')), hook: 'O aposentado mora longe e não tem computador. Mas tem uma sobrinha muito boa nisso.' },
        { ...look('cabinet', 'Vigiar a caixa de semáforos da avenida', 2, evidence('Um aparelho do tamanho de um livro está preso atrás da caixa.')), hook: 'O aparelho piscou. Os sinais da avenida começaram a abrir, um por um.' },
        siege('avenue', 'Fechar a avenida', 206),
      ],
      ending: [suspect('A sobrinha é a Sinal Vermelho, e o carro levava o dinheiro dos roubos.')],
      otherEnding: [suspect('Era um motorista de ambulância que cansou de chegar tarde.')],
    },
    {
      id: 'candle_boom', title: 'O Rei das Velas', type: 'Fraude', pay: [14_000, 625],
      phoneSummary: 'Uma loja compra mil velas sempre um dia antes de faltar luz.',
      description: 'O dono diz que tem sorte. Já acertou cinco apagões seguidos.',
      steps: [
        { ...look('stock', 'Examinar as encomendas da loja', 2, evidence('Os pedidos são feitos logo depois de uma ligação de número oculto.')), hook: 'Há uma encomenda nova no balcão: três mil velas, para entregar amanhã.' },
        { ...ask('seller', 'Interrogar o dono da loja', 60, testimony('Ele recebe por telefone o nome do próximo bairro.')), hook: 'O telefone da loja toca no meio da conversa. O próximo bairro é o da delegacia.' },
        siege('substation_door', 'Proteger a caixa de luz do bairro', 195),
      ],
      ending: [testimony('Quem ligava era o Blecaute: ele vendia o aviso para várias lojas.')],
      otherEnding: [suspect('O vendedor inventou as ligações: ele mesmo cortava a luz para vender velas.')],
    },
    {
      id: 'night_orchestra', title: 'O Concerto Interrompido', type: 'Furto', pay: [15_500, 665],
      phoneSummary: 'A luz caiu no meio de um concerto. Um violino sumiu.',
      description: 'A orquestra continuou tocando no escuro. Quando a luz voltou, o violino mais caro do país era de plástico.',
      steps: [
        { ...look('stage', 'Examinar o palco', 2, evidence('O violino falso tem uma fita que brilha no escuro.')), hook: 'Há mais fita brilhante no chão: um caminho, do palco até a porta dos fundos.' },
        { ...look('backdoor', 'Seguir o caminho até os fundos', 2, evidence('Na rua, marcas de pneu param ao lado de um transformador.')), hook: 'O transformador foi aberto com chave, e a chave ainda está nele.' },
        { ...ask('conductor', 'Interrogar o maestro', 60, testimony('Ele foi avisado para não parar de tocar, acontecesse o que acontecesse.')), hook: 'O maestro abre a carteira e mostra um convite: hoje o violino vai a leilão.' },
        siege('auction', 'Entrar no leilão', 204),
      ],
      ending: [evidence('O violino estava lá, com um bilhete assinado por Curto-Circuito.')],
      otherEnding: [suspect('O violinista vendeu o verdadeiro há anos e aproveitou o escuro para inventar um roubo.')],
    },
    {
      id: 'blind_cameras', title: 'Vinte Minutos Sem Imagem', type: 'Sabotagem', pay: [15_500, 665],
      phoneSummary: 'Todas as câmeras da estrada apagaram ao mesmo tempo.',
      description: 'Ninguém registrou queixa de roubo. Mesmo assim, alguém quis muito que a estrada ficasse sem olhos.',
      steps: [
        { ...look('road', 'Percorrer a estrada', 2, evidence('Há marcas de caminhões muito pesados, vindos da serra.')), hook: 'No acostamento caiu uma pena azul, de um pássaro que não vive na cidade.' },
        { ...ask('guard', 'Interrogar o vigia da estrada', 60, testimony('Ele conta os caminhões por gosto: foram onze, todos sem placa.')), hook: 'O vigia anotou também a hora. É a mesma do apagão da semana passada.' },
        { ...look('backup', 'Procurar outra gravação', 2, evidence('A câmera de um posto pegou um carro abrindo caminho para eles.')), hook: 'O posto ligou: o mesmo carro acabou de parar para abastecer.' },
        siege('station', 'Cercar o posto', 206),
      ],
      ending: [suspect('Quem dirigia o carro era a Sinal Vermelho. O nome do dono da carga, ela não disse.')],
      otherEnding: [suspect('Um fazendeiro apagou as câmeras para fugir de multas por excesso de peso.')],
    },
    {
      id: 'meter_reader', title: 'O Medidor que Andava para Trás', type: 'Estelionato', pay: [14_000, 625],
      phoneSummary: 'Uma rua inteira recebeu dinheiro da companhia de luz.',
      description: 'Pelas contas, os moradores produziram energia em vez de gastar. Ninguém ali tem painel solar.',
      steps: [
        { ...look('meters', 'Abrir os medidores', 2, evidence('Dentro de cada um há uma peça que desliga a casa à distância.')), hook: 'As peças são numeradas. A última que a equipe achou é a de número novecentos.' },
        { ...ask('reader', 'Interrogar o leitor de medidores', 60, testimony('Ele troca cinquenta por dia, com uma lista que chega pronta.')), hook: 'A lista de amanhã está no bolso dele. O primeiro endereço é um hospital.' },
        siege('hospital', 'Proteger o hospital', 198),
      ],
      ending: [evidence('As peças obedeciam a uma central, e na tela dela se lia: Blecaute.')],
      otherEnding: [suspect('Um engenheiro demitido queria provar que o sistema tinha uma falha.')],
    },
    {
      id: 'stopped_clock', title: 'O Relógio da Praça', type: 'Mensagens secretas', pay: [15_500, 665],
      phoneSummary: 'O relógio da praça para toda noite em uma hora diferente.',
      description: 'Ele é elétrico e foi consertado três vezes. De manhã, volta a funcionar sozinho.',
      steps: [
        { ...look('hours', 'Anotar as horas em que ele para', 2, evidence('Cada hora é a do apagão da noite seguinte.')), hook: 'O relógio acabou de parar: faltam quarenta minutos para a hora marcada.' },
        { ...look('tower', 'Subir na torre', 2, evidence('Há um colchão, um rádio e um mapa dos quarteirões.')), hook: 'O rádio ainda está ligado. Uma voz pergunta: "a praça já dormiu?"' },
        { ...ask('watchmaker', 'Interrogar o relojoeiro', 60, testimony('Ele parava o relógio em troca do aluguel da oficina.')), hook: 'O relojoeiro ainda tem uma hora para marcar. É a do maior apagão de todos.' },
        siege('midnight', 'Armar a emboscada na praça', 204),
      ],
      ending: [testimony('A quadrilha lia a hora de longe: era assim que o Blecaute dava as ordens.')],
      otherEnding: [suspect('O relojoeiro tinha um primo na companhia de luz e só avisava os amigos dos cortes.')],
    },
    {
      id: 'dark_map', title: 'O Mapa do Escuro', type: 'Caso Especial', pay: [16_500, 700],
      phoneSummary: 'Um envelope sem remetente trouxe um mapa da cidade.',
      description: 'No mapa, os quarteirões já apagados estão pintados de preto. Eles formam um caminho, e falta um pedaço.',
      steps: [
        { ...look('path', 'Descobrir aonde o caminho leva', 2, evidence('Ele liga a estrada da serra ao porto, sem passar por nenhuma rua iluminada.')), hook: 'O pedaço que falta passa atrás da delegacia.' },
        { ...ask('courier', 'Interrogar quem entregou o envelope', 60, testimony('Quem mandou usava uma farda antiga e sabia o nome de todos aqui.')), hook: 'O entregador reconhece uma foto na parede. Depois diz que se enganou.' },
        { ...look('yard', 'Vigiar a rua de trás', 2, evidence('Alguém já afrouxou as lâmpadas dos postes.')), hook: 'Um caminhão apagou os faróis na esquina. Atrás dele há outros.' },
        siege('convoy', 'Parar o comboio', 212),
      ],
      ending: [evidence('A carga tinha documentos em ordem, com o carimbo desta delegacia.')],
      otherEnding: [evidence('Os caminhões estavam vazios. No banco, um bilhete: "ainda não, Chefe".')],
    },
  ]),
];
