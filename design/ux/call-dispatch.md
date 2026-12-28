# UX Spec: Despacho de chamado

> **Status**: In Review
> **Author**: xXMauricioHXx + ux-designer
> **Last Updated**: 2026-12-26
> **Journey Phase(s)**: desconhecida (sem mapa de jornada)
> **Platform Target**: toque e mouse, tela vertical
> **Template**: UX Spec

---

## Purpose & Player Need

- **Objetivo do jogador:** ver o que o chamado paga e pede, escolher viatura e policiais e despachar em poucos toques.
- **Se a tela falhar:** o jogador não acha quem enviar, ou não entende por que `DESPACHAR` está apagado, e o chamado expira.
- **O jogador chega querendo:** mandar a equipe certa e voltar para a delegacia.

---

## Player Context on Arrival

- **Quando:** desde o começo do jogo, sempre que o rádio pisca (um chamado a cada 3 min, até 3 esperando).
- **Antes:** olhando a delegacia ou a lista de chamados do rádio.
- **Estado:** atento, com leve pressa (o chamado some em 10 min), mas sem punição dura.
- **Como chega:** por escolha própria, ao tocar em um chamado.

---

## Navigation Position

Delegacia → Rádio (lista de chamados) → **Despacho**. Não há outro caminho.

---

## Entry & Exit Points

| Entrada | Gatilho | O que o jogador traz |
|---|---|---|
| Lista do Rádio | tocar em um chamado | o chamado escolhido |

| Destino | Gatilho | Observações |
|---|---|---|
| Lista do Rádio | `Voltar` | a escolha de equipe é descartada |
| Lista do Rádio | `DESPACHAR` | envia a equipe; não há como desfazer |
| Lista do Rádio | o chamado expira | o chamado deixa de existir |
| Delegacia | `×`, toque fora ou Esc | a escolha de equipe é descartada |

---

## Layout Specification

### ASCII Wireframe

```
Furto em Estabelecimento        ×
Ladrão detido por seguranças.
+$250 · +1 ficha        ⏱ 2:00
Risco baixo · 1 viatura / 1 policial   expira em 9:58

Viatura
[Patrulha 1 ] [Patrulha 2 ]
Policiais 0/1
[Beto  ⚡ 36 ] [Ana   ⚡ 74 ]
[Carla ⚡ 90 ] [Davi  ⚡ 80 ]
---------------------------------
     Escolha uma viatura.
[  Voltar  ] [   DESPACHAR    ]
```

### Layout Zones

| Zona | Comportamento | Altura na janela de 520 px |
|---|---|---|
| Cabeçalho | fixo | 48 px |
| Meio | rola só se precisar | 280 px |
| Rodapé | fixo | 90 px |

**Meta:** com 4 policiais, nada rola em uma janela de 520 px de altura.

### Component Inventory

| Zona | Componente | Conteúdo | Tocável |
|---|---|---|---|
| Cabeçalho | título e `×` | nome do chamado | só o `×` (32 px desenhados, 44 de alvo) |
| Meio | descrição | uma linha | não |
| Meio | faixa de dados (nova) | recompensa e tempo; risco, requisito e quanto falta para expirar (em destaque no último minuto) | não |
| Meio | grade de viaturas, 2 colunas | nome, lugares ou motivo de não poder | sim, mínimo 44 px |
| Meio | grade de policiais, 2 colunas | nome, energia ou motivo de não poder | sim, mínimo 44 px |
| Rodapé | aviso | o que falta, ou o erro | não |
| Rodapé | `Voltar` e `DESPACHAR` | ações | sim |

Chamado sem policiais (Acidente de Trânsito) não mostra a grade de policiais; sem viatura (Apoio Comunitário), não mostra a de viaturas.

### Information Hierarchy

1. Viatura e policiais.
2. Aviso do que falta e botão `DESPACHAR`.
3. Recompensa e tempo.
4. Requisito, risco e descrição.

---

## States & Variants

Itens com **(novo)** ainda não existem no protótipo.

| Estado | O que muda |
|---|---|
| Faltando viatura ou policial | aviso no rodapé, `DESPACHAR` apagado |
| Equipe completa | aviso some, `DESPACHAR` verde |
| Policial ou viatura indisponível | botão apagado, com o motivo |
| Ninguém ou nada disponível **(novo)** | aviso "Nenhuma viatura no pátio" ou "Nenhum policial livre", em vez de "Escolha…" |
| Erro ao despachar | o motivo aparece no lugar do aviso |
| Chamado expira com a tela aberta | volta à lista |
| Chamado sem viatura ou sem policiais | a grade correspondente não aparece |
| Equipe grande ou tela baixa | só o meio rola |

---

## Interaction Map

Toque e clique funcionam igual.

| Ação | Resultado |
|---|---|
| Tocar em viatura | marca com contorno amarelo; tocar de novo desmarca |
| Tocar em policial | marca ou desmarca; no limite, os outros ficam apagados |
| `DESPACHAR` | envia e volta à lista |
| `Voltar` | volta à lista |
| `×`, toque fora ou Esc | volta à delegacia |

---

## Data Requirements

| Dado | Origem | Leitura ou escrita |
|---|---|---|
| Chamado, tempo e recompensa | `dispatchStore` | leitura |
| Viaturas | `fleetStore` | leitura |
| Policiais e energia | `staffStore` | leitura |
| Despacho | `dispatchStore.dispatchCall` | escrita: ocupa equipe e viatura, e entra no save |

---

## Events Fired

Só o despacho muda o jogo. Não há eventos de analytics.

---

## Transitions & Animations

Abre e fecha sem animação; o contorno amarelo marca a seleção na hora. Nada exige versão com movimento reduzido.

---

## Input Method Completeness Checklist

- [x] Toque: tudo alcançável; botões de viatura e policial com pelo menos 44 px.
- [x] Mouse e Esc: tudo clicável; Esc fecha.
- [ ] Botões `Voltar` e `DESPACHAR`: hoje têm 40 px; subir para 44 **(novo)**.
- Gamepad: não suportado.

---

## Accessibility

- Foco visível em todos os botões.
- Seleção anunciada por `aria-pressed` e mostrada por contorno, além da cor.
- Aviso lido por leitor de tela.
- Texto mínimo de 11 px **(novo, hoje há rótulos de 10 px)**.
- O nível de acessibilidade do projeto não está definido.

---

## Localization Considerations

- O jogo é só em português.
- Os textos mais longos são a recompensa e nomes como `Xavier "Falcão" Dias`; podem quebrar em duas linhas sem cortar.
- `Voltar` e `DESPACHAR` ficam em uma linha.

---

## Acceptance Criteria

- [ ] A tela abre em até 200 ms após o toque no chamado.
- [ ] Numa janela de 520 px de altura, com 4 policiais, nada rola nem fica cortado.
- [ ] Em `390×844`, todo chamado cabe sem rolagem com a equipe inicial.
- [ ] `DESPACHAR` só ativa com a equipe exata, e o aviso diz o que falta.
- [ ] Sem viatura ou policial disponível, o aviso diz isso.
- [ ] Após despachar, o chamado aparece em "Em andamento".
- [ ] Se o chamado expira, a tela volta à lista sem erro.
- [ ] Todos os botões têm pelo menos 44 px e foco visível.

---

## Open Questions

- Falta um mapa de jornada do jogador (`design/player-journey.md`).
- Falta definir o nível de acessibilidade do projeto.
