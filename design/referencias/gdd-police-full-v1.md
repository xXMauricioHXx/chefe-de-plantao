# Game Design Document (GDD): Police Department Tycoon (MVP)

## 1. Visão Geral do Projeto
O jogo é um simulador de gerenciamento de delegacia no estilo *idle tycoon*, combinando a progressão automática de recursos com decisões táticas de equipe e operações especiais. O jogador assume o papel de um Chefe de Polícia encarregado de expandir a delegacia, treinar agentes e capturar os criminosos mais procurados da cidade.

---

## 2. Loop Principal de Gameplay (Core Loop)
1.  **Atendimento:** Receber chamados (Patrulhas e Casos).
2.  **Gestão:** Alocar policiais, gerenciar energia (Cozinha), treinar (Academia) e equipar (Arsenal).
3.  **Operação:** Executar investigações e missões de captura.
4.  **Recompensa:** Coletar Dinheiro (para expansão), Reputação (para progressão) e Fichas de Funcionário (para evolução).

---

## 3. Progressão (Tiers do MVP)
A progressão é dividida em três níveis de maturidade, desbloqueados conforme a Reputação aumenta:

*   **Tier 1 (Agente de Bairro):** Missões simples e diretas. Foco em construir a base (Recepção e Celas).
*   **Tier 2 (Investigador):** Introdução de duas etapas por caso (Coleta de provas e Identificação). Requer Sala de Fichamento e Interrogatório.
*   **Tier 3 (Chefe de Polícia):** Três etapas (Investigação, Perícia, Operação). Gestão complexa de riscos e funcionários lendários.

---

## 4. Estrutura da Delegacia

### 4.1. Salas de Processamento
*   **Recepção:** Ponto de entrada para civis e ocorrências.
*   **Sala de Fichamento:** Processamento de dados e fotos dos suspeitos.
*   **Sala de Interrogatório:** Extração de informações essenciais para os casos.
*   **Celas:** Custódia temporária. Melhorias reduzem o tempo de permanência.
*   **Ônibus:** Transporte de detentos para a penitenciária para liberar espaço e gerar lucro.

### 4.2. Salas Operacionais (Suporte e Treinamento)
*   **Cozinha:** Recuperação de energia. O tempo de permanência aumenta com o nível do funcionário.
*   **Academia:** Treinamento para aumento do atributo de **Força**.
*   **Arsenal:** Melhoria de equipamentos, aumentando a taxa de sucesso e reduzindo riscos de ferimentos.
*   **Enfermaria:** Recuperação de policiais feridos em operações. Upgrades reduzem o tempo de afastamento.

### 4.3. Sala do Chefe (Hub de Comando)
*   **Telefone:** Notificações de novos casos e patrulhas.
*   **Computador:** Gestão de funcionários, acompanhamento de etapas de investigação e painel de Procurados.

---

## 5. Sistema de Funcionários

### 5.1. Atributos e Raridade
Os policiais possuem três atributos principais: **Força**, **Salário** e **Raridade**.
*   **Comum:** Foco em tarefas rotineiras.
*   **Raro:** Bônus equilibrados.
*   **Épico:** Habilidades passivas significativas.
*   **Lendário:** Especialistas com alto impacto em operações Tier 3.

### 5.2. Evolução
O progresso dos funcionários é feito através de **Fichas de Funcionário** (obtidas em missões) e treinamento na Academia. As fichas permitem subir o nível, desbloquear habilidades e aumentar a raridade.

---

## 6. Missões e Lista de Procurados

### 6.1. Ciclo de Atividade
*   **Patrulha Automática:** Gerada periodicamente, gera recursos básicos sem exigir microgerenciamento total.
*   **Chamados Simples:** Ocorrências rápidas para preencher o tempo entre grandes operações.
*   **Operações Especiais (Procurados):** O núcleo estratégico. Exige seleção de equipe baseada em chances de sucesso (cálculo de força vs. dificuldade).

### 6.2. Lista de Procurados
Um pool de 12 a 15 personagens únicos que rotacionam. Capturá-los exige passar pelas etapas de investigação (Sala de Fichamento e Interrogatório) antes da operação final de captura.

---

## 7. Economia e Monetização (F2P)
*   **Dinheiro (Soft Currency):** Construção e manutenção da delegacia.
*   **Gemas (Premium Currency):** Aceleração de tempos e compra de pacotes de conveniência/cosméticos.
*   **Fichas (Progression Currency):** Essenciais para a evolução da força policial.
*   **Anúncios Premiados:** Opcionais, oferecem aceleração de cura na enfermaria ou bônus de lucro no ônibus.

---

## 8. Feedback Visual
A delegacia deve refletir o progresso do jogador:
*   Equipamentos novos e mais modernos conforme os níveis de sala aumentam.
*   Maior fluxo de viaturas no Pátio conforme a frota é expandida.
*   Mudanças na iluminação e decoração ao subir de Tier.