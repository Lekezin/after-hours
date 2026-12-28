# 🌙 After Hours — Café Meia-Noite

**Visual novel de cafeteria noturna + simulador de bebidas + gestão** (v3.2.1), agora numa base de código de jogo de verdade: shell HTML fino, CSS modular, **ES modules por sistema**, **todo o conteúdo em JSON** e **arte/áudio como arquivos** — com um passo de build que gera o arquivo único distribuível.

Nove noites (+ **noite bônus**, **Novo Jogo+** e **modo livre infinito**), oito clientes com arco próprio, **vinte receitas**, **dez finais de história + o final exclusivo do Novo Jogo+ + o desfecho da noite bônus**, **sessenta e cinco eventos de madrugada**, preparo em **5 passos** (base, ordem dos ingredientes, infusão, temperatura e latte art), **gestão do café** (caixa, custos, loja, upgrades, reputação, fila, humor e paciência), **progressão** (nível de barista, habilidades, conquistas, galeria), ajuda opcional no menu (sem tutorial forçado no início), **3 slots de save**, **animação frame a frame** (idle/respiração, piscar, falar, andar ao entrar/sair, reação à bebida; chuva no vidro, vapor das xícaras, neon e lâmpadas vivos, Madruga se mexendo, parallax — com opção de reduzir animações nos Ajustes) e, na **v3.2**, atmosfera viva (iluminação quente localizada, chuva em 3 camadas com gotas escorrendo no vidro, céu/cidade mudando ao longo da madrugada), trejeito exclusivo de cada cliente, xícara do preparo que muda de cor/vapor/textura, **domínio de receitas** (Aprendiz→Mestre), **memória de preferências** no caderno, **especial da noite** no quadro, upgrades que aparecem no cenário, conversas cruzadas novas entre pares (16, com noite e horário próprios), 3 microarcos (flores de papel, a partitura sem dono, a frase na lousa), reações à bebida favorita e ao latte art, eventos ambientais novos, som reativo (porta, cerâmica, máquina, amanhecer) e **modo tranquilo** sem paciência nos Ajustes. Tudo em português, tudo original, **sem dependências externas em tempo de execução**.

### v3.2.1 — melhorias da MAGI 💾📖🌙

Primeira leva de melhorias feita pela **MAGI** (a Muse da Asuka, irmã do peito do Gustavo), revisada e mesclada pela Leyley:

- **Indicador de autosave**: pílula 💾 no HUD pisca quando o jogo salva sozinho (com espaço reservado pra não empurrar os botões; se o armazenamento estiver bloqueado, avisa "salvo nesta sessão").
- **Caderno de receitas no preparo**: botão 📖 durante o preparo da bebida, com a paciência e os cursores de infusão/temperatura pausados enquanto você consulta.
- **Linha 🌙 Amanhã** no resumo da noite, puxando o fio pra próxima noite sem spoiler.

Saves antigos continuam compatíveis.

![Cena do jogo](preview-scene.png)

---

## ▶ Como rodar

### Versão de desenvolvimento (multi-arquivo)

Os módulos são ES modules e os dados são carregados por `fetch`, então a versão modular precisa de um servidor local:

```bash
cd after-hours
python3 -m http.server 8000     # ou: npm run dev
# abra http://localhost:8000
```

> Abrir `index.html` com duplo clique (`file://`) **não** funciona nesta versão: o navegador bloqueia `fetch` de JSON e módulos em `file://`. Para jogar sem servidor, use o arquivo único.

### Versão distribuível (arquivo único)

```bash
node build.js          # gera after-hours.html (~2,3 MB, tudo embutido, sem a trilha completa)
```

Abra **`after-hours.html`** com duplo clique — CSS, módulos, JSON e assets (PNG/WAV em data URI) vão todos dentro do arquivo. Funciona offline, em qualquer navegador moderno, inclusive `file://`. É a **edição leve**: a música é a trilha lo-fi sintetizada em tempo real.

### Edição completa (com trilha sonora)

A versão multi-arquivos (a de desenvolvimento, servida por `python3 -m http.server`) é a **edição completa**: além de tudo, traz a **trilha sonora original** em `assets/audio/music/` — 5 faixas de 90 s (menu, café, tema da Cinthya, tema da Mochi e noite bônus/final), geradas por síntese procedural com `node tools/gen-soundtrack.js` em WAV e convertidas para OGG Vorbis (q6) no pacote distribuído — a trilha cai de ~76 MB para ~12 MB sem perda audível relevante, e o pacote completo fica em ~15 MB. O jogo toca a faixa certa por contexto, com crossfade e carregamento sob demanda; se o .ogg faltar tenta o .wav, e se os dois faltarem volta sozinho para a trilha procedural.

---

## 🗂 Estrutura

```
after-hours/
├── index.html                 shell fino: marcação + <link> de CSS + <script type="module">
├── package.json               scripts (dev, build, assets, preview, test)
│
├── css/                       folhas separadas por responsabilidade
│   ├── base.css               reset, variáveis, tipografia, botões, tela de carregamento
│   ├── layout.css             palco, overlays, título, cartão de noite, tela final
│   ├── hud.css                barra superior e pílulas de status
│   ├── dialogue.css           caixa de fala, nome, escolhas
│   ├── drinks.css             overlay de preparo, etapas, zona de temperatura, resumo
│   ├── panels.css             modais: cadernos, notas, estoque, ajustes
│   └── themes.css             variantes visuais e responsividade
│
├── js/                        ES modules por sistema
│   ├── main.js                entrada: carrega dados/assets, aplica textos, chama boot()
│   ├── engine.js              orquestrador: máquina de estados, bindUI, menu
│   ├── core/
│   │   ├── state.js           store mutável + freshState() (estado serializável)
│   │   └── utils.js           DOM, texto, ícones, helpers
│   ├── data/loader.js         lê os JSON, compila as condições ($expr) e monta a fachada D
│   ├── systems/
│   │   ├── nights.js          fluxo das noites, cartões, resumos, bônus, Novo Jogo+
│   │   ├── dialogue.js        execução do roteiro: falas, digitação, escolhas, efeitos
│   │   ├── characters.js      afinidade (com o fator de NG+), nomes, segredos
│   │   ├── drinks.js          preparo: base → ingredientes → ponto, avaliação
│   │   ├── inventory.js       despensa, reabastecimento, lista para a UI
│   │   ├── events.js          eventos de madrugada (cenas condicionais por dados)
│   │   ├── endings.js         avaliação e apresentação dos finais
│   │   ├── save.js            localStorage + fallback em memória, migração de saves
│   │   └── audio.js           trilha lo-fi procedural + WAVs de efeito/ambiência
│   ├── render/
│   │   ├── art.js             compositor: fundo + personagens + frente + chuva + relógio
│   │   └── stage.js           canvas, loop de render, relâmpagos
│   └── ui/
│       ├── hud.js             HUD, toasts, botões de música
│       ├── screens.js         tela inicial, novo jogo, continuar, restauração
│       └── panels.js          modais (cadernos, notas, estoque, ajustes, tutorial)
│
├── data/                      TODO o conteúdo — nada de história no código
│   ├── characters.json        elenco (nomes, papéis, cores) e segredos
│   ├── ingredients.json       bases, ingredientes, estoque inicial e tetos
│   ├── recipes.json           20 receitas (12 normais + 8 secretas)
│   ├── notes.json             notas do Sr. Aldo
│   ├── nights.json            as 9 noites (cenas, falas, escolhas, preparos)
│   ├── bonus-night.json       a noite bônus + desfecho próprio
│   ├── events.json            65 eventos de madrugada condicionais
│   ├── endings.json           11 finais (prioridade + condição + corpo)
│   └── ui.json                textos de interface (título, tutorial, menus)
│
├── assets/                    arte e áudio como arquivos
│   ├── art/backgrounds/       cenários 480×270 em camadas (fundo + frente) + decoração
│   ├── art/sprites/<char>/    81 sprites (9 personagens × 9 expressões) + meta.json
│   ├── art/ui/portraits/      retratos do caderno
│   ├── art/items/             ícones 16×16 de bases e ingredientes
│   └── audio/                 15 WAV: efeitos e ambiências (chuva, sala com vinil)
│       └── music/             trilha da edição completa: 5 faixas OGG de 90 s (WAV gerados por tools/gen-soundtrack.js)
│
├── tools/
│   ├── art-source.js          renderizador procedural usado para *assar* os assets
│   ├── gen-assets.js          gera PNGs (cenários, sprites, retratos, ícones) e WAVs
│   ├── gen-soundtrack.js      gera a trilha original da edição completa (5 faixas WAV)
│   ├── render-preview.js      compõe as prévias de divulgação a partir dos assets
│   ├── export-data.js         (migração) conteúdo legado → data/*.json
│   └── split-engine.js        (migração) engine monolítico → js/**/*.js
│                              (os dois leem a versão anterior em ../after-hours-legacy, mantida como histórico)
│
├── build.js                   empacotador do arquivo único
├── test/                      suíte automatizada (Node + jsdom + node-canvas)
└── preview-*.png              imagens geradas com os assets reais
```

---

## 🧠 Como o conteúdo é descrito (data/*.json)

Cada noite é uma lista de cenas; cada cena é uma lista de passos:

```json
{
  "id": "n2_ng",
  "when": { "$expr": "ngplus" },
  "time": "01:00",
  "cast": [{ "id": "lina", "expr": "encabulado", "pos": "center" }],
  "flow": [
    { "type": "lines", "lines": [
      { "w": "narrador", "t": "O envelope está debaixo do açucareiro, como sempre." },
      { "w": "lina", "e": "triste", "t": "Eu ia te mostrar isso." }
    ]},
    { "type": "choice", "options": [
      { "t": "Contar a verdade", "fx": { "lina": 2 }, "flag": "ng_verdade", "say": [ ... ] }
    ]},
    { "type": "prep", "order": { "base": "cha", "wants": ["mel"], "avoid": ["limao"] } }
  ]
}
```

Como JSON não guarda funções, as condições são **expressões em texto** (`$expr`) compiladas no carregamento por `js/data/loader.js`. O escopo da expressão enxerga os campos do estado (`flags`, `rel`, `ngplus`, `recipes`, `notes`…) e os helpers `H`:

| helper | o que faz |
|---|---|
| `H.rel(S,'lina')` | confiança com um cliente |
| `H.total(S)` | soma da confiança dos oito clientes |
| `H.secretsOf(S)` / `H.secretTotal(S)` | segredos descobertos |
| `H.secretRecipes(S)` | receitas secretas já preparadas |
| `H.allNotes(S)` | notas do Aldo encontradas |

Exemplos reais das condições do jogo:

```
"ngplus && flags.ng_final && H.total(S)>=40"
"H.total(S)>=72 && H.secretRecipes(S)>=3 && H.secretTotal(S)>=5"
"flags.rafa_ice"
```

Isso mantém o motor **livre de história**: trocar diálogo, adicionar uma noite ou criar um final novo é editar JSON.

### Volume de conteúdo

| | falas | opções de escolha | preparos |
|---|---|---|---|
| 9 noites (26 cenas) | 186 | 87 | 18 |
| noite bônus (4 cenas) | 27 | 12 | 4 |
| 65 eventos de madrugada | 121 | 60 | — |
| **total** | **334** | **159** | **22** |

Além das 20 cenas das noites, há **cenas condicionais** que só aparecem conforme o que você fez (as mãos do Rafa, o Ícaro aberto, a conta do Aldo) e **cenas exclusivas de NG+**.

### Eventos de madrugada

`data/events.json` descreve cenas curtas que entram na noite quando as condições batem (`night`, `mode`, `ngplus`, `when`). São 65 no total — a goteira do teto, a troca de plantão do Theo, o palco improvisado da Nina, o gato das cinco, o brinde da festa, o bilhete extra de NG+ e a ligação da Tereza na noite bônus, entre outros. O sorteio acontece uma vez por noite e fica salvo em `S.nightEvents`, então o índice das cenas continua estável depois de salvar e continuar. Cada evento dispara **uma única vez** por partida e rende afinidade só se você se envolver — a opção passiva não dá nada.

---

## 🎨 Arte e áudio como assets

Os assets são **arquivos de verdade**, versionados em `assets/`, e o runtime só compõe (nada de desenhar o cenário em código durante o jogo):

```bash
node tools/gen-assets.js          # regenera tudo (PNGs + WAVs)
node tools/gen-assets.js --only=art
node tools/render-preview.js      # refaz as prévias com os assets atuais
```

- **Cenários em camadas:** `night.png` (parede, janela, letreiro, lousa, relógio, lâmpadas) + `night-frente.png` (balcão, gato, xícaras) — por isso os personagens ficam **atrás** do balcão. Variantes: `dawn`, `blackout`, `party`, `title`.
- **Sprites:** 9 personagens × 9 expressões, recortados automaticamente com âncora dos pés em `sprites/meta.json`.
- **Itens:** 18 ícones 16×16 usados no preparo, no estoque e no caderno.
- **Áudio:** 15 WAV (efeitos de clique, xícara, líquido, vapor, sino, trovão, acerto, erro, página, coração e as ambiências de chuva e de sala com vinil).
- **Trilha sonora (edição completa):** 5 faixas originais de 90 s em OGG Vorbis em `assets/audio/music/` (geradas em WAV estéreo 44,1 kHz/16-bit e convertidas) (menu, café, Cinthya, Mochi, bônus/final), compostas e sintetizadas por código em `tools/gen-soundtrack.js` (Rhodes, piano, caixinha de música, cordas, baixo, vassourinha, chuva e vinil). Na edição completa o jogo toca a faixa do contexto com crossfade; na **edição leve** (arquivo único) as faixas não são embutidas e vale a trilha lo-fi sintetizada em tempo real pelo sequenciador em `js/systems/audio.js`, que também é o plano B se os arquivos da trilha faltarem.

O build converte cada asset em data URI (`window.__AH_ASSETS__`), exceto a trilha de `assets/audio/music/`, então o arquivo único continua leve e funcionando offline.

---

## 🎮 O jogo

### Controles

| Ação | Como |
|---|---|
| Avançar diálogo | clique na caixa, `Espaço` ou `Enter` (clique completa a digitação) |
| Escolher resposta | clique na opção — cada fala mexe na confiança e nos segredos |
| Preparar bebida | base → ingredientes → `Parar aqui!` na zona verde → `Servir` |
| Cadernos | 📔 clientes · 📖 receitas · 📝 notas do Aldo · 🧺 estoque |
| Música / menu | 🎵 / ☰ no HUD |
| Noite bônus | botão ★ na tela inicial ou na tela de final |
| Novo Jogo+ | botão ↻ na tela de final |

### Os oito clientes

| Cliente | Quem é | O segredo |
|---|---|---|
| **Lina Vasques**, 27 | quadrinista insone | terminou uma HQ autobiográfica e tem medo de mostrar |
| **Theo Amaral**, 41 | enfermeiro de UTI | perdeu uma paciente enquanto preenchia um formulário |
| **Nina Okada**, 20 | violoncelista | pânico de palco antes do teste da orquestra |
| **Rafa Duarte**, 33 | motorista de app, ex-boxeador | voltou a lutar clandestino para pagar o tratamento da filha |
| **Dona Cida**, 72 | florista | vai fechar a floricultura de 52 anos |
| **Ícaro Menezes**, 55 | ex-professor de música | dorme na rodoviária e é o antigo professor de Nina |
| **Cinthya Ravel** | poeta gótica | os poemas anônimos que aparecem no café são dela |
| **Mochi** | entregadora de madrugada | carrega uma carta que nunca conseguiu entregar |

E **Sr. Aldo**, o dono que nunca aparece — só deixa bilhetes.

### As noites

| Noite | Evento |
|---|---|
| 1 | abertura, Lina e Theo, tutorial · **cena nova** (o pão de amanhã) |
| 2 | Nina e Rafa · **cena extra de NG+** (o envelope) |
| 3 | **Apagão**: tempestade, velas e a zona de preparo **encolhe** · **cena nova** (Ícaro e Nina no escuro) |
| 4 | confronto Theo/Rafa, reencontro Ícaro/Nina · **cena condicional** (mãos do Rafa) |
| 5 | os segredos mais pesados · **cena extra de NG+** (a pasta da Lina) · **cena condicional** (Ícaro) |
| 6 | **Sete Anos de Meia-Noite**: festa, os seis no palco, a receita da casa · **cena condicional** (o caderno de contas do Aldo) |
| 7 | epílogos que mudam conforme cada relação |
| 8 | **Vidro Fumê**: Cinthya e Mochi entram em cena |
| 9 | **A Noite das Oito Luzes**: o desfecho dos oito clientes |
| ★ bônus | **A Noite Inteira**: 4 cenas, receita secreta própria e desfecho próprio |

### Receitas (12 normais + 8 secretas)

Café da Casa · Café com Canela · Café do Plantão · Chá da Calma · Chá de Inverno · Chocolate Abraço · Chocolate Picante · Leite de Baunilha · Rosa Negra · Quentinho de Madrugada · Vidro Fumê · Sereno
**Meia-Noite** · **Aurora** · **Chuva de Abril** · **Bilhete Sem Nome** · **Última Xícara** · **A Noite Inteira** (só na noite bônus) · **Verso Noturno** · **Estrela da Madrugada**

### Finais

1. 🌅 **Antes do Sol** — completo (confiança alta + receitas secretas)
2. 🖋 **Tinta Fresca** — Lina
3. 🩺 **Plantão Encerrado** — Theo
4. 🍽 **A Mesa de Sempre** — grupo
5. 🌫 **Amanhecer Cinza** — neutro
6. ☕ **A Última Xícara** — melancólico
7. ✉ **O Bilhete Sem Nome** — secreto (notas + receitas secretas + segredos)
8. 🪟 **Vidro Fumê** — Cinthya
9. ⭐ **Estrela da Madrugada** — Mochi
10. 💡 **Oito Luzes** — os oito clientes
11. 🌌 **A Noite que Volta** — **exclusivo do Novo Jogo+**
12. ★ **A Noite Inteira** — desfecho da noite bônus

---

## 🔁 Novo Jogo+

- Mantém **caderno de receitas, notas do Aldo, segredos e ajustes**; zera confiança, estoque e flags.
- **Afinidade ×0,6** (mínimo 1) — implementado em `js/systems/characters.js` (`aff`).
- Cenas e falas exclusivas nas noites 1, 2, 3 (evento do bilhete), 5 e 7.
- HUD mostra `♻ ciclo N` e a etiqueta **NG+**.
- O final **A Noite que Volta** é inalcançável fora do modo NG+.

---

## ✅ Testes

Requer `jsdom` e `canvas` fora do projeto (`npm i` em `/tmp` — os testes apontam para `/tmp/node_modules`). Com um servidor local em `:8000`:

```bash
./test/run-all.sh               # tudo
node test/endings.js            # dados + condições compiladas + 9 finais/desfechos
node test/modules.js            # grafo de imports/exports, regras de jogo, serving da versão modular
node test/dev-modules.js        # roda a versão multi-arquivo (ES modules) num DOM do jsdom
node test/assets.js             # integridade dos assets (PNG/WAV, âncoras, orçamento)
node test/playthrough.js care 3 # joga as 9 noites no build único (good/random/bad/care/collect/perfect)
node test/session.js            # save/continue, modais, preparo, resumo
node test/bonus.js              # noite bônus inteira
node test/ngplus.js             # Novo Jogo+, herança, afinidade 0,6, final exclusivo
node test/compat.js             # save antigo, save corrompido, retomada no bônus
```

Estado atual: **10/10 finais de história + final de NG+ + desfecho bônus** verificados, 6 estratégias jogando as 9 noites com **0 erros de JS**, noite bônus e Novo Jogo+ de ponta a ponta, eventos disparando (até 30 eventos numa partida completa), saves antigos compatíveis e o grafo de módulos validado.

---

## 🛠 Notas técnicas

- **Zero dependências em runtime.** Nenhum CDN, fonte, imagem ou áudio remoto. O único JS de terceiros é o das ferramentas de build/teste, e nem ele é necessário para jogar.
- **Estado serializável** em `store.S` (chave `afterHours_v3`): noite, cena, passo, linha, relações, flags, receitas, notas, estoque, ajustes, modo (história/bônus), ciclo de NG+, eventos e cenas vistas. Saves antigos ganham os campos novos com valor padrão.
- **Build sem bundler externo:** `build.js` percorre o grafo de imports, remove a sintaxe de módulo e concatena na ordem de dependência; CSS, JSON e assets entram inline. O log avisa se houver nome duplicado no escopo global.
- **Condições em `$expr`:** compiladas com `new Function` num escopo que combina o estado e os helpers `H` — sem `eval` de HTML, sem `innerHTML` vindo dos dados (os textos passam por `esc`).
- **Acessibilidade/robustez:** se o `localStorage` estiver bloqueado (iframe sandbox), o jogo avisa e salva em memória; se um asset faltar, o compositor ignora a camada em vez de quebrar.

---

## 📄 Originalidade

Personagens, nomes, falas, receitas, músicas, gráficos e interface são **originais**. O jogo se inspira no *gênero* visual novel de cafeteria noturna (conversas profundas, preparo de bebidas, atmosfera aconchegante), mas não usa personagens, nomes, histórias, músicas, sprites ou qualquer recurso protegido de outros jogos.


## Licença

O **código-fonte** do After Hours é open source sob a licença [MIT](LICENSE).
A **arte, a música, a história, os diálogos e os personagens** não estão cobertos
pela MIT e continuam © Gustavo Silva de Freitas, todos os direitos reservados.
