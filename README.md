# Vyron Memory

## Sobre o projeto

**Vyron Memory** é um jogo multiplayer competitivo de memória (memory game) desenvolvido com foco em:

* Multiplayer online
* Arquitetura **server authoritative**
* Escalabilidade
* Reuso de código entre singleplayer e multiplayer
* Manutenção simples a longo prazo

Este projeto foi planejado para evitar lógica acoplada à engine gráfica e minimizar retrabalho conforme o jogo evolui.

---

# Stack do Projeto

## Frontend / Cliente

* TypeScript
* Phaser
* Vite
* Tauri

## Backend Multiplayer

* Nakama Server
* Nakama Runtime (TypeScript)
* WebSocket realtime
* PostgreSQL (gerenciado pelo Nakama)

---

# Objetivos Arquiteturais

O projeto deve seguir os seguintes princípios:

1. **Server authoritative obrigatório**
2. **Gameplay desacoplado do Phaser**
3. **Singleplayer e multiplayer compartilham a mesma engine**
4. **Cliente apenas renderiza e envia intenção**
5. **Estado do jogo deve ser serializável**
6. **Baixo acoplamento**
7. **Evitar duplicação de lógica**

---

# Arquitetura Geral

A arquitetura do projeto é dividida em três camadas:

## 1. Core Engine

Responsável pela lógica pura do jogo.

Exemplos:

* regras do memory game
* validação de pares
* score
* combo
* timer
* turnos
* condições de vitória

A Core Engine:

* NÃO depende de Phaser
* NÃO depende de DOM
* NÃO depende de rede
* NÃO depende de multiplayer

Ela deve funcionar isoladamente.

Exemplo mental:

```ts
engine.flipCard(cardId)
engine.checkMatch()
engine.nextTurn()
```

---

## 2. Render Layer (Phaser)

Responsável apenas por:

* renderização
* sprites
* animações
* input visual
* UI
* áudio
* feedback visual

A Scene NÃO pode conter regra de negócio.

Errado:

```ts
if (cardsMatch) {
  player.score += 1
}
```

Correto:

```ts
renderer.applyState(serverState)
```

---

## 3. Multiplayer Layer (Nakama)

Responsável por:

* matchmaking
* lobby
* realtime socket
* authoritative match
* sincronização do estado
* social systems
* friends
* party system

---

# Multiplayer Architecture (Obrigatória)

## Server Authoritative

Vyron Memory é **100% server authoritative**.

Isso significa:

> O servidor é a única fonte de verdade.

O cliente nunca decide:

* match
* score
* turno
* timer
* vitória
* derrota
* validação de cartas

O cliente apenas:

1. envia intenção
2. recebe estado validado
3. renderiza

---

## Fluxo correto

Cliente:

```ts
sendFlipCard(cardId)
```

Servidor:

```ts
validateTurn()
flipCard()
checkMatch()
broadcastState()
```

Cliente:

```ts
render(serverState)
```

---

## Cliente envia intenção, nunca decisão

Correto:

```ts
socket.send({
  op: "flip_card",
  cardId
})
```

Errado:

```ts
socket.send({
  matched: true,
  score: 10
})
```

O cliente nunca calcula resultado.

---

# Shared Game Engine (Obrigatório)

Singleplayer e multiplayer devem reutilizar a mesma lógica.

Errado:

```txt
SinglePlayerLogic.ts
MultiplayerLogic.ts
```

Correto:

```txt
MemoryGameEngine.ts
```

Adaptadores:

```txt
SinglePlayerController.ts
MultiplayerController.ts
```

A lógica deve existir apenas uma vez.

---

# Estado do jogo (Obrigatório)

O estado deve ser serializável.

## Proibido

Guardar objetos Phaser dentro do estado.

Errado:

```ts
{
  sprite,
  texture,
  animation,
  x,
  y
}
```

## Correto

```ts
{
  id,
  symbol,
  revealed,
  matched
}
```

A Scene Phaser converte estado em renderização.

---

# Estrutura Oficial do Projeto

Exemplo de estrutura esperada:

```txt
src
│
├── game
│   ├── core
│   │   ├── MemoryGameEngine.ts
│   │   ├── GameState.ts
│   │   ├── CardState.ts
│   │   ├── TurnManager.ts
│   │   └── ScoreManager.ts
│   │
│   ├── multiplayer
│   │   ├── MultiplayerController.ts
│   │   ├── MultiplayerRenderer.ts
│   │   ├── MultiplayerInputHandler.ts
│   │   └── MatchStateSync.ts
│   │
│   ├── singleplayer
│   │   └── SinglePlayerController.ts
│   │
│   ├── scenes
│   ├── ui
│   └── systems
│
└── network
    ├── nakama
    ├── matchmaking
    ├── rpc
    └── social
```

Esta estrutura é a referência oficial.

---

# Nakama Integration

## Backend compartilhado

O projeto utiliza um backend Nakama compartilhado com outros jogos.

O jogo deve usar namespaces claros.

Exemplo:

```txt
vyron_memory
```

---

## Match handlers

Exemplo:

```txt
vyron_memory_match
```

---

## RPC naming

Sempre prefixar RPCs.

Correto:

```txt
vyron_matchmaking_find
vyron_party_invite
vyron_social_friend_request
```

Errado:

```txt
find_match
party_invite
friend_request
```

---

# Estratégia de Persistência (Obrigatória)

## Nakama Storage Engine

Por padrão, o projeto utiliza **Nakama Storage Engine**.

NÃO criar tabelas SQL personalizadas sem justificativa arquitetural.

NÃO criar migrations prematuramente.

O PostgreSQL deve ser abstraído pelo Nakama.

---

## Padrão de armazenamento

Usar:

```txt
collection + key
```

Exemplo:

```txt
collection: vyron_memory
key: player_stats
```

Outros exemplos:

```txt
collection: vyron_memory
key: profile

collection: vyron_memory
key: cosmetics

collection: vyron_memory
key: achievements

collection: vyron_memory
key: mmr
```

---

## Quando SQL customizado é permitido?

Somente quando houver necessidade real.

Exemplos válidos:

* analytics complexa
* ranking massivo
* histórico gigante de partidas
* queries pesadas
* dashboards

Se não houver necessidade comprovada:

> usar Nakama Storage Engine.

---

# Regras Obrigatórias (MANDATORY)

Estas regras DEVEM ser seguidas.

## Gameplay

### Obrigatório

* gameplay desacoplado do Phaser
* lógica reutilizável
* estado serializável
* multiplayer authoritative
* engine compartilhada

### Proibido

* regra de negócio dentro de Scene
* lógica duplicada entre multiplayer/singleplayer
* Phaser dentro da engine
* lógica de score no cliente
* timer autoritativo no cliente
* turnos autoritativos no cliente

---

## Networking

### Obrigatório

Cliente envia intenção.

Servidor decide resultado.

### Proibido

Cliente calcular:

* score
* combo
* vitória
* derrota
* turnos
* timer

---

## Persistência

### Obrigatório

Usar Nakama Storage Engine.

### Proibido

* migrations sem necessidade
* SQL prematuro
* tabelas customizadas desnecessárias

---

# Padrões Proibidos

## ❌ Não fazer

Evitar:

```ts
if (isMultiplayer)
```

espalhado pelo código.

Errado:

```ts
if (isMultiplayer) {
  multiplayerScore()
} else {
  singlePlayerScore()
}
```

Correto:

```ts
SinglePlayerController
MultiplayerController
```

---

## ❌ Não acoplar Phaser à gameplay

Errado:

```ts
card.sprite.flip()
score++
```

Correto:

```ts
engine.flipCard(id)
renderer.applyState(state)
```

---

## ❌ Não duplicar regra de jogo

Nunca criar:

```txt
SinglePlayerMatchLogic.ts
MultiplayerMatchLogic.ts
```

A regra deve existir uma única vez.

---

# Fluxo Multiplayer Oficial

1. Jogador clica carta

2. Cliente envia intenção

```ts
flip_card(cardId)
```

3. Servidor valida

* turno
* carta
* match
* combo
* timer

4. Servidor gera novo estado

5. Cliente renderiza

---

# Filosofia do Projeto

Este projeto prioriza:

* simplicidade arquitetural
* previsibilidade
* manutenção fácil
* baixo acoplamento
* multiplayer sólido
* reaproveitamento de código

Evitar engenharia desnecessária.

Evitar abstrações prematuras.

Evitar código acoplado.

---

# Roadmap Técnico

## Curto prazo

* finalizar multiplayer authoritative
* sincronização realtime
* matchmaking
* party system
* social features

## Médio prazo

* ranked
* replay
* estatísticas
* progression system

## Longo prazo

* eventos
* seasonal systems
* monetização cosmética
* cross-platform

---

# Regra Final

Se houver dúvida arquitetural:

**preferir simplicidade + desacoplamento + server authoritative.**
