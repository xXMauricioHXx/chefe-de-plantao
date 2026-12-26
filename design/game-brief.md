# Game Brief: Chefe de Plantão *(guessed)*

## In your words
- "Quero mudar a ideia do jogo, e fazer algo como Idle Police Tycoon - Cops Game"
- "Eu queria que fosse idle mas que tu pudesse ver a coisa acontecendo"
- 2. Construção, 3. Risco, 4. Progresso: "Seguir com o usual, porém em construções eu quero que seja possivel posicionar as salas dentro do espaço da delegacia, que futuramente pode aumentar, ja em riscossiga com filas e celas cheias só fazem perder dinheiro, em relação a progresso teremos missões a serem feitas que vão aumentano a dificuldade"
- 6. Do que gosta e o que mudaria: "Oque eu gostei do idle Police Tycoonsã as mecanicas, a questão de gerenciar e se sentir o chefe de policia que controla o funcionamento da delegacia, oque eu mudaria é que o jogo fosse em português, que desse para mudar o visual das salas, ter preços de melhorias acessiveis com sensação de progresso constante, não quero muitos anuncios porém a pessoa pode usar os anuncios para atualizar, quero utilizar o phaser e depois colocar na play store outra coisa que gosto e dessa visão que passa como se fosse um 3d"
- After play: "Poderia ter um informativo que ao clicar ou passar o mouse por cima explica oque é aquela construção"
- After play: "Gostei do jogo, porém achei a progressão muito rapida, mas no geral o jogo é bom, oque voce imagina de proximos passos?"
- After play: "Seleções de operações / Contratação de policial e chance das operações darem certo ou não baseado no nivel do policial ou do nivel da operação / Listagem de bandidos procurados que dependem do nvl da delegacia / A delegacia poderia ter uma porta dos fundos que seria onde o onibus da porisão passa e pega os presos das celas / Ter missões de melhorias de atualização de carros da policia, celas, enfim, todas as estruturas e aparecer as missões de 3 em 3 / Ao clicar na missão, por exemplo, de atualizar a recepção, ja deve mover para a recepção e abrir o menu de compra / Poder contratar e alocar profissionais em cada construção tendo bonûs / Ter personagens que possam ter niveis, raridades e serem melhorados com dinheiro e fichas de personagem / Pode ter construções coomo cozinha, entre outros, que vão liberando conforme a progressão e tem tempo para liberar / Pode ter mais espaços para aumentar o terreno"
- After play: "Peguei um jogo como exemplo para a questão de UI quando clica na construção" (imagem com as marcas: missões lado a lado, "Abas", "Nivel da construção", "Dados do setor")
- After play: "A delegacia deve ser maior"
- After play: "Os bancos parecem mais para enfeite"
- After play: "Na seleção para operação acho que so deveria aparecer os patrulheiros e carcereiros"
- After play: "O alocamento de equipe também não deve permitir qualquer funcionario, por exemplo, não faz sentido eu colocar um atendente no interrogatorio"
- After play: "Deve mostrar os funcionarios que ja estão alocados"
- After play: "Ao clicar em "Equipes" e depois "Agentes" eles devem ser separados por profissão, por exemplo: / Perito: / Caio Lemos / Iris Vidal / Carceireiro: / Marta Rocha"

- After play: "Tenho alguns documentos para guiar o jogo" (patrulhas e missões, GDD, monetização, pátio de viaturas, sala do chefe, salas operacionais, funcionários) / "Vamos para o ponto 1"

**Pitch:** Você é o chefe: monte a delegacia sala por sala e veja cada preso, policial e viatura transformar o caos em uma máquina que funciona sozinha.

**Genre:** gestão idle (tycoon)

**Controls:** toque ou mouse. Arrastar move a câmera, pinça ou roda dá zoom, tocar numa sala abre as melhorias, passar o mouse ou tocar no botão de informação explica a sala, arrastar uma sala a posiciona, tocar numa missão leva até a sala e abre o menu dela. Tela em pé, como no celular. *(guessed)*

**Question:** posicionar e melhorar salas, vendo as filas se desfazerem, dá sensação de progresso constante? *(guessed)*

**Hooks:** a planta é sua: a posição das salas muda a distância que todos andam, e você vê isso na fila e no dinheiro.

**Intent:** soft or no failure (*you said*)

## Look and references
- Look: maquete colorida e clara, sem telhado, com paredes baixas e grossas, piso com cor por sala, bonecos arredondados e luz de manhã com sombras suaves. Azul para a polícia, laranja para os presos, verde para o dinheiro, vermelho só para problema. Assinatura: a luz giratória de cada sala acende azul quando ela trabalha e vermelha quando a fila aperta. Tudo desenhado, sem emoji, sem círculos simples. *(guessed)*
- References: Idle Police Tycoon (gerenciar a delegacia, o papel de chefe, a visão que parece 3D). Nome, arte, telas e personagens são próprios. Do painel da construção da imagem vem só a organização: abas, nível, dados do setor e grade de itens.
- View: 2.5D · Camera: isométrica fixa, com arrastar e zoom.

## First minute
A delegacia tem recepção, uma sala de fichamento e uma cela, com um policial em cada. Uma viatura chega, o preso desce, anda de sala em sala, e o dinheiro salta quando o caso fecha. Você toca no fichamento e melhora por pouco, e ele acelera na hora. Mais presos chegam e a fila cresce, com a luz vermelha. Você compra a segunda sala, arrasta para um espaço livre, vê o encaixe verde e solta. A fila se divide e a renda sobe. *(guessed)*

## Challenge
O primeiro aperto vem por volta do segundo ou terceiro minuto: celas cheias, com presos esperando e casos perdidos. Nunca há derrota; fila cheia custa dinheiro e a paciência de quem espera. As missões aparecem três de cada vez, começam simples (melhorar o fichamento) e ficam mais exigentes (casos perigosos, tempo limite, sequência sem perder nenhum, delegacia sem filas). Sempre há uma melhoria ao alcance em poucos segundos no começo. *(tempos guessed)*

## Core loop
- Viaturas trazem presos, que passam por recepção, fichamento, interrogatório e cela.
- Cada caso fechado paga, e a folha de salários sai aos poucos.
- Você encontra a sala que atrasa, e melhora, contrata ou muda de lugar.
- A missão cumprida dá prêmio e experiência; o nível da delegacia abre salas, terrenos e procurados.
- Você recruta agentes, coloca cada um numa sala ou manda em operação, e vê a chance antes de enviar.

Leads: gestão leva a planta, o fluxo e as missões; idle leva custos, ritmo e ganhos com o jogo fechado. *(guessed)*

## Goal & fail state
- Vence a primeira delegacia ao prender os procurados até o último, Dom Barroso; as missões continuam depois. Sem derrota: filas e celas cheias só fazem perder dinheiro. *(Dom Barroso guessed)*

## Features
- [x] Fluxo visível: viaturas, presos e policiais andando por 9 tipos de sala *(número guessed)*
- [x] Posicionar e mudar salas de lugar numa grade, com encaixe mostrado: começa em 13 por 13 espaços e cresce até 25 por 13 com três ampliações do terreno
- [x] Melhorias baratas e frequentes: cada mesa, cama e banco de espera tem nível próprio, com marcos, e juntos sobem o nível da sala, que abre novas vagas
- [x] Bancos de espera usados de verdade: o preso senta, espera mais e é atendido mais rápido
- [x] Painel da construção com abas (Sala, Equipe, Visual), nível, dados do setor e grade de itens
- [x] Equipe: contratar e treinar policiais, com salários e armas que permitem operações maiores *(provisional)*
- [x] Missões de melhoria e de casos, três de cada vez, cada vez mais difíceis
- [x] Visual das salas: 3 estilos para trocar em cada uma *(número guessed)*
- [x] Ganhos com o jogo fechado, e bônus opcional por anúncio *(thin stand-in)*
- [x] Informativo de cada sala: balão ao passar o mouse e botão de informação ao clicar
- [x] Operações para escolher, com equipe só de patrulheiros e carcereiros, e chance de dar certo pela força dos agentes e pelo nível da operação
- [x] 6 procurados que aparecem conforme o nível da delegacia *(número guessed)*
- [x] 15 agentes com nível e raridade, melhorados com dinheiro e fichas, bônus na sala da profissão deles, e a lista separada por profissão, com a sala de quem já está alocado *(número guessed)*
- [x] Porta dos fundos, pátio e ônibus da prisão
- [x] Cozinha, enfermaria e academia, que abrem com o nível e levam tempo de obra

- [x] Sala do Chefe: o telefone traz chamados para aceitar ou recusar, e o computador mostra os aguardando, os ativos e o histórico, com etapa e registro de cada um, guardados entre sessões
- [x] 4 chamados simples (perturbação do sossego, furto, acidente de trânsito, apoio comunitário), com viatura ou equipe a pé saindo à vista, relatório curto e, no pior caso, cansaço ou reparo da viatura *(tempos e prêmios guessed)*

## Your systems
- Sala do Chefe e chamados simples · in the slice *(you said)*
- posicionar as salas na delegacia · in the slice *(guessed)*
- aumentar o espaço · in the slice *(guessed)*
- missões com dificuldade crescente · in the slice *(guessed)*
- mudar o visual das salas · in the slice *(guessed)*
- melhorias acessíveis · in the slice *(guessed)*
- operações com chance, procurados, agentes, ônibus da prisão e obras com tempo · in the slice *(you said)*
- anúncios opcionais para atualizar · thin stand-in *(guessed)*

## Keep

## Avoid
- Muitos anúncios: nenhum aparece sozinho, só quando a pessoa pede
- Melhorias caras que travam o progresso
- Texto em outro idioma: tudo em português
- Nome, arte, personagens e telas do Idle Police Tycoon

## Out of scope
- Próximas etapas dos documentos, nesta ordem *(guessed)*: investigação em etapas para os procurados; energia, treino individual e ferimentos; frota com categorias e oficina; estrelas, passivas e 26 funcionários; gemas e pacotes
- Anúncios de verdade: not built yet; aqui é um botão que simula o vídeo e dá o bônus
- Publicar na Play Store: depois, ao crescer o projeto
- Várias delegacias: grow it
- Pesquisa: grow it
- Empréstimos: change it after play

## Decisões sobre os documentos *(guessed)*
- Moedas: dinheiro, reputação (a barra do nível da delegacia) e fichas. Pontos de Ordem, Orçamento Municipal e Créditos viram dinheiro ou reputação; gemas ficam para depois.
- Os 3 Tiers agrupam os níveis da delegacia.
- Funcionário evolui por estrelas, com raridade fixa.
- Na Cozinha, a pausa é igual para todos, e o nível aumenta o tempo de trabalho entre pausas.
- Ritmo mais rápido que o dos documentos: chamados levam segundos, não de 1 a 3 minutos.
- Pacotes pagos só com conteúdo fixo, sem sorteio.

## Build order
1. A fatia: fluxo completo de presos, posicionar salas, melhorias e as missões até o chefão.
2. Equipe, armas, estilos de sala e ampliação do terreno.
3. Ganhos com o jogo fechado, bônus simulado, som e efeitos.

---
**Kill condition:** se, depois de dois ajustes, mudar uma sala de lugar não fizer diferença visível. *(guessed)*

**Who it's for / what they feel:** quem joga no celular em sessões curtas e quer se sentir o chefe. *(guessed)*

**Games you love / don't:** gosta de Idle Police Tycoon (as mecânicas, gerenciar, a visão 3D); não gosta do excesso de anúncios.
