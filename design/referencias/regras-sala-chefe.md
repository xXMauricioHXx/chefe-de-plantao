Especificação funcional — Sala do Chefe
Objetivo: transformar a Sala do Chefe no ponto central para receber, avaliar e acompanhar casos. O telefone avisa sobre novas ocorrências; o computador permite consultar detalhes e tomar decisões.

1. Fluxo principal
Um novo caso fica disponível.
O telefone toca ou exibe uma notificação visual.
O jogador interage com o telefone para ouvir ou ler o resumo.
O jogador pode aceitar ou recusar o caso.
Ao aceitar, o caso aparece no computador e no painel de casos ativos.
No computador, o jogador consulta informações e escolhe a próxima ação disponível.
Conforme as etapas do caso são concluídas, o registro é atualizado.
O caso termina com sucesso, falha ou expiração, conforme as regras definidas para aquele caso.
O jogador não deve precisar permanecer na sala: ela é o ponto de acesso ao sistema de casos. Se o jogo permitir acesso por menus em outros momentos, esse acesso deve mostrar as mesmas informações.

2. Elementos da sala
Telefone
O telefone serve para chamar a atenção do jogador para um caso novo.

Comportamento esperado:

Quando houver um caso novo, o telefone entra no estado “tocando” ou mostra um indicador visual.
Ao interagir, abre uma tela ou caixa de diálogo com o resumo.
Depois de o resumo ser consultado, o caso continua disponível para decisão até ser aceito, recusado ou expirar — se houver limite de tempo.
Ao aceitar ou recusar, a notificação é encerrada.
Se houver vários casos, eles devem ser apresentados em uma fila ou lista, sem substituir silenciosamente um caso ainda não analisado.
Informações do resumo:

Nome ou título do caso.
Tipo de ocorrência.
Breve descrição inicial.
Urgência ou prazo, se aplicável.
Recompensa ou consequência potencial, quando conhecida.
Ações disponíveis: Aceitar, Recusar e, se aplicável, Ver detalhes no computador.
A ligação não deve revelar informações que, pela lógica do caso, só seriam descobertas durante a investigação.

Computador
O computador é o espaço para consultar e administrar os casos.

Ao selecionar um caso, exibe:

Resumo e descrição completa disponíveis até aquele momento.
Etapa atual e objetivo seguinte.
Pistas, depoimentos e suspeitos já descobertos.
Risco estimado, quando conhecido.
Recursos, instalações ou equipe necessários, quando aplicável.
Histórico das decisões tomadas.
Recompensas e possíveis consequências, se conhecidas.
Ações possíveis:

Consultar o registro do caso.
Iniciar ou continuar a próxima etapa.
Selecionar uma abordagem ou equipe, quando a etapa permitir.
Acompanhar o progresso.
Abandonar ou arquivar um caso, se essa opção fizer parte das regras do jogo.
O computador não deve permitir ações indisponíveis. Por exemplo, o jogador não pode iniciar uma operação antes de cumprir os requisitos definidos para ela.

Painel de casos ativos
Pode ser exibido no computador ou em outro ponto da sala. Deve mostrar:

Casos novos aguardando decisão.
Casos aceitos em andamento.
Casos concluídos, falhos ou expirados, no histórico.
Cada caso precisa ter um estado claramente identificável: Novo, Aceito, Em andamento, Concluído, Falhou, Recusado ou Expirado.

3. Regras de disponibilidade e progresso
Os casos devem ser gerados pelo sistema de progressão do jogo, e não apenas por uma interação aleatória com o telefone.
O jogador deve saber quando um caso exige uma condição que ainda não atende, como uma instalação, equipe ou melhoria.
Recusar um caso não deve iniciar suas etapas.
Aceitar um caso deve registrar a decisão e torná-lo acessível no computador.
A conclusão de cada etapa deve atualizar o registro e indicar claramente o que mudou.
Casos em andamento devem permanecer acessíveis depois que o jogador sair da sala ou fechar a interface.
Se um caso tiver prazo, o tempo restante deve ser visível antes e depois de aceitá-lo.
A falha de um caso deve informar o motivo de forma compreensível, sem atribuir ao jogador uma consequência que não estava indicada ou previsível pelas informações disponíveis.
4. Progressão e melhorias da sala
As melhorias devem aumentar a utilidade da sala, sem esconder informações essenciais ao funcionamento básico do jogo.

Exemplos de efeitos possíveis:

Telefone melhorado: fornece resumos mais completos ou mais tempo para responder.
Computador melhorado: organiza melhor os registros ou revela informações adicionais que seriam obtidas naquela etapa.
Sala ampliada: permite acompanhar mais casos simultaneamente, se o jogo usar limite de casos ativos.
Cada melhoria deve informar com clareza seu custo e efeito antes da compra. Melhorias não devem revelar provas ou respostas que o jogador ainda não investigou, a menos que isso seja explicitamente parte da habilidade.

5. Requisitos de interface e feedback
Indicar visualmente quando o telefone tem um caso novo.
Diferenciar claramente casos novos, ativos e concluídos.
Mostrar o resultado de cada interação: caso aceito, recusado, iniciado ou atualizado.
Exibir mensagens vazias quando não houver casos disponíveis ou ativos.
Permitir fechar a interface sem perder o progresso ou a decisão já registrada.
Garantir que os controles funcionem tanto por clique nos objetos quanto por uma interface acessível, se o jogo tiver menus alternativos.
Usar texto direto e consistente para os estados e as ações.
6. Escopo recomendado para o MVP
Para a primeira versão, implementar:

Uma sala com telefone e computador interativos.
Um caso novo de cada vez, ou uma fila simples de casos.
Resumo da ocorrência no telefone.
Ações de aceitar e recusar.
Registro do caso no computador após a aceitação.
Exibição da etapa atual e do próximo objetivo.
Atualização do caso após cada etapa concluída.
Estados de caso e mensagens de feedback.
Salvamento do estado dos casos entre sessões.
Deixar para versões posteriores: limite de casos ativos, prazos complexos, melhorias detalhadas da sala, casos simultâneos com dependências e notificações com diferentes tipos de ligação.

7. Critérios de aceitação
A implementação está pronta para teste quando:

Um caso novo gera um aviso perceptível no telefone.
Interagir com o telefone mostra o resumo correto.
Aceitar o caso faz com que ele apareça no computador como ativo.
Recusar o caso registra a decisão e não inicia suas etapas.
O computador mostra apenas as informações já descobertas ou disponíveis naquele momento.
Concluir uma etapa atualiza o estado e o próximo objetivo do caso.
Fechar e reabrir a sala não apaga o progresso.
O jogador recebe feedback claro para ações válidas e inválidas.
Casos concluídos, falhos ou recusados não aparecem como casos ativos.
8. Divisão sugerida entre papéis do agente de IA
Game Designer: define o fluxo dos casos, estados, regras de aceitação e progressão.
UX/UI Designer: especifica telas, hierarquia das informações, notificações e estados vazios.
Programador de gameplay: implementa interações, transições de estado e validação das ações.
Programador de interface: implementa as telas do telefone, computador e painel de casos.
Narrative Designer: escreve resumos, registros, depoimentos e textos de feedback sem revelar informações prematuramente.
QA/Tester: testa os critérios de aceitação, casos inválidos, salvamento e retomada de progresso.
Regra de integração: todos os papéis devem usar a mesma definição de estados, nomes de ações e dados do caso. Isso evita, por exemplo, que a interface mostre um caso como “concluído” enquanto a lógica ainda o considera “em andamento”.