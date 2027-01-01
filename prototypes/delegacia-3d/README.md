<!-- PROTOTYPE - NOT FOR PRODUCTION -->
# Delegacia 3D: mapa, recepção, custódia, missões, save, frota, chamados, casos, salas operacionais e equipe

**Hipótese:** uma delegacia contínua em grade única, aberta por etapas, fica legível em tela vertical, e ver cidadãos e detentos passando por ela dá vontade de melhorar a recepção e comprar celas.

**Status:** em andamento, falta o teste em celular real. O passo 1 (whitebox da recepção) está no histórico do Git, no commit `29d51ca`, em `passo-1/`.

## Como rodar

```
npm install
npm run dev
```

No PC, abra o endereço "Local". No celular, no mesmo Wi-Fi, abra o endereço "Network".

- `npm test`: câmera, grade, expansões, A*, economia, cidadãos, custódia, missões, regras dos GDDs, frota, salas, equipe e save
- `npm run build`: checagem de tipos e build em `dist/`

**Publicado:** https://xxmauriciohxx.github.io/chefe-de-plantao/, servido pela branch `gh-pages`, que guarda só o conteúdo de `dist/` e não se atualiza sozinha. Sem os controles de teste.

Abrir em um ponto: `?x=11&z=8&largura=30`

## Onde fica cada coisa

| Arquivo | Papel |
|---|---|
| `src/config/zones.ts` | Zonas, bounds, portas, custos e tamanho da grade |
| `src/config/game.ts` | Câmera, altura das paredes, cores |
| `src/store/grid.ts` | Gera e valida a grade (funções puras) |
| `src/store/mapStore.ts` | Estado das expansões (Zustand) |
| `src/config/economy.ts` | Recepção, custódia (`CUSTODY`), dinheiro inicial, ritmo e velocidade dos NPCs |
| `src/config/roomItems.ts` | Balcões, cadeiras, mesas e policiais: preço e quantidade de cada passo |
| `src/config/missions.ts` | Filas das três missões do topo e as sem fim |
| `src/config/waypoints.ts` | Vagas (cadeiras, pátio, fichamento, celas), móveis que bloqueiam, rota da viatura e ronda |
| `src/systems/pathfinding.ts` | A* em 8 direções |
| `src/store/gameStore.ts` | Dinheiro, reputação, nível e vagas ocupadas |
| `src/store/npcStore.ts` | Lista de NPCs, viatura e estados dos cidadãos |
| `src/store/custody.ts` | Estados do detento, do policial e da viatura |
| `src/store/npc.ts` | Tipo do NPC e movimento |
| `src/config/{rooms,staff,vehicles,calls,cases,monetization}.ts` | Números das regras dos GDDs |
| `src/store/{staff,fleet,dispatch,case,monetization}Store.ts` | Funcionários, frota, patrulhas e chamados, casos, anúncios |
| `src/config/wanted.ts`, `src/store/wantedStore.ts` | Procurados: lista, tiers, chance de captura e operações |
| `src/store/team.ts` | Reserva de equipe, força somada e ferimentos, comuns a todas as tarefas |
| `src/config/equipment.ts` | Equipamentos das salas: preço e efeito por nível |
| `src/config/seizures.ts`, `src/store/seizureStore.ts` | Apreensões: itens, prateleiras e leilão |
| `src/systems/construction.ts` | Obra, aceleração, melhoria de equipamento e demolição nos slots |
| `src/systems/gameClock.ts` | Uma vez por segundo, conclui o que venceu |
| `src/systems/missionDestination.ts` | Painel que cada missão abre ao ser tocada |
| `src/systems/fleetMotion.ts` | Trajeto das viaturas da frota e boxes da oficina |
| `src/config/guide.ts` | Textos do guia dos setores (📖 e `?` dos painéis) |
| `src/config/tutorialSteps.ts`, `src/store/tutorialStore.ts` | Falas da Secretária Clara e quais já foram vistas. Cada fala pode apontar um alvo e esperar a ação do jogador (`advance`). Gatilhos em `useTutorialTriggers.ts`; alvos marcados com `data-tutorial-id` |
| `src/store/noticeStore.ts` | Avisos e mini-relatórios que aparecem sobre o mapa |
| `src/store/rewardStore.ts` | Fila da tela de recompensa (caso, Procurado e missão que dá fichas; as outras missões mostram o ganho no cartão) e a dobra por anúncio |
| `src/systems/cloud.ts`, `src/store/accountStore.ts` | Login com Google e cópia do save no Firestore |
| `src/systems/saveFormat.ts` | Formato, leitura e conversão do save |
| `src/components/scene/` | Câmera, mapa, áreas trancadas, móveis, veículos e NPCs |
| `src/components/ui/` | `GameHud` (Tailwind), painéis de recepção e compra, controles de teste (engrenagem → Controles de teste, só com `npm run dev`) |

## HUD

- **Barra superior:** nível, reputação, dinheiro, gemas e engrenagem. **Lateral:** Loja e Boost 2x (em breve). **Barra inferior:** Telefone (chamados), Casos, Frota e Equipe. Salas à venda se compram tocando nelas no mapa.
- **Recepção e Fichamento** abrem ao tocar na sala.
- **Rótulos do mapa:** nome curto e preço; 🔒 é um espaço livre, com o menor preço possível. Verde = dá para pagar. Perto da borda, o rótulo encosta por dentro da tela; debaixo de uma peça do HUD (`data-solid`), some.

## Mudar ou criar uma sala

Só `zones.ts` muda. Grade, paredes, tapumes e limites da câmera são recalculados.

1. **Redimensionar:** altere `bounds`. O fim é exclusivo: `b(0, 10, 8, 13)` tem 10 m por 5 m. Ajuste também a vizinha, porque salas não podem se sobrepor.
2. **Criar:** inclua o nome no tipo de id de `zones.ts` e um item em `ZONES`, com etapa, custo, `walls` e `doors`.
3. **Paredes:** ocupam a primeira fila de tiles por dentro da sala. Entre duas salas, só uma delas declara a parede. Todas têm a mesma altura (`wall.height` em `game.ts`).
4. **Portas:** precisam estar em um tile de parede e dar para o corredor ou para uma sala já aberta.
5. **Abrir em partes:** use `areas`, como nas celas e no corredor.
6. Se faltar espaço, aumente `GRID`.

Rode `npm test` depois. Sobreposição, sala fora da grade e porta fora da parede param o jogo com uma mensagem que diz a zona. Os testes também conferem as 4.096 combinações de salas abertas e acusam sala sem acesso.

## Decidido

- Personagem em 1,0× (1,7 m).
- Todas as paredes e grades com 1,2 m. Neste ângulo, uma parede esconde uma faixa de chão igual à própria altura; com 1,9 m sumiam 63% de uma cela.
- Móveis baixos ficam encostados nas paredes do fundo (norte e oeste).
- Cinco celas em duas fileiras: 1 no início, 3 na etapa 1 e 5 na etapa 3. A recepção tem 14 × 13 m.
- Grade de 24 × 54: z vai de -8 a 46, negativo ao norte, para a rua, o pátio e a Recepção não mudarem de lugar. Use `inGrid` e `tileIndex` (`grid.ts`), nunca `z * largura + x`. Uma grade de 24 × 32 não comporta a planta: só o pátio, a Recepção e as cinco salas a oeste somam 46 m.
- Planta por alas, do sul para o norte. Oeste: Recepção, Sala do Chefe, Rádio, Interrogatório, Detetives, Provas e Livre 4. Leste (custódia): Fichamento, Livre 1, Celas 4 e 5, guardas, Celas 1 a 3, Livre 2 e Livre 3. No topo, Livre 5 e Heliponto.
- O Livre 1 tem 7 m de largura, contra 8 ou 10 dos outros: divide a faixa com a passagem Fichamento → guardas, e a porta dele dá para ela.
- O corredor abre até Provas já na etapa 2, porque ela é mais barata que Detetives e fica depois.
- Cidadãos ficam no pátio e na Recepção; detentos, no pátio, no Fichamento e nas celas. Um teste acusa se os fluxos se cruzarem. A porta entre Recepção e Fichamento é de serviço, para os policiais.

- Cores medidas na imagem de referência. Academia, enfermaria e heliponto não aparecem nela e usam tons da mesma paleta.

## Custódia

Viatura → pátio → fichamento (+$30 a $520) → cela → ônibus (+$120 e 3 de reputação).

- Um policial só busca alguém no pátio com a mesa e uma cela já reservadas. Assim nenhuma escolta para no meio do caminho.
- Transferências têm prioridade, porque liberam cela. A cela só fica livre quando o detento embarca.
- Três detentos podem esperar no pátio. Com os lugares cheios, a próxima viatura não vem.
- Começa com dois policiais. Os contratados nas melhorias chegam pela rua.
- **Ônibus:** parte a cada 3 embarques (`CUSTODY.busSeats`) e volta em cerca de 10 s (`store/bus.ts`). O prêmio é pago no embarque. Quem chega com ele fora espera ao lado da vaga, com o policial, ainda ocupando a cama.
- O ônibus fica a oeste das viaturas. No lado leste ele escondia o embarque e a porta do fichamento.

- **Camas:** cada cela vai de 1 a 3 camas (beliche), compradas uma a uma no painel das celas; preços em `BED_COSTS`. Cada detento ocupa uma cama até embarcar. A viatura traz um detento a cada 5 camas da delegacia, por viagem.
- A detenção dura 30 s. Com os 12 s de antes, o limite era a viatura, e cama extra não mudava nada.

Transferências por minuto, em 10 min simulados:

| Celas compradas | Fichamento | 1 cama por cela | 2 camas | 3 camas |
|---|---|---|---|---|
| 1 | Nível 1 | 0,9 | 1,6 | 2,4 |
| 3 | Nível 5 | 2,3 | 3,6 | 3,6 |
| 5 | Nível 10 | 4,0 | 7,1 | |
| 5 | Nível 40 | | 7,9 | 10,2 |

- Com poucas camas, o limite é a cela; com muitas, os policiais. Por isso a 3ª cama de cada cela custa bem mais e rende quando o Fichamento já tem gente (do 6º ao 8º policial).

## Itens da Recepção e do Fichamento

Cada item tem preço e nível próprios (`ROOM_ITEMS`) e se compra em qualquer ordem. O nível da sala (`receptionLevel`, `bookingLevel`) é o dos Equipamentos: é ele que escala prêmios e ganho com o jogo fechado. O ↑ compra a melhoria mais barata.

| Sala | Item | O que muda | Preços |
|---|---|---|---|
| Recepção | Balcões | 1, 2, 3 atendimentos ao mesmo tempo | $4 mil, $14 mil |
| | Cadeiras | 2, 4, 6, 8 lugares; um cidadão a cada 4, 3, 2, 1,5 s | $300, $1,6 mil, $4,5 mil |
| | Equipamentos | Tempo e valor do atendimento, 50 níveis | `RECEPTION_LEVELS` |
| Fichamento | Mesas | 1, 2, 3 fichamentos ao mesmo tempo | $7 mil, $18 mil |
| | Policiais | 2 a 8 | $1,1 mil, $4,5 mil, $10 mil; depois metade do preço dos níveis 20, 30 e 40 |
| | Equipamentos | Tempo, valor e intervalo das viaturas, 50 níveis | `BOOKING_LEVELS` |

- **Preço total até o nível 10:** $93.250 e $145.250, cerca de 15% acima de quando a sala melhorava inteira. Com o mesmo total, escolher a ordem fazia o nível 10 chegar até 20% mais cedo; assim chega em 72 min em vez de 79 (compra o que se paga mais rápido) ou 88 em vez de 98 (compra o mais barato), sem contar missões.
- **Cadeiras pedem balcões:** com um balcão só, mais cadeiras derrubam os atendimentos em 5% a 15%, porque quem espera senta mais longe. O cartão avisa (`desksBeforeSeats`), o ↑ pula as cadeiras e a missão das 4 cadeiras vem depois da do 2º balcão.
- **Save antigo:** sem `roomItems`, cada item recebe o que o nível da sala já trazia (`itemsAtLevels`).

## Quanto o jogo dura

Os Equipamentos da Recepção e do Fichamento têm 50 níveis: 10 escritos à mão e os demais calculados por `LATE`, em `config/economy.ts`. Do 11 em diante só a renda sobe (12% por nível) e o preço sobe mais (27%), então cada nível demora cerca de 13% mais que o anterior. Prêmios em dinheiro de chamados, patrulhas, casos e missões sem fim acompanham a renda (`moneyScale`).

Dias até os dois chegarem ao nível, com os itens que a sala inteira trazia nele, coletando o ganho com o jogo fechado:

| Quem joga | 20 | 30 | 40 | 50 |
|---|---|---|---|---|
| 2 visitas de 30 min por dia | 3 | 6 | 16 | 44 |
| 1 visita de 30 min por dia | 5 | 12 | 32 | 87 |
| 4 h por dia, em 3 visitas | 1 | 3 | 9 | 24 |

É conta, não simulação: renda medida contra os preços, comprando sempre o que se paga mais rápido. Missões e casos ficam de fora e encurtam um pouco. Com a mesma conta, a versão anterior dava os mesmos prazos, com até um dia de diferença.

## Ganho com o jogo fechado

Com o jogo fechado ou a aba escondida, Recepção e custódia rendem 20% do normal no nível 1 da Recepção, subindo por igual até 30% no nível 50 (`offlineRate`), por até 2 h no nível 1 da Recepção e mais 30 min por nível, até 8 h no nível 13 (`offlineCapHours`; valores em `OFFLINE`, em `config/economy.ts`). Ao voltar, uma janela mostra o valor para coletar.

- **Estimativa:** nada é simulado. `incomePerMinute`, no `offlineStore`, calcula a renda pelos níveis, camas e chefes; um teste compara com a simulação e aceita até 20% de diferença.
- **Só dinheiro:** sem reputação nem contagem de atendimentos e detentos. O valor conta para as missões de arrecadar.
- **Limite:** vale para tudo o que não foi coletado. Fechar a janela pelo ✕ também coleta.
- **Hora:** o save guarda `savedAt`. Relógio atrasado não rende, mas adiantar o do aparelho rende: impedir isso exige um servidor.
- **Teste:** engrenagem → Controles de teste → Fora 3 h.

## Recepção, medida na simulação (10 min por nível)

Com os balcões e as cadeiras que a sala inteira trazia no nível.

| Recepção | Renda por minuto | Atendimentos por minuto |
|---|---|---|
| Nível 1 | $205 | 8,2 |
| Nível 4 | $388 | 9,7 |
| Nível 7 | $1.398 | 23 |
| Nível 10 | $3.373 | 36 |

Depois do nível 10, o ritmo fica igual e o valor por atendimento sobe. Chega um cidadão a cada 4 s no nível 1 e a cada 1,5 s no 10. Tocar em uma sala abre um painel com a função e o preço; os botões de Etapa abrem sem cobrar.

## Missões

Três ao mesmo tempo, em uma faixa sob a barra superior, uma por categoria: Economia, Policiamento e Expansão. Cada categoria tem a sua fila em `src/config/missions.ts`; o estado fica em `src/store/missionStore.ts`.

- **Resgatar** entrega dinheiro e reputação (às vezes gemas ou fichas coringa) e põe a próxima no mesmo espaço. Pronto, o cartão inteiro é o botão.
- **A próxima** é a primeira da fila que dá para cumprir agora. Uma sala que ainda pede nível de chefe espera e volta depois.
- **Itens das salas:** cada equipamento das salas de apoio tem uma missão para o nível 2 e outra para o 3 (`equipment_level`), só com a sala pronta e a pesquisa que ele pede; o prêmio é 30% do preço. Depois de uma dessas vem outro assunto, se houver. Na Recepção e no Fichamento as missões pedem cadeiras, balcões, mesas, policiais ou equipamentos (`room_part`), e só comprar aquele item as cumpre. Demolir a sala troca a missão (`refreshMissions`).
- **Sem fim:** acabada a fila, entram as `REPEATABLES`, com meta crescente até a 10ª rodada. Nunca faltam três.
- Gemas são a moeda comprada com dinheiro real, para acelerar. Gastá-las em reparo, obra ou evolução pede um segundo toque. Só três marcos dão gemas (celas 2 e 3, celas 4 e 5, 30 detentos), 20 no total; `MISSION_GEM_BUDGET` é o teto e um teste acusa se passar.
- Quantidades contam desde o início da missão. Melhorias e salas já compradas valem na hora. Prêmio de missão não conta como arrecadação.
- **Save:** formato 4. O antigo, de uma missão por vez, é convertido: o que já foi feito vira histórico e a missão em curso segue com o progresso.
- **Ritmo** (medido antes da mudança do rádio e dos casos e de a Sala do Chefe já começar aberta)**:** um jogador simulado que compra assim que pode, atende chamados e investiga casos chega a 250 de reputação em 10 min, à Sala do Chefe em 12 e a 600 em 22. O nível do chefe pede 50 de reputação a mais a cada nível (`reputationForChief`).

## Frota, patrulhas e chamados

- **Painel do Pátio:** painel padrão das salas, com um espaço por vaga e abas Frota (situação e reparo), Patrulha, Comprar e Chefe do Setor. Viaturas não têm nível. A melhoria de lugares do ônibus (`upgradeBusCapacity`) não aparece, porque a lotação dele ainda não muda nada no jogo.
- **Vagas e venda:** 5 vagas de viatura no começo e até 9 (`extraBayCosts`). O ônibus tem lugar próprio e não ocupa vaga. Vender devolve metade do preço e pede um segundo toque. O ônibus e a última viatura não são vendidos.
- **Pátio da frota:** `FLEET_YARD`, em `zones.ts`, fora da grade dos NPCs. Três vagas e a oficina de dois boxes ficam a leste do pátio de detentos; as outras sobem pela lateral do prédio, com uma pista até a rua, e o piso cresce a cada vaga comprada. Com a oficina cheia, a viatura espera o reparo na própria vaga.
- **Falta viatura:** em chamados, casos e procurados, `VehicleHelp.tsx` mostra o que dá para fazer na hora: chamar uma patrulha de volta, comprar a viatura mais barata que serve ou, com o pátio cheio, mais uma vaga. Também diz quando a próxima sai da oficina. As opções vêm de `vehicleShortcuts.ts`.
- **A cena só desenha:** o estado vem do `fleetStore`; `fleetMotion.ts` traça a saída e a volta. A viatura que traz detentos é de fora e não conta na frota.
- **Patrulha:** qualquer viatura e de 1 até a lotação em policiais. Cada ciclo paga, tenta uma pista (10%) e sorteia o desgaste. Repete até a equipe cansar ou a viatura quebrar.
- **Energia:** abaixo de 25, quem termina uma tarefa descansa sozinho por 10 min (5 à mesa da Cozinha).
- **Chamados:** o botão Telefone lista cada um com requisitos, recompensa e prazo (vermelho abaixo de 2 min); tocar abre o despacho. Escolha manual de viatura e policiais, com força e energia de cada um; quem não pode ir fica na seção Indisponíveis. Sem resposta, somem em 10 min.
- **Ritmo dos chamados:** 14 tipos (`CALLS`), um a cada 5 a 8 min, no máximo 2 à espera. Um tipo só volta depois de 4 outros (`noRepeat`, salvo em `recentCalls`). Sem viatura livre no pátio, só tocam os que não usam viatura (`possibleCalls`). Com 2 min (1 no capítulo 1, ver `paceOf`) sem nada para decidir (chamado, caso ou captura), toca um antes da hora (`ringWhenQuiet`), só dos que a equipe livre atende; as linhas telefônicas encurtam também essa espera. Os prêmios foram dobrados quando o intervalo passou de 3 para 5 a 8 min.
- **Teste:** engrenagem → Controles de teste → Tempo 10x ou 60x (vale também para o que já está correndo), Chamado, Enguiçar, Gerar Caso Teste, +5 Fichas (para cada um da equipe), Ferir Policial Teste (alterna leve e grave) e +1 Pista Procurado.

## Calendário de boas-vindas

- **Onde:** no alto de Missões do dia, no botão do troféu, desde o começo do jogo. A Clara mostra depois do Guia.
- **Regra:** um presente por dia em que o jogador abre o jogo (`WELCOME_GIFTS` em `daily.ts`): dinheiro de 10, 20 e 30 min de renda, 3, 4 e 5 fichas coringa e, no sétimo, a Karen Dutra (ou 10 fichas dela, se já for da equipe). Faltar não zera; voltar o relógio não dá outro. Sem gemas.
- **Sequência:** enquanto ele vale, completar as três missões paga só dinheiro. A sequência de 5 dias começa no dia seguinte ao último presente.
- **Saves antigos:** só ganha o calendário quem está no capítulo 1 e sem sequência de dias.

## Sala do Chefe

- **Acesso:** aberta desde o início. Telefone e computador na mesa, o resto da sala ou o botão Casos.
- **Chamados:** o telefone toca também por eles. O toque abre os casos novos, se houver; senão, os chamados. O computador tem um atalho para a mesma lista. A Central de Rádio só melhora: atendente, mais chamados e equipes mais rápidas.
- **Casos:** o primeiro chega logo depois do primeiro chamado concluído (`CASE_RULES.minCalls`), e a pista de Procurado dele é garantida. No capítulo 1 tudo corre mais (`paceOf` em `chapters.ts`): etapas de 2 min, um caso a cada 7 min, que volta após 30, e telefone após 1 min parado. Depois: 10, 90 e 2.
- **Telefone:** folha clara com todos os casos novos. Recusar pede um segundo toque, porque o caso só volta depois de 90 min (30 no capítulo 1). No máximo 3 casos abertos (`maxOpen`), somando os que esperam resposta e os aceitos; cheio, o próximo só chega quando um acaba ou é recusado. Gerar Caso Teste ignora esse limite.
- **Computador:** desenhado como um monitor (`computer` no `Modal`, estilos em `.pc`), com Novos, Ativos, Procurados e Histórico. Tudo vem de `phoneView` e `computerView`, no `caseStore`; as telas não guardam cópia. Antes de aceitar, o computador mostra o mesmo que o telefone.
- **Ponto de interrogação:** o `?` sobre o computador, no botão Casos, no telefone, na aba e na linha do caso diz que um caso ou captura está parado até o jogador agir. Azul: já dá para escolher a equipe. Laranja: falta algo antes (sala, policiais livres ou viatura), e a linha do caso diz o quê. "Em andamento" só aparece com a equipe em campo, com o tempo que falta. Ver `usePending`.
- **Etapas:** requisitos marcados um a um, equipe manual, chance e tempo antes de iniciar. O risco diz se a etapa pode falhar e se pode ferir.
- **Prazo:** as telas mostram a contagem, mas nenhum caso atual tem prazo (`decisionMinutes`).
- **Tiers:** a reputação libera casos mais complexos (`CASE_TIERS` em `config/cases.ts`): simples com 0, intermediários com 250 e complexos com 600. Passar de um marco avisa uma vez, e o computador lista o que falta em Próximos casos.
- **Conteúdo:** doze casos, quatro por tier, no ritmo de `paceOf`; sem inéditos, volta o encerrado há mais tempo, 40% mais difícil e com prêmio 50% maior a cada vez que foi resolvido, até 5 vezes. Os de Tier 1 não falham nem ferem. Gerar Caso Teste ignora a reputação e repete um encerrado quando acabam.

## Procurados

- **Lista:** doze, quatro por tier (`config/wanted.ts`), cada um capturado uma vez só. A reputação que abre cada tier é a dos casos: 0, 250 e 600. Pedem 3, 4 e 5 pistas. Até a primeira pista, a aba mostra só uma interrogação no lugar da ficha (`isRevealed`).
- **Pistas:** 10% por ciclo de patrulha, ou uma a cada 75 min de patrulha em média. Cada caso resolvido tem 50% de chance de dar uma (`CASE_RULES.clueChance`); se não der, o próximo resolvido dá com certeza (`clueDue`, no save). Vão para o primeiro da lista que ainda precisa; sem ninguém, ficam guardadas para o próximo.
- **Situação:** `locked`, `tracking`, `ready`, `in_operation` e `captured` são calculadas por `wantedStatus`; o save guarda só pistas, operação, captura e relatório.
- **Operação:** computador da Sala do Chefe, aba Procurados, ou a sirene na lateral, que aparece quando há alguém localizado. Pede viatura e 1 a 2, 2 a 3 ou 2 a 4 policiais. Três ou mais só cabem na tática.
- **Chance** (`calculateOperationOdds`): 50% com força igual à dificuldade, mais viatura tática (15%), bancada e chefe do Arsenal, Estrategista de Campo (Tier 2 e 3) e Sexto Sentido (5%, só Tier 3); entre 5% e 95%. Líder de Unidade aumenta a força dos outros. Vale a chance do momento do despacho.
- **Falha:** as pistas ficam. Cada policial tem 30%, 45% ou 60% de risco de ferimento, reduzido por coletes e Imbatível, e o risco de oficina é maior que no sucesso.
- **Sucesso:** o procurado, de vermelho, chega ao pátio e segue como os outros detentos, se houver cela e lugar de espera; senão, vai direto para a penitenciária.
- **Gemas:** só no Tier 3, 15 no total (`WANTED_GEM_BUDGET`).

## Salas operacionais

Tocar na sala abre o painel dela: quem está usando, equipamentos e demolição. Cada equipamento tem 3 níveis, melhora na hora e é pago em dinheiro.

| Sala | Equipamento | Efeito (níveis 1, 2 e 3) |
|---|---|---|
| Cozinha | Bancada de café | Tarefas gastam 5, 15, 25% menos energia |
| | Geladeiras e estoque | Primeira tarefa após a pausa 5, 10, 15% mais rápida |
| | Mesas e cadeiras | 2, 3, 4 lugares |
| Academia | Sacos de pancada | +1, 1,5, 2 de força por sessão |
| | Musculação | Sessão de 180, 120, 60 s |
| | Esteiras | Operações 5, 10, 15% mais rápidas |
| Arsenal | Bancada do armeiro | +10, 14, 18% de chance nas operações |
| | Armário de coletes | 50, 60, 70% menos chance de ferimento |
| | Cofres de munição | 30, 20, 10% das falhas são críticas (40% sem Arsenal) |
| | Pesquisa | Limita o nível da bancada e dos coletes |
| Enfermaria | Leitos | 1, 2, 3 |
| | Medicamentos | Cura 40, 50, 60% mais curta no leito |
| | Diagnóstico | Ferimento leve: mais 10, 20, 30% de redução |
| Central de Rádio | Console de rádio | O atendente rende 50, 65, 80% do prêmio |
| | Linhas telefônicas | Chamados chegam 10, 15, 20% mais rápido |
| | Mapa da cidade | Chamados despachados 5, 10, 15% mais curtos |
| Provas e Apreensões | Prateleiras | 6, 9, 12 lugares |
| | Mesa de lacres | O leilão paga 10, 20, 30% a mais |
| | Cofre de provas | +3, 5, 8% de chance nas etapas dos casos |
| Sala dos Detetives | Quadro de pistas | 60, 70, 80% de chance de pista por caso (50% sem a sala) |
| | Fichas de suspeitos | +5, 8, 12% de chance nos interrogatórios |
| | Mesas de detetive | Investigações 10, 15, 20% mais rápidas |
| Heliponto (capítulo 5) | Helicóptero | Capturas de 5% a 30% mais rápidas, do nível 1 ao 10 |
| | Holofote (capítulo 6) | Se o alvo escapa, cada pista tem até 75% de chance de não se perder |

- **Energia:** é gasta por tarefa ou ciclo de patrulha, não por segundo. Raridade e estrelas reduzem o gasto.
- **Sem cadeira ou leito:** o policial recupera mais devagar e passa para a vaga quando ela abre. Ninguém fica preso.
- **Ferimentos:** leve, 15 min; grave, 30 min, só em falha crítica. Resiliente reduz 10%.
- **Telas das salas:** folha clara (`RoomSheet.tsx`), cada sala com a sua cor. Recepção, Fichamento, Cozinha, Academia, Arsenal, Enfermaria e Pátio usam o painel padrão (`RoomBottomSheet.tsx`): metade da tela, sempre com a mesma altura, com abas, melhoria da sala, quatro números, item escolhido e grade. Cada item compra a própria melhoria: `LevelPanel.tsx` em Recepção e Fichamento, `EquipmentPanel.tsx` nas salas de apoio. Cozinha e Enfermaria mostram um espaço por cadeira ou leito e a fila de espera (`RoomStaff.tsx`).
- **Demolição:** devolve metade da sala e das melhorias. É recusada com gente usando a sala.
- **Laboratório:** ainda sem equipamentos para melhorar; os móveis são fixos.
- **Gente nas salas:** cada sala tem funcionários próprios (`WORKERS`, em `SupportRoomProps.tsx`), que andam entre os móveis (`Worker.tsx`). São só visuais: não entram na equipe nem nas regras. O suspeito aparece no Interrogatório (`InterrogationProps.tsx`) enquanto uma etapa de interrogatório corre.
- Os móveis vêm de `SupportRoomProps.tsx`, um conjunto por equipamento, que cresce com o nível.

### Ala oeste

Três salas de lugar fixo (`fixedRoom`, em `zones.ts`), com porta para a Recepção. Usam obra, equipamentos e chefe como os slots, mas nenhuma outra sala entra ali e não se demolem.

| Sala | Preço | Pede | Obra |
|---|---|---|---|
| Central de Rádio | $15 mil | Chefe nível 3 | 4 min |
| Provas e Apreensões | $40 mil | Chefe nível 4 | 6 min |
| Sala dos Detetives | $80 mil | Chefe nível 5 | 8 min |

- **Atendente:** resolve o chamado tranquilo quando o prazo acaba. Não gasta equipe nem dá fichas, e conta como chamado concluído. Chamado perigoso continua expirando. Nem no máximo, com o melhor chefe, rende tanto quanto despachar.
- **Apreensões:** caso resolvido e Procurado capturado sempre trazem uma; chamado perigoso, 35% das vezes. Valem 20% do que o trabalho pagou. Sem a sala, nada é guardado.
- **Leilão:** vende tudo de uma vez. Com as prateleiras cheias paga mais 25%, mas a apreensão seguinte se perde. A placa da sala mostra a ocupação e fica laranja quando enche.
- **Efeito na renda** de chamados, patrulhas e casos (simulação de 8 h, tudo atendido, leilão sempre com a sala cheia): meio do jogo, de $12,3 mil/h para $15,5 mil/h com as três no nível 1 e $19,2 mil/h no nível 3; fim, de $37,9 mil/h para $52,8 mil/h e $57,9 mil/h.

## Chefes de setor

Um funcionário por setor, alocado no topo do painel dele (`LeadSlot.tsx`). Números em `src/config/sectorBuffs.ts`, provisórios.

Bônus = base × raridade (comum 1, raro 1,4, épico 1,9, lendário 2,6) × (1 + 15% por estrela acima da primeira).

| Setor | Base | Lendário 5★ | O que muda |
|---|---|---|---|
| Recepção, Fichamento | 10% | 41,6% | Menos tempo de atendimento e de fichamento |
| Celas | 10% | 41,6% | Mais dinheiro e reputação por transferência, arredondados |
| Pátio | 12% | 49,9% | Menos tempo na oficina |
| Cozinha | 12% | 49,9% | Energia volta mais rápido, só para quem tem cadeira |
| Academia | 12% | 49,9% | Mais força por treino |
| Arsenal | 3% | 12,5% | Pontos somados à chance das operações |
| Enfermaria | 10% | 41,6% | Menos tempo de cura, só no leito |
| Laboratório, Sala do Chefe | 8% | 33,3% | Etapas de investigação mais rápidas; os dois se multiplicam |
| Central de Rádio | 5% | 20,8% | Mais prêmio nos chamados do atendente |
| Provas e Apreensões | 8% | 33,3% | Leilão paga mais |
| Sala dos Detetives | 5% | 20,8% | Mais dinheiro nos casos |

- Quem comanda (`assigned_lead`) fica fora de patrulhas, chamados, operações, treino e descanso até ser removido. Trocar e remover é grátis e na hora.
- Reparo, descanso e cura usam o chefe do momento em que começam (ou em que a cadeira ou o leito é ocupado). A força do treino usa o chefe do fim da sessão.
- Demolir a sala libera o chefe. O Interrogatório não tem chefe.
- Tocar nas celas abre o painel delas (`CellsModal.tsx`). O chefe da Sala do Chefe fica no computador.

## Equipe

Botão 👮 na barra inferior. O número nele conta quem já pode subir de estrela só com fichas.

- **Cores:** coleção em azul policial com painel claro; classificados em papel e prancheta (`.modal.full.blue` e `.modal.full.paper`, em `style.css`); pátio em aço, concreto e faixa de sinalização (`.modal.sheet.garage`).
- **Coleção:** tela cheia, com dinheiro, gemas e fichas coringa no topo; grade de 3 colunas, com Contratados em cores e A ser encontrado em cinza, os mais raros primeiro. Filtro por profissão (`PROFESSION`, em `config/staff.ts`, agrupa as 7 funções em 4). Bolinha: verde livre, azul em serviço, roxa treinando ou descansando, vermelha ferido. Barra de fichas verde = pode subir de estrela; `5+5/10` = 5 próprias e 5 coringa. Tocar em quem falta mostra o preço dele.
- **Classificados (contratar):** fichas de papel com foto, filtro por raridade; quem acabou de ser contratado fica com o carimbo até sair da tela. Candidatos conhecidos, pagos em dinheiro, sem sorteio e sem gemas. Números em `HIRING`, em `config/staff.ts`.

| Raridade | Chefe no nível | Preço |
|---|---|---|
| Comum | 1 | $560 a $960 |
| Raro | 3 | $2.700 a $3.600 |
| Épico | 10 | $9.900 a $13.200 |
| Lendário | 20 | $36.000 a $42.000 |

- **Evoluir:** 10, 25, 50 e 100 fichas. Usa as próprias, depois as coringa, e gemas só no que faltar (até metade). Gastar gemas pede um segundo toque.
- **5 estrelas:** o visual especial é uma moldura dourada na ficha; na cena ainda não muda nada.
- **Fichas:** 2 por policial em cada chamado concluído, 1 em cada ciclo de patrulha (`tokens` em `config/calls.ts`), e de 3 a 12 nos casos. Chamado só de viatura não dá. O equipamento da viatura não aumenta fichas.

## Profissões e ferimentos

Valores em `config/taskFit.ts`; contas em `store/team.ts`. O jogador pode mandar qualquer um, mas o cartão avisa: **★ Ideal** (vem primeiro na lista) ou **⚠ Risco / Lento / Rende menos**. Sem selo, é neutro.

- **Força:** da área vale +25%; fora da área, -40%. O cartão mostra o valor que entra na chance, com ▲ ou ▼.
- **Investigação:** 15% mais rápida com quem é da área, 40% mais lenta com quem não é. Não fere.
- **Apoio à comunidade:** o Suporte rende 25% a mais; quem é de fora, 25% a menos.

| Risco de ferir, por policial | Da área | Fora da área |
|---|---|---|
| Interrogatório | 5% | 20% |
| Operação | 25% | 50% |
| Ciclo de patrulha | 12% | 28% |
| Chamado perigoso | 20% | 40% |

- São valores de base: colete, força e dificuldade do caso mudam o número, e a tela mostra o risco já calculado.
- Na rua ninguém se fere antes do nível 2 de chefe.
- **Medida:** em 30 min simulados, 0,8 a 1 ferido com a equipe certa e 1,9 a 2,6 com a errada, no meio e no fim do jogo. No começo, 0,8. Depende de quantos chamados e casos chegam: medir de novo ao mudar o ritmo deles.

## Regras dos GDDs

- **Salas:** as essenciais têm lugar fixo. Cinco slots recebem Cozinha, Arsenal, Academia, Enfermaria ou Laboratório, uma de cada; Rádio, Detetives e Provas têm lugar fixo. O preço é terreno + sala. Demolir mantém o terreno.
- **Requisitos:** slot 1 pede 3 prisões; Rádio, Provas e Detetives, chefe nos níveis 3, 4 e 5. O Fichamento fica aberto desde o início, embora o GDD o libere após a 1ª prisão: sem ele o loop de custódia não começa.
- **Funcionários:** o bônus de estrela é o total do nível, não soma com o anterior. Gemas cobrem no máximo metade das fichas.
- **Tempo:** prazos são horários reais, então continuam com o jogo fechado. Uma patrulha rende no máximo 5 ciclos, até a energia da equipe acabar.
- **Chamados:** gastam energia e podem mandar a viatura para a oficina. Só os perigosos ferem, e sempre de leve (ver Profissões e ferimentos).
- **Casos:** só chegam depois do primeiro chamado. Cada um acontece uma vez, mesmo se falhar ou for recusado.
- Nomes, preços, tempos e chances são provisórios.

## Save

`src/systems/persistence.ts` grava em `localStorage`, na chave `police_department_tycoon_save_v1`, até 1 s depois de uma mudança e ao sair da aba. NPCs e viatura da cena recomeçam ao abrir. O campo `version` diz o formato: o atual é 3, e saves anteriores são convertidos. Uma parte nova quebrada recomeça sozinha; se a parte principal estiver quebrada, o save é ignorado. Para apagar: engrenagem → Controles de teste → Resetar Save. Os botões de Etapa também entram no save.

## Conta e save na nuvem

Login opcional com Google (engrenagem). O save do aparelho continua valendo; o Firestore guarda uma cópia, em `saves/{uid}`, sem nome nem e-mail.

- **Abertura** (`TitleScreen.tsx`): mostra o título enquanto baixa o jogo (`App.tsx`, com a cena 3D) e o login. Quem já entrou neste navegador conecta sozinho e vai direto ao jogo; os outros tocam em Entrar com Google, porque o navegador bloqueia a janela de contas sem um toque, ou em Jogar sem conta. Sem resposta em 8 s, dá para jogar sem esperar.
- **Configurar:** crie `.env` nesta pasta, que o Git ignora, com `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID` e `VITE_FIREBASE_APP_ID`. Sem ele, o jogo funciona sem login. O Vite grava esses valores no JavaScript do build, então quem abre o site publicado consegue lê-los: quem protege os dados são as regras.
- **Regras:** `firestore.rules`, para colar em Firestore → Regras. Cada conta só acessa o próprio save.
- **Envio:** a cada 2 min se algo mudou (`SYNC_MS`), ao sair da aba e em Salvar agora. Cada envio lê e grava uma vez.
- **Dois progressos:** cada gravação sobe `rev` em 1. Um aparelho que não conhece a última revisão não grava: a tela pede a escolha. Recomeçar o jogo ou perder o save do aparelho também leva à escolha.
- **Limite:** o jogo roda no navegador, então o jogador pode alterar o próprio save, inclusive as gemas. Vender gemas exige validar em servidor.

## Luz e animação

- O sol fica em (-18, 28, 16) a partir do centro do mapa. Em (+18, 28, 16) ele vinha do lado da câmera e as sombras caíam escondidas atrás dos objetos.
- Intensidades (1,9 no céu e 2 no sol) mantêm as cores da referência; com 0,9 e 1,1 a cena receberia cerca de metade da luz.
- `PCFSoftShadowMap` foi removida do Three; `shadows="percentage"` é a sombra suave atual.
- Com todas as salas abertas e funcionários, antes da ala oeste: cerca de 207 chamadas de desenho e 46 mil triângulos.

## Falta concluir

- Os policiais da cena ainda não são os funcionários das regras: quem sai em patrulha não some da delegacia.
- Salários não são cobrados, então a passiva Economista ainda não faz nada. XP e ordem acumulam sem uso. Não há SDK de anúncios: o da tela de recompensa é simulado (`AD_SECONDS`). Ele dobra só dinheiro e fichas, até 3 vezes por dia (`AD_DAILY_LIMIT.extra_reward`). O valor normal é pago antes da tela, então fechar o jogo nela não perde nada.
- Loja e Boost 2x são só visuais.
- NPCs se atravessam quando se cruzam.
- Ângulo da câmera: 35,26°, ainda sem confirmação.
- Sensação do arrastar, da pinça e da inércia no celular.
