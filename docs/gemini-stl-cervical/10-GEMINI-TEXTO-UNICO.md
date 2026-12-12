# PaxMed Odonto · texto único para o Gemini (sem ZIP, sem link)

Gemini: tudo que você precisa está abaixo, em texto puro. Leia na ordem.

## Correções sobre a sua última resposta
- O código JÁ existe: src/lib/scan-restorations.ts, tooth-contact.ts, ScannedArch.tsx, RealToothViewer.tsx (código completo no fim deste texto). Critique-o linha por linha.
- Não use 'preencher a casca': o scan não tem parede interna. O volume vem do dente-modelo (atlas GLB do mesmo número FDI) ajustado ao que o scan viu. Um preenchimento convexo já achatou molar e canino e foi removido.
- Tema pastel, 62/38 e gavetas horizontais NÃO foram pedidos pelo Caio. Não proponha mudança de layout; veja o mapa real da tela (seção 07).
- Hoje tudo é cálculo geométrico no navegador; o Replit será o backend PaxMed depois.

---

# 09 · Orquestração para o ChatGPT (e outras LLMs)

**Projeto:** PaxMed Odonto · Dr. Bruno Esteves · dono: Caio Padua
**Repositório:** https://github.com/caio-padua/DRESTEVES
**Site publicado:** https://drbrunoesteves.com.br · tela: `/clinica/odontograma`
**Data:** 12/12/2026

## Pedido do Caio (palavras dele)

> "Põe um arquivo de desenvolvimento de auxílio de outras LLMs [...] você tem que sempre dar referência, falar qual que é a dor, o que é a solução."

## Papel de cada LLM

| LLM | Papel |
| --- | --- |
| ChatGPT | **Orquestrador**: lê tudo, decide a ordem, escreve as tarefas |
| Gemini | **Revisor técnico**: aponta erros de geometria e conceito |
| Lovable | **Executor** das telas e do código neste repositório |
| Replit | **Backend PaxMed** e banco de dados definitivo |

## A dor

- Escaneamento de laboratório comum, malfeito, com buracos.
- O STL é só **casca** (superfície), sem volume.
- O código só separa **dente** e **gengiva**. Não existe **cervical**.
- Resultado: lente cortada no lugar errado, gengiva torta, dente isolado oco.

## A solução (ordem obrigatória)

1. Aprimorar o STL uma vez (original intacto).
2. Classificar: esmalte · cervical · gengiva · base.
3. Preencher o volume de cada dente com o dente-modelo do mesmo número (FDI).
4. Só então cortar entre vizinhos (olhar esquerda e direita; dente terminal tem um lado só).
5. Lente = diferença entre face côncava e convexa: Resina 0,6 · Porcelana 0,4 · Ultrafina 0,2 mm.
6. A lente cobre a frente **e a cervical exposta**.
7. Gerar STL por dente, STL por lente e modelo colorido (GLB) para girar.

## Cervical (definição do Caio)

- É raiz que deveria estar dentro da gengiva.
- A gengiva subiu (mecânica, álcool, estresse) e ela ficou exposta.
- No scan aparece como faixa **heterogênea / ranhurada** onde o dente afina.
- Na imagem: cervical **acastanhada**, coroa e lente **perolizadas**.

## Onde está no código

| Assunto | Arquivo |
| --- | --- |
| Tela | `src/routes/clinica.odontograma.tsx`, `src/components/odontogram/Odontogram.tsx` |
| Arcada real (STL) | `src/components/odontogram/ScannedArch.tsx` |
| Dente isolado | `src/components/odontogram/RealToothViewer.tsx`, `src/lib/scan-crown.ts` |
| Lentes e gengiva | `src/lib/scan-restorations.ts`, `src/components/odontogram/ClinicalDesignPanels.tsx` |
| Implantes | `src/lib/implant-placement.ts`, `src/components/odontogram/Implant3D.tsx` |
| Pintura por IA | `src/components/odontogram/ArchPaint.tsx`, `src/lib/clinical-views.ts` |
| Upload de exames | `src/routes/clinica.exames.tsx`, `src/lib/exam-catalog.ts` |

## Por que o link de teste era lento

- O link de preview roda em **modo de desenvolvimento** (código sem compactar).
- O site publicado (`drbrunoesteves.com.br`) roda a versão **otimizada**.
- O STL tem mais de 100 mil triângulos e é processado no navegador: a primeira abertura leva alguns segundos mesmo publicado.

## Como testar

- O Caio entrega o link privado com o STL dele **fora do GitHub** (dado de paciente).
- Abrir **Minha arcada** → **Ver 3D**. Botão direito arrasta, rodinha aproxima, setas giram.
- Testar **Gengiva**, **Lentes**, **Colocar implante** (duplo clique no dente).

## O que pedimos ao ChatGPT

- Ler `00` a `08` desta pasta e o `docs/DOCUMENTO-MESTRE.md`.
- Escrever um plano numerado, etapa por etapa, com teste de aceite em cada uma.
- Dizer qual etapa é Lovable (tela) e qual é Replit (backend).
- Apontar riscos: preencher uma casca sem modelo achata molar e canino (já aconteceu).

---

# Conceitos-base · do zero ("voltar para trás até a definição")

## 1. O arquivo

| Termo | Definição |
| --- | --- |
| **STL** | Lista de triângulos (3 pontos x,y,z em mm cada). **Sem cor, sem nome, sem "dente" ou "gengiva".** |
| **Malha** | O conjunto desses triângulos formando uma superfície. |
| **Normal** | Seta perpendicular a cada triângulo; diz para onde a superfície "olha". |
| **Casca aberta** | O escaneamento só vê a superfície externa. Não há interior, nem raiz, nem lado de baixo. |
| **Escaneamento ruim** | Buracos, triângulos duplicados, ruído (superfície "enrugada"), pontas soltas, regiões borradas onde o aparelho não alcançou (entre dentes e na cervical). |
| **STL aprimorado** | Novo arquivo derivado: buracos fechados, ruído reduzido, triângulos regulares. O original fica intacto. |
| **GLB / 3MF** | Formatos 3D que **guardam cor**. Usados para o modelo colorido girável. |
| **FDI** | Numeração dos dentes: 11–18, 21–28 (superior), 31–38, 41–48 (inferior). |

## 2. O dente

| Parte | Definição | Como aparece no STL |
| --- | --- | --- |
| **Coroa (esmalte)** | Parte branca e brilhante, fora da gengiva. | Superfície convexa, lisa, mais larga. |
| **JAC · junção amelocementária** | Linha onde o esmalte termina e começa a raiz (cemento). | Leve "pescoço": o dente afina. |
| **Raiz** | Parte que fica dentro do osso e da gengiva. Todo dente tem. | Não aparece no STL saudável. |
| **Colo / região cervical** | O "pescoço" do dente, perto da JAC. | Faixa estreita, côncava, onde o scan costuma borrar. |
| **Faces** | Vestibular (frente), lingual/palatina (trás), mesial e distal (lados), incisal/oclusal (borda/topo). | Cada face com uma direção de normal. |
| **Contato** | Onde um dente encosta no vizinho. | Região fundida no STL: o scan não separa os dois. |

## 3. CERVICAL · definição do Caio (com o Dr. Esteves) — **a mais importante**

> "É a raiz exposta, a raiz todo dente tem. Só que a cervical […] é a raiz que está inserida dentro da gengiva internamente, porém a gengiva subiu por fatores mecânicos, álcool, estresse, ela fica exposta. Então a lente tem a função de cobrir a cervical […]. Então a lente não vai recobrir o dente somente. Vai recobrir a cervical."

Em tópicos, para a IA e para o código:

- **Normal (saudável):** a gengiva cobre a raiz. A margem gengival fica perto da JAC.
- **Recessão gengival:** a gengiva "sobe" (retrai) por escovação forte, trauma mecânico, álcool, fumo, estresse/bruxismo.
- **Cervical exposta:** a parte da **raiz** que deveria estar dentro da gengiva e agora aparece.
- **Onde fica:** entre o **fim do esmalte (JAC)** e o **início da gengiva (margem gengival atual)**.
- **Como reconhecer:**
  - mais **estreita** que a coroa (o dente "afina");
  - superfície **côncava** ou com degrau/entalhe (às vezes uma lesão em cunha);
  - **sem brilho de esmalte**, cor mais **amarelada/opaca** na foto;
  - no STL, textura diferente e mais **ruído/borrão**;
  - altura variável por dente: de 0 mm (sem recessão) a vários mm.
- **Por que importa:** a **lente deve cobrir coroa + cervical exposta**, terminando na margem gengival, não no meio do dente.
- **Regra lógica:** se a IA sabe delimitar a gengiva e sabe delimitar o esmalte, **o que sobra entre os dois é cervical**.

## 4. A gengiva

| Termo | Definição |
| --- | --- |
| **Margem gengival** | A borda da gengiva que abraça o dente. Curva, nunca reta. |
| **Zênite** | Ponto mais alto (superior) / mais baixo (inferior) da curva da margem em cada dente. |
| **Papila** | Gengiva em "triângulo" entre dois dentes. |
| **Sulco** | Pequena fenda entre gengiva e dente (sondagem mede). Não aparece no STL. |
| **Gengivoplastia** | Recortar a margem para nova forma. Segue a curva do zênite, nunca um corte reto horizontal. |
| **Gengiva sem dentes** | Gengiva com o "buraco" (alvéolo simulado) onde cada dente estava. O contorno do buraco = margem gengival + cervical. |

## 5. A lente (laminado)

| Perfil no sistema | Espessura nominal | Observação |
| --- | --- | --- |
| Resina | 0,6 mm | Mais grossa, reparável |
| Porcelana | 0,4 mm | Intermediária |
| Ultrafina | 0,2 mm | Mínima estudada (feldspática 0,2 mm) |

- Cobre a **face vestibular** do dente, **da borda incisal até a margem gengival**, incluindo a **cervical exposta**.
- **Afina** até quase zero na margem (não termina em degrau).
- Lateralmente vai até perto do **contato**, sem invadir o vizinho.
- Cada lente é uma peça **fechada** (sólido imprimível), uma ao lado da outra.

## 6. O implante

- Substitui a **raiz** dentro do osso. A coroa fica por cima, na altura da gengiva.
- Para posicionar, o sistema precisa saber **onde a raiz começa** = cervical/JAC daquele dente.

## 7. Por que isso parece "tomografia" mas não é

- Tomografia mede o interior (osso, raiz real).
- Nosso modelo: **superfície real do STL + interior e raiz simulados** a partir do atlas anatômico do mesmo número FDI.
- No teste: tratado como simulação, sem bloqueios.

---

# Diagnóstico do código atual · por que ficou torto

Arquivos completos em `codigo-atual/`.

## Erro-raiz 1 · só existem 2 classes: gengiva ou dente

`src/lib/scan-simulation.ts` · `segmentArch()`

```ts
// cada triângulo vira GINGIVA ou UNMARKED (dente). Não existe CERVICAL.
let gingiva = h > boundary;           // h = altura normalizada 0..1 ao longo da arcada
if (bitingNormal > 0.55 && h < 0.55) { gingiva = false; }
if (bitingNormal < -0.55 && h > 0.45) { gingiva = true; }
labels[f] = gingiva ? GINGIVA : UNMARKED;
```

- A fronteira (`boundary`) é buscada por setor angular, na faixa `gumLine ± 0,22` da altura, pelo maior salto do raio.
- **Problema:** a cervical exposta fica exatamente nessa faixa de transição. Ela cai **ora na gengiva, ora no dente**, de forma arbitrária.
- **Efeito na tela:** "Só gengiva" fica com bordas tortas e pedaços de dente; "Só dentes" sai com sobras de gengiva.

## Erro-raiz 2 · a lente termina num corte de 52% da profundidade, não na margem gengival

`src/lib/scan-restorations.ts` · `createVeneerMesh()`

```ts
const facialLimit = minY + (maxY - minY) * 0.52;   // 52% fixo da profundidade da coroa
if (meanY >= facialLimit) { selected.push(...) }   // seleciona por posição, não por face/normal
...
positions[(i + count) * 3] = base[i*3] + normal.x * thicknessMm; // espessura constante
```

- Seleciona triângulos pela **profundidade**, não pela **face vestibular** nem pela **cervical**.
- Espessura **constante**, sem afinar na margem.
- Normal média de uma superfície **ruidosa** amplifica as rugas do scan.
- O limite cervical da lente é herdado do erro 1.
- **Efeito:** lentes "fechadas e sem arestas" (testes passam), mas com forma errada, cortadas no meio, sem cobrir a cervical.

## Erro-raiz 3 · gengivoplastia corta em "fatia" horizontal

`src/lib/scan-restorations.ts` · `gingivaCutFaces()`

```ts
// dente mais próximo só pela distância XY ao centro do dente; uma única altura (siteZ) por dente
const intoGingiva = scan.jaw === "upper" ? z - nearest.siteZ : nearest.siteZ - z;
if (cut > 0 && intoGingiva >= -0.05 && intoGingiva <= cut) { removed.add(face); }
```

- Usa **uma altura por dente**, então o corte é uma **fatia reta**, não a curva do zênite.
- Papilas entre dentes são atribuídas ao "dente mais próximo" e cortadas de forma desigual.

## Erro-raiz 4 · dente isolado = casca aberta do scan

`src/lib/scan-crown.ts` + `src/lib/scan-surface-finish.ts`

- O dente isolado é só a parte que o scanner viu: **sem lado de trás entre dentes, sem interior**.
- `finishScanSurface` só fecha **contornos quase planos** (≤ 0,2 mm); buracos reais ficam abertos.
- Tentativa de preenchimento convexo foi **removida**: achatava molar e canino.
- Separação entre vizinhos por regras de largura/contato (`arch-teeth.ts`, `tooth-contact.ts`): ~10% da superfície superior ficou sem dono.

## Erro-raiz 5 · a IA nunca vê o 3D

`src/lib/scan-simulation.functions.ts`

```ts
model: "openai/gpt-image-2.5-sunburst",
image: [data.photo, data.segmentation],   // foto 2D + máscara 2D
```

- A IA recebe uma **foto** e devolve uma **foto pintada**. Nada volta para os triângulos.
- O prompt (`scanSimulationPrompt` em `scan-simulation-form.ts`) cita "cervical contour" **sem definir cervical**.
- A máscara enviada já carrega o erro 1 (2 classes).

## Resumo

```text
STL ruim ──► classificador 2 classes (erro 1) ──► lente 52% (erro 2)
                         │                    ──► gengiva em fatia (erro 3)
                         │                    ──► dente casca aberta (erro 4)
                         └──► máscara 2D ──► IA pinta foto (erro 5, não volta ao 3D)
```

## O que funcionou e deve ser mantido

- Exportação STL binária (`binaryStl`) e validação de arestas.
- Medidas em mm a partir dos vértices (`measureScanCrown`).
- Identificação FDI dos 31 dentes (`identifyTeeth`), como ponto de partida.
- Atlas anatômico por número FDI (`src/assets/anatomy-v2/tooth-XX.glb`).
- Navegação dos painéis, implante substituindo a raiz, tom de gengiva aprovado.

---

# Nova proposta do Caio · 12/12 20:13–20:17 (palavras dele + entendimento)

## Pedido 6 · 20:08 (palavras do Caio, trecho)
> "cervical é raiz a raiz ela está dentro da gengiva […] quando ela vai diminuindo ali […] quando fica uma ranhura estranha com não ficar homogêneo é heterogêneo heterogêneo é sinal de que ali é cervical então inclusive na imagem renderizada ele tem que deixar um pouco mais acastanhado ali pra mostrar que é cervical e o dente mais perolizado […] o padrão hoje da odontologia cobrir a cervical Então já vai dar em décimos de milímetro o dente só que ele tem que ser preenchido a lente aliás vai ter que ser preenchida"

## Pedido 7 · 20:13
> "Se você quer dar um dente preenchido a partir de um STL, você tem que andar pra trás. […] Pra ter o conceito de um foguete, você tem que ter a ideia básica, conceitual, até que uma criança aprenda."

## Pedido 8 · 20:14
> "Qual a espessura entre o côncavo e o convexo? […] Você calcula o preenchimento. E já tira a diferença do revestimento entre o côncavo e o convexo. A partir do preenchimento, você faz o corte entre um dente e o outro. Aí você vai ter o dente real, o corte simulado […] se você corta sem estar preenchido antes o dente, na hora de colocar no painelzinho […] você perde parâmetros."

## Pedido 9 · 20:17
> "Toda vez que você vai cortar, você tem que olhar o lado esquerdo e o lado direito. Se for o dente final, não tem um dos lados. Você já tem que calcular isso. Então a IA vai simular. Se o protético simula, como é que a IA que tem mais precisão não sabe simular?"

## Regras novas (consolidadas)

| # | Regra |
| --- | --- |
| R1 | Cervical = raiz exposta; sinal no STL: dente afina + superfície **heterogênea/ranhurada**. |
| R2 | Render: cervical **levemente acastanhada**; coroa/lente **perolizado padrão**. |
| R3 | Lente **cobre a cervical**, é **sólido preenchido**, medida em **décimos de mm**. |
| R4 | **Preencher primeiro, cortar depois.** Nunca cortar casca vazia. |
| R5 | Corte entre dentes olha **vizinho esquerdo e direito**. **Dente terminal** (último da arcada ou ao lado de ausência) tem **um lado livre**: a face distal é inteira simulada. |
| R6 | Resultado: **dente real (superfície vista) + corte simulado (contato/interior)**. |
| R7 | Lente: **côncavo** = face que encosta no dente; **convexo** = face externa; distância = 0,2 / 0,4 / 0,6 mm. |
| R8 | IA deve simular como um protético simula, com precisão maior. |

## O que o Lovable respondeu (honesto)
- Concorda com R1–R7.
- Ressalva: o dente natural escaneado **não tem parede côncava interna**; o STL é uma superfície só. O volume interno vem do **dente modelo do mesmo FDI** ajustado.
- Ressalva: modelo de imagem não produz milímetros; **IA enxerga e decide, cálculo mede**. Pergunta aberta aos revisores: existe IA que gere/ajuste geometria 3D com precisão de 0,1 mm?

## Pipeline atualizado (pedido: criar de uma vez)

```text
1 Aprimorar STL
2 Classificar: esmalte · cervical · gengiva · base   (IA multivista + heterogeneidade da superfície)
3 Preencher TODOS os dentes na arcada inteira        (dente modelo FDI ajustado ao visto)
4 Cortar entre vizinhos                              (olha esquerda e direita; terminal = 1 lado livre)
5 Dente isolado = real + corte simulado  → painel 2
6 Lente = côncavo (cópia do dente+cervical) / convexo (+0,2|0,4|0,6 mm), afinando na margem
7 Render: cervical acastanhada, coroa perolizada     → painel da direita
8 Exportar STL de cada dente e de cada lente; GLB colorido da arcada
```

### Regra de corte com vizinhos (proposta de código)

```ts
type Side = "mesial" | "distal";
type Neighbour = { tooth: number | null; contact: "touching" | "gap" | "none" };
// none = dente terminal ou vizinho ausente → face inteira vem do dente modelo
function cutPlan(tooth: number, present: Set<number>): Record<Side, Neighbour>;
// touching: plano/superfície de corte = mínimo de área na região fundida, entre os dois dentes CHEIOS
// gap: sem corte, faces já separadas
// cada lado recebe a forma do dente modelo do mesmo FDI onde o scan não viu
```

---

# Mapa da tela · para quem nunca viu (ChatGPT, Gemini, Replit)

**Site:** https://drbrunoesteves.com.br · **Tela:** `/clinica/odontograma` (Odontograma 3D)
Fundo azul-marinho, botões em relevo dourado/azul, textos em tópicos curtos.

## Três modos da arcada (botões no topo do painel 1)
- **Arcada básica**: arcada anatômica pronta (atlas), com raízes, nervos, implantes, "Boca aberta/fechada". Funciona bem.
- **Minha arcada** (a **real**): o STL do paciente. Botões **Ambas / Superior / Inferior** e **Encaixadas / Separadas**.
- **Simulada**: o que é gerado sobre a real (implante, lente, gengiva cortada, fotos pintadas). Ainda não existe como "arcada simulada 3D" completa: é este o trabalho.

## Layout (computador, da esquerda para a direita)

```text
┌──────────── Painel 1 · Arcada ─────────────┬── Painel 2 · Dente isolado ──┬── Painel 3 · Achados ──┐
│ [Arcada básica] [Minha arcada]              │ "2 · Identificação isolada   │ ANATOMIA EM VISTA       │
│ [Ambas][Superior][Inferior]                 │  do dente"                   │ FACE: Vestibular Mesial │
│ [Encaixadas/Separadas] [Estruturas▼]        │  visor 3D do dente           │  Distal Palatina Lingual│
│ [Implante▼][Gengiva▼][Lentes▼]              │  (coroa do STL + raiz atlas  │  Incisal Oclusal Apical │
│ [Colocar implante] (duplo clique no dente)  │   ou implante)               │ ACHADO: Dor, Abscesso,  │
│ ─ menu Gengiva ─                            │ GIRO [0°] INCLINAÇÃO [0°]    │  Fratura, Cárie, Gengiva│
│ [Arcada][Só Gengiva][Só Dentes]             │ VOLTADA [—]                  │  inflamada, Tártaro,    │
│ grade FDI 11…48 (dentes delimitados)        │ dicas: botão direito gira,   │  Canal, Coroa, Ponte,   │
│ [Propor contorno estético]                  │  rodinha aproxima, setas     │  Restauração, Extração, │
│ Meta L/C 80% · Sondagem define limite       │ [Frente] [Polpa e canais]    │  Implante, Enxerto,     │
│ [↓ Gengiva superior] [↓ Gengiva inferior]   │ [Manter fora] [Pôr implante] │  Gengivoplastia, Lente, │
│ ─ menu Lentes ─                             │                              │  Clareamento, Desgaste, │
│ Resina 0,6 · Porcelana 0,4 · Ultrafina 0,2  │                              │  Acompanhar             │
│ [Criar nos dentes visíveis]                 │                              │ ANOTAÇÃO (opcional)     │
│ tabela: dente · C×L mm · espessura · [↓STL] │                              │ MARCAÇÕES               │
│ ─ visor 3D da arcada ─                      │                              │ Avaliação por data      │
│ [Paciente][Clínica][Pintar 7 fotos]         │                              │                         │
│  (pintura paga, "Serviço pago · PaxMed")    │                              │                         │
│ Cores: BL1 BL2 A1 A2 · gengiva Rosa intenso │                              │                         │
│  / Rosa claro · Ver 3D / Ver renderizada    │                              │                         │
└─────────────────────────────────────────────┴──────────────────────────────┴─────────────────────────┘
```
Celular: os três painéis empilham (1 → 2 → 3), sem rolagem lateral.

## Comportamentos
- Clique simples no dente: seleciona e abre no painel 2. Passar o mouse: prévia.
- Painel ativo ganha moldura; setas giram só o painel ativo; sem inércia.
- "Colocar implante" ligado: 2 cliques põem, 2 cliques tiram. Tipo, material, coroa fechada/vazada.
- 7 fotos pintadas: Frente, Direita 45°, Esquerda 45°, Direita 90°, Esquerda 90°, Oclusal superior, Oclusal inferior. Salvas no exame privado.
- Preços só em `/clinica/configuracao`. Pagador: Paciente (PIX) ou Clínica (PIX/crédito). Recebedor: PaxMed Odonto.
- Exames: `/clinica/exames` (central privada; STL superior/inferior/mordidas via ZIP).

## O que está errado na tela hoje (prints em `prints/`)
- Painel 2: coroa oca ("fita branca dobrada"), buraco entre coroa e raiz/implante.
- Só Gengiva: bordas tortas, pedaços de dente.
- Lentes: cortadas a 52% da profundidade; não cobrem a cervical.
- Sem cor diferente para cervical.
- Implante possivelmente fora do eixo vestíbulo-palatino na vista oclusal (apontado pelo Gemini).

---

# Código atual (completo)

## src/lib/scan-restorations.ts
```ts
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import { GINGIVA } from "@/lib/scan-marking";
import { extractScanCrown } from "@/lib/scan-crown";
import type { JawScan } from "@/components/odontogram/real-tooth";
import type { SolidMesh } from "@/lib/tooth-reconstruction";

export type VeneerProfileId = "resina" | "porcelana" | "ultrafina";
export type VeneerProfile = { id: VeneerProfileId; label: string; thicknessMm: number; detail: string };
export type TissueView = "arcada" | "gengiva" | "dentes";
export type CrownMeasurement = { tooth: number; jaw: "upper" | "lower"; widthMm: number; heightMm: number; depthMm: number; ratioPercent: number };

/** Design profiles in millimetres; the dentist and prosthetist confirm the indication. */
export const veneerProfiles: ReadonlyArray<VeneerProfile> = [
  { id: "resina", label: "Resina", thicknessMm: 0.6, detail: "Mais volume · reparável" },
  { id: "porcelana", label: "Porcelana", thicknessMm: 0.4, detail: "Espessura intermediária" },
  { id: "ultrafina", label: "Ultrafina", thicknessMm: 0.2, detail: "Mínima espessura estudada" },
];

export function veneerProfile(id: VeneerProfileId): VeneerProfile {
  return veneerProfiles.find((profile) => profile.id === id) ?? veneerProfiles[1] ?? { id: "porcelana", label: "Porcelana", thicknessMm: 0.4, detail: "Espessura intermediária" };
}

const round = (value: number): number => Math.round(value * 10) / 10;

/**
 * Geometric aesthetic proposal for an 80% width/length ratio; probing still sets the surgical limit.
 * @param measure - Crown dimensions measured from the STL.
 * @returns Proposed marginal cut in millimetres, capped at 2 mm.
 */
export function aestheticCutMm(measure: CrownMeasurement): number {
  if (measure.tooth % 10 > 3 || measure.ratioPercent <= 85 || measure.heightMm <= 0) { return 0; }
  const targetHeight = measure.widthMm / 0.8;
  return Math.min(2, Math.max(0, Math.ceil((targetHeight - measure.heightMm) * 10) / 10));
}

/**
 * Measures the selected crown directly from its original STL vertices.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @returns Crown dimensions in millimetres, or null when absent.
 */
export function measureScanCrown(scan: JawScan, tooth: number): CrownMeasurement | null {
  const body = scan.bodies.get(tooth);
  const site = scan.seg.sites.find((entry) => entry.tooth === tooth);
  if (body === undefined || site === undefined) { return null; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, body.solid.frame);
  if (crown === null) { return null; }
  const positions = crown.geometry.getAttribute("position").array;
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i] ?? 0;
    const y = positions[i + 1] ?? 0;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  crown.geometry.dispose();
  const measuredWidth = maxX - minX;
  const widthMm = measuredWidth > 0 ? measuredWidth : site.width;
  const heightMm = crown.height;
  return {
    tooth,
    jaw: scan.jaw,
    widthMm: round(widthMm),
    heightMm: round(heightMm),
    depthMm: round(maxY - minY),
    ratioPercent: heightMm > 0 ? Math.round((widthMm / heightMm) * 100) : 0,
  };
}

type OrientedFace = { a: number; b: number; c: number };

// Keeps one edge-connected facial patch; point-only scan fragments cannot form a printable shell.
function largestFaceComponent(faces: Array<OrientedFace>): Array<OrientedFace> {
  const edgeFaces = new Map<string, Array<number>>();
  const adjacent: Array<Set<number>> = faces.map(() => new Set<number>());
  faces.forEach((face, index) => {
    const pairs = [[face.a, face.b], [face.b, face.c], [face.c, face.a]];
    for (const [a = 0, b = 0] of pairs) {
      const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
      const list = edgeFaces.get(key) ?? [];
      for (const other of list) { adjacent[index]?.add(other); adjacent[other]?.add(index); }
      list.push(index);
      edgeFaces.set(key, list);
    }
  });
  const visited = new Set<number>();
  let largest: Array<number> = [];
  for (let start = 0; start < faces.length; start += 1) {
    if (visited.has(start)) { continue; }
    const component: Array<number> = [];
    const stack = [start];
    visited.add(start);
    while (stack.length > 0) {
      const current = stack.pop();
      if (current === undefined) { continue; }
      component.push(current);
      for (const next of adjacent[current] ?? []) {
        if (!visited.has(next)) { visited.add(next); stack.push(next); }
      }
    }
    if (component.length > largest.length) { largest = component; }
  }
  return largest.flatMap((index) => {
    const face = faces[index];
    return face === undefined ? [] : [face];
  });
}

/**
 * Builds a closed veneer shell over the facial surface of the original crown.
 * Inner vertices are unchanged STL coordinates; outer vertices move only along
 * the surface normal by the chosen thickness in millimetres.
 * @param scan - Segmented patient jaw.
 * @param tooth - FDI tooth number.
 * @param thicknessMm - Outer offset in millimetres.
 * @returns Closed veneer mesh in the tooth frame, or null when unavailable.
 */
export function createVeneerMesh(scan: JawScan, tooth: number, thicknessMm: number): SolidMesh | null {
  if (!Number.isFinite(thicknessMm) || thicknessMm <= 0 || thicknessMm > 2) { return null; }
  const body = scan.bodies.get(tooth);
  if (body === undefined) { return null; }
  const crown = extractScanCrown(scan.geometry.getAttribute("position").array, scan.seg.faceTooth, tooth, body.solid.frame);
  if (crown === null) { return null; }
  const source = crown.geometry.getAttribute("position").array;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (let i = 1; i < source.length; i += 3) {
    minY = Math.min(minY, source[i] ?? 0);
    maxY = Math.max(maxY, source[i] ?? 0);
  }
  const facialLimit = minY + (maxY - minY) * 0.52;
  const selected: Array<[number, number, number]> = [];
  for (let i = 0; i < source.length; i += 9) {
    const meanY = ((source[i + 1] ?? 0) + (source[i + 4] ?? 0) + (source[i + 7] ?? 0)) / 3;
    if (meanY >= facialLimit) { selected.push([i / 3, i / 3 + 1, i / 3 + 2]); }
  }
  crown.geometry.dispose();
  if (selected.length === 0) { return null; }

  let base: Array<number> = [];
  let normalSums: Array<[number, number, number]> = [];
  const lookup = new Map<string, number>();
  const faceKeys = new Set<string>();
  let faces: Array<OrientedFace> = [];
  const indexOf = (sourceIndex: number): number => {
    const offset = sourceIndex * 3;
    const x = source[offset] ?? 0;
    const y = source[offset + 1] ?? 0;
    const z = source[offset + 2] ?? 0;
    const key = `${x.toFixed(5)}:${y.toFixed(5)}:${z.toFixed(5)}`;
    const existing = lookup.get(key);
    if (existing !== undefined) { return existing; }
    const index = base.length / 3;
    base.push(x, y, z);
    normalSums.push([0, 0, 0]);
    lookup.set(key, index);
    return index;
  };

  for (const [sa, sb, sc] of selected) {
    const a = indexOf(sa);
    const b = indexOf(sb);
    const c = indexOf(sc);
    const faceKey = [a, b, c].toSorted((left, right) => left - right).join(":");
    if (faceKeys.has(faceKey)) { continue; }
    faceKeys.add(faceKey);
    const av = new Vector3(base[a * 3] ?? 0, base[a * 3 + 1] ?? 0, base[a * 3 + 2] ?? 0);
    const bv = new Vector3(base[b * 3] ?? 0, base[b * 3 + 1] ?? 0, base[b * 3 + 2] ?? 0);
    const cv = new Vector3(base[c * 3] ?? 0, base[c * 3 + 1] ?? 0, base[c * 3 + 2] ?? 0);
    const normal = new Vector3().subVectors(bv, av).cross(new Vector3().subVectors(cv, av));
    if (normal.lengthSq() < 1e-12) { continue; }
    normal.normalize();
    const oriented = normal.y < 0 ? { a, b: c, c: b } : { a, b, c };
    if (normal.y < 0) { normal.negate(); }
    for (const index of [oriented.a, oriented.b, oriented.c]) {
      const sum = normalSums[index];
      if (sum === undefined) { continue; }
      sum[0] += normal.x;
      sum[1] += normal.y;
      sum[2] += normal.z;
    }
    faces.push(oriented);
  }
  if (faces.length === 0) { return null; }
  const surface = largestFaceComponent(faces);
  const compactBase: Array<number> = [];
  const compactNormals: Array<[number, number, number]> = [];
  const remap = new Map<number, number>();
  const compactIndex = (old: number): number => {
    const existing = remap.get(old);
    if (existing !== undefined) { return existing; }
    const next = compactBase.length / 3;
    compactBase.push(base[old * 3] ?? 0, base[old * 3 + 1] ?? 0, base[old * 3 + 2] ?? 0);
    compactNormals.push(normalSums[old] ?? [0, 1, 0]);
    remap.set(old, next);
    return next;
  };
  faces = surface.map((face) => ({ a: compactIndex(face.a), b: compactIndex(face.b), c: compactIndex(face.c) }));
  base = compactBase;
  normalSums = compactNormals;

  const count = base.length / 3;
  const positions = new Float32Array(count * 6);
  positions.set(base, 0);
  for (let i = 0; i < count; i++) {
    const sum = normalSums[i] ?? [0, 1, 0];
    const normal = new Vector3(sum[0], sum[1], sum[2]);
    if (normal.lengthSq() < 1e-12) { normal.set(0, 1, 0); } else { normal.normalize(); }
    if (normal.y < 0) { normal.negate(); }
    positions[(i + count) * 3] = (base[i * 3] ?? 0) + normal.x * thicknessMm;
    positions[(i + count) * 3 + 1] = (base[i * 3 + 1] ?? 0) + normal.y * thicknessMm;
    positions[(i + count) * 3 + 2] = (base[i * 3 + 2] ?? 0) + normal.z * thicknessMm;
  }

  const indices: Array<number> = [];
  const edges = new Map<string, { a: number; b: number; uses: number }>();
  const edge = (a: number, b: number): void => {
    const key = a < b ? `${String(a)}:${String(b)}` : `${String(b)}:${String(a)}`;
    const existing = edges.get(key);
    if (existing === undefined) { edges.set(key, { a, b, uses: 1 }); } else { existing.uses += 1; }
  };
  for (const face of faces) {
    indices.push(face.c, face.b, face.a, face.a + count, face.b + count, face.c + count);
    edge(face.a, face.b);
    edge(face.b, face.c);
    edge(face.c, face.a);
  }
  for (const entry of edges.values()) {
    if (entry.uses !== 1) { continue; }
    indices.push(entry.a, entry.b, entry.b + count, entry.a, entry.b + count, entry.a + count);
  }
  return { positions, index: Uint32Array.from(indices) };
}

export function meshGeometry(mesh: SolidMesh): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(mesh.positions, 3));
  geometry.setIndex(new BufferAttribute(mesh.index, 1));
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Original gingiva triangles, without crowns or generated tissue.
 * @param scan - Segmented patient jaw.
 * @returns Original gingiva vertices in scan millimetres.
 */
export function extractGingivaPositions(scan: JawScan): Float32Array {
  const source = scan.geometry.getAttribute("position").array;
  const output: Array<number> = [];
  for (let face = 0; face < scan.seg.labels.length; face += 1) {
    if (scan.seg.labels[face] !== GINGIVA) { continue; }
    for (let offset = 0; offset < 9; offset += 1) { output.push(source[face * 9 + offset] ?? 0); }
  }
  return Float32Array.from(output);
}

/**
 * Binary STL in millimetres, accepted by CAD and print-preparation software.
 * @param positions - Vertex coordinates in millimetres.
 * @param index - Triangle vertex indices.
 * @returns Binary STL payload.
 */
export function binaryStl(positions: ArrayLike<number>, index: ArrayLike<number>): Uint8Array<ArrayBuffer> {
  const triangles = Math.floor(index.length / 3);
  const bytes = new Uint8Array(84 + triangles * 50);
  bytes.set(new TextEncoder().encode("PaxMed Odonto · planejamento em mm"), 0);
  new DataView(bytes.buffer).setUint32(80, triangles, true);
  const view = new DataView(bytes.buffer);
  for (let triangle = 0; triangle < triangles; triangle += 1) {
    const a = (index[triangle * 3] ?? 0) * 3;
    const b = (index[triangle * 3 + 1] ?? 0) * 3;
    const c = (index[triangle * 3 + 2] ?? 0) * 3;
    const av = new Vector3(positions[a] ?? 0, positions[a + 1] ?? 0, positions[a + 2] ?? 0);
    const bv = new Vector3(positions[b] ?? 0, positions[b + 1] ?? 0, positions[b + 2] ?? 0);
    const cv = new Vector3(positions[c] ?? 0, positions[c + 1] ?? 0, positions[c + 2] ?? 0);
    const normal = new Vector3().subVectors(bv, av).cross(new Vector3().subVectors(cv, av)).normalize();
    const offset = 84 + triangle * 50;
    const values = [normal.x, normal.y, normal.z, av.x, av.y, av.z, bv.x, bv.y, bv.z, cv.x, cv.y, cv.z];
    values.forEach((value, i) => { view.setFloat32(offset + i * 4, value, true); });
  }
  return bytes;
}

export function downloadStl(fileName: string, positions: ArrayLike<number>, index: ArrayLike<number>): void {
  if (index.length < 3) { return; }
  const blob = new Blob([binaryStl(positions, index)], { type: "model/stl" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadVeneer(scan: JawScan, tooth: number, profile: VeneerProfileId): void {
  const mesh = createVeneerMesh(scan, tooth, veneerProfile(profile).thicknessMm);
  if (mesh === null) { return; }
  downloadStl(`lente-${String(tooth)}-${profile}.stl`, mesh.positions, mesh.index);
}

export function downloadGingiva(scan: JawScan): void {
  const positions = extractGingivaPositions(scan);
  const index = Uint32Array.from({ length: positions.length / 3 }, (_, i) => i);
  downloadStl(`gengiva-${scan.jaw === "upper" ? "superior" : "inferior"}.stl`, positions, index);
}

/**
 * Marginal gingiva hidden by the clinician's per-tooth cut, measured along the scan axis.
 * @param scan - Segmented patient jaw and original geometry.
 * @param cuts - Proposed cut per FDI tooth in millimetres.
 * @returns Original triangle indices hidden by the plan.
 */
export function gingivaCutFaces(scan: Pick<JawScan, "jaw" | "geometry" | "seg">, cuts: Readonly<Record<number, number>>): Set<number> {
  const removed = new Set<number>();
  const centroids = scan.geometry.getAttribute("position").array;
  for (let face = 0; face < scan.seg.labels.length; face += 1) {
    if (scan.seg.labels[face] !== GINGIVA) { continue; }
    const x = ((centroids[face * 9] ?? 0) + (centroids[face * 9 + 3] ?? 0) + (centroids[face * 9 + 6] ?? 0)) / 3;
    const y = ((centroids[face * 9 + 1] ?? 0) + (centroids[face * 9 + 4] ?? 0) + (centroids[face * 9 + 7] ?? 0)) / 3;
    const z = ((centroids[face * 9 + 2] ?? 0) + (centroids[face * 9 + 5] ?? 0) + (centroids[face * 9 + 8] ?? 0)) / 3;
    let nearest: { distance: number; tooth: number; siteZ: number } | null = null;
    for (const site of scan.seg.sites) {
      const distance = Math.hypot(x - site.position[0], y - site.position[1]);
      if (nearest === null || distance < nearest.distance) { nearest = { distance, tooth: site.tooth, siteZ: site.position[2] }; }
    }
    if (nearest === null) { continue; }
    const cut = cuts[nearest.tooth] ?? 0;
    const intoGingiva = scan.jaw === "upper" ? z - nearest.siteZ : nearest.siteZ - z;
    if (cut > 0 && intoGingiva >= -0.05 && intoGingiva <= cut) { removed.add(face); }
  }
  return removed;
}
```

## src/lib/tooth-contact.ts
```ts
export type ContactPoint = { x: number; z: number };

const BIN = 0.25;
const MIN_DEPTH = 0.6;
const MAX_DISTANCE = 3.2;

function percentile(values: Array<number>, fraction: number): number {
  if (values.length === 0) { return Number.NaN; }
  const ordered = values.toSorted((a, b) => a - b);
  return ordered[Math.min(ordered.length - 1, Math.floor(ordered.length * fraction))] ?? Number.NaN;
}

/**
 * Finds a deep incisal contact around the calculated centre of an anterior crown.
 * Posterior occlusal grooves are deliberately excluded.
 * @param points - Crown centroids in the tooth frame, with z towards the biting edge.
 * @param tooth - FDI tooth number.
 * @returns Local x of the contact, or null when the evidence is insufficient.
 */
export function anteriorContactCut(points: ReadonlyArray<ContactPoint>, tooth: number): number | null {
  const position = tooth % 10;
  if (position < 1 || position > 3 || points.length < 40) { return null; }
  const xs = points.map((point) => point.x);
  const min = Math.min(...xs);
  const max = Math.max(...xs);
  if (max - min < 4) { return null; }
  const count = Math.ceil((max - min) / BIN) + 1;
  type ProfileBucket = { x: number; values: Array<number> };
  const buckets = Array.from({ length: count }, (): ProfileBucket => ({ x: 0, values: [] }));
  buckets.forEach((bucket, index) => { bucket.x = min + index * BIN; });
  for (const point of points) {
    const index = Math.max(0, Math.min(count - 1, Math.round((point.x - min) / BIN)));
    buckets[index]?.values.push(point.z);
  }
  const profile = buckets.map((bucket) => percentile(bucket.values, 0.9));
  for (let index = 0; index < profile.length; index += 1) {
    if (Number.isFinite(profile[index])) { continue; }
    const previous = profile[index - 1];
    const next = profile[index + 1];
    let replacement = Number.NaN;
    if (Number.isFinite(previous)) { replacement = previous ?? Number.NaN; }
    else if (Number.isFinite(next)) { replacement = next ?? Number.NaN; }
    profile[index] = replacement;
  }
  let best: { x: number; depth: number } | null = null;
  for (let index = 0; index < count; index += 1) {
    const bucket = buckets[index];
    const value = profile[index];
    if (bucket === undefined || value === undefined || !Number.isFinite(value)) { continue; }
    const x = bucket.x;
    if (Math.abs(x) > MAX_DISTANCE || x < min + 1 || x > max - 1) { continue; }
    const left = profile.slice(Math.max(0, index - 5), index).filter((candidate) => Number.isFinite(candidate));
    const right = profile.slice(index + 1, Math.min(count, index + 6)).filter((candidate) => Number.isFinite(candidate));
    if (left.length === 0 || right.length === 0) { continue; }
    const depth = Math.min(Math.max(...left), Math.max(...right)) - value;
    if (depth >= MIN_DEPTH && (best === null || depth > best.depth)) { best = { x, depth }; }
  }
  if (best === null) { return null; }
  const kept = points.filter((point) => keepAnteriorSide(point.x, best.x, tooth));
  if (kept.length < points.length * 0.42 || kept.length > points.length * 0.96) { return null; }
  const keptXs = kept.map((point) => point.x);
  if (Math.max(...keptXs) - Math.min(...keptXs) < 3) { return null; }
  return best.x;
}

/** The right quadrants keep the surface before the contact; the left quadrants keep the other side.
 * @param x Local mesiodistal coordinate.
 * @param cut Contact boundary coordinate.
 * @param tooth FDI tooth number.
 * @returns Whether the point belongs to the selected tooth side.
 */
export function keepAnteriorSide(x: number, cut: number, tooth: number): boolean {
  const quadrant = Math.floor(tooth / 10);
  return quadrant === 1 || quadrant === 4 ? x <= cut : x >= cut;
}
```

## src/lib/scan-crown.ts
```ts
import { BufferAttribute, BufferGeometry } from "three";
import { toLocal } from "@/lib/tooth-reconstruction";
import type { ToothFrame } from "@/lib/tooth-reconstruction";

/** Exact crown surface copied from the original STL, expressed in the tooth's local frame. */
export type ScanCrown = {
  geometry: BufferGeometry;
  height: number;
  axis: [number, number];
};

function middle(values: Array<number>): number {
  const low = values[Math.floor(values.length * 0.05)] ?? 0;
  const high = values[Math.floor(values.length * 0.95)] ?? low;
  return (low + high) / 2;
}

/**
 * @param positions - Non-indexed STL positions, nine numbers per triangle.
 * @param faceTooth - FDI number assigned to each source triangle.
 * @param tooth - Requested FDI tooth.
 * @returns Original tooth triangles in arch coordinates, without transforms or generated vertices.
 */
export function extractArchCrownPositions(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number): Float32Array | null {
  const source: Array<number> = [];
  for (let face = 0; face < faceTooth.length; face += 1) {
    if (faceTooth[face] !== tooth) { continue; }
    for (let offset = 0; offset < 9; offset += 1) { source.push(positions[face * 9 + offset] ?? 0); }
  }
  return source.length < 9 ? null : Float32Array.from(source);
}

/**
 * Extracts only the triangles assigned to one FDI tooth. No envelope, smoothing, filling or
 * procedural vertices are applied: every output coordinate comes from the patient's STL.
 * @param positions - Non-indexed STL positions, nine numbers per triangle.
 * @param faceTooth - FDI number assigned to each source triangle.
 * @param tooth - Requested FDI tooth.
 * @param frame - Cervical frame used only to rotate and centre the original coordinates.
 * @returns The unchanged scan surface in local coordinates, or null when the tooth is absent.
 */
export function extractScanCrown(positions: ArrayLike<number>, faceTooth: Uint8Array, tooth: number, frame: ToothFrame): ScanCrown | null {
  const source = extractArchCrownPositions(positions, faceTooth, tooth);
  if (source === null) { return null; }

  const local = toLocal(source, frame);
  const heights: Array<number> = [];
  for (let index = 2; index < local.length; index += 3) { heights.push(local[index] ?? 0); }
  heights.sort((a, b) => a - b);
  const base = heights[Math.floor(heights.length * 0.02)] ?? 0;
  let height = Number.NEGATIVE_INFINITY;
  const neckX: Array<number> = [];
  const neckY: Array<number> = [];
  for (let index = 2; index < local.length; index += 3) {
    const z = (local[index] ?? 0) - base;
    local[index] = z;
    height = Math.max(height, z);
  }
  for (let index = 0; index < local.length; index += 3) {
    if ((local[index + 2] ?? 0) > height * 0.18) { continue; }
    neckX.push(local[index] ?? 0);
    neckY.push(local[index + 1] ?? 0);
  }
  neckX.sort((a, b) => a - b);
  neckY.sort((a, b) => a - b);

  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new BufferAttribute(local, 3));
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, height, axis: [middle(neckX), middle(neckY)] };
}
```

## src/lib/arch-teeth.ts
```ts
import { GINGIVA } from "@/lib/scan-marking";
import { crownSize } from "@/lib/implants";
import { anteriorContactCut, keepAnteriorSide } from "@/lib/tooth-contact";

/** Upper or lower arch of a surface scan. */
export type ArchJaw = "upper" | "lower";

/** One tooth found on the scan: FDI, cervical centre, arch angle and measured size. */
export type ArchSite = { tooth: number; position: [number, number, number]; theta: number; width: number; volume: number };

/** What one of the three checking stages did. */
export type StageReport = { name: string; detail: string };

/** Final verdict of the audit stage. */
export type ArchAudit = { score: number; approved: boolean; issues: Array<string> };

/** Result of the three-stage tooth identification. */
export type ArchTeeth = { labels: Uint8Array; faceTooth: Uint8Array; sites: Array<ArchSite>; missing: Array<number>; stages: Array<StageReport>; audit: ArchAudit };

const BINS = 720;
const CELL = 0.25;
const PRESENT = 0.25;
const LOW_VOLUME = 0.5;

// Espessura vestíbulo-lingual típica da coroa (mm) por posição FDI 1 a 8.
const BUCCOLINGUAL_UPPER = [0, 7, 6.2, 8, 9, 9, 11, 11, 10];
const BUCCOLINGUAL_LOWER = [0, 6, 6.2, 7.5, 7.7, 8.2, 10.5, 10.3, 9.8];

/**
 * Typical buccolingual crown depth.
 * @param tooth - FDI number.
 * @returns Depth in millimetres.
 */
export function buccolingual(tooth: number): number {
  const table = Math.floor(tooth / 10) <= 2 ? BUCCOLINGUAL_UPPER : BUCCOLINGUAL_LOWER;
  return table[tooth % 10] ?? 8;
}

type Walk = { boundaries: Array<number>; density: Array<number>; snapped: Array<boolean> };
type Side = { quadrant: number; dir: 1 | -1; walk: Walk };

function quadrants(jaw: ArchJaw): [number, number] {
  return jaw === "upper" ? [1, 2] : [4, 3];
}

function median(values: Array<number>): number {
  if (values.length === 0) { return 0; }
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function percentile(values: Array<number>, p: number): number {
  if (values.length === 0) { return 0; }
  const sorted = values.toSorted((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))))] ?? 0;
}

/** Arc-length coordinate of every crown face, measured along the arch from its distal end. */
type ArchLine = { faceS: Float64Array; crown: Uint8Array; density: Float64Array; notch: Float64Array; midline: number; end: number };

function archLine(centroids: Float32Array, labels: Uint8Array, center: [number, number], jaw: ArchJaw): ArchLine | null {
  const count = labels.length;
  const crown = new Uint8Array(count);
  const theta = new Float64Array(count);
  const bins = new Uint32Array(BINS);
  const radius = new Float64Array(BINS);
  let crownFaces = 0;
  for (let f = 0; f < count; f++) {
    if (labels[f] === GINGIVA) { continue; }
    const x = (centroids[f * 3] ?? 0) - center[0];
    const y = (centroids[f * 3 + 1] ?? 0) - center[1];
    const t = (Math.atan2(y, x) + Math.PI * 2) % (Math.PI * 2);
    const b = Math.min(BINS - 1, Math.floor((t / (Math.PI * 2)) * BINS));
    crown[f] = 1;
    theta[f] = t;
    bins[b] = (bins[b] ?? 0) + 1;
    radius[b] = (radius[b] ?? 0) + Math.hypot(x, y);
    crownFaces += 1;
  }
  if (crownFaces < 50) { return null; }
  // A abertura da arcada (atrás dos molares) é o maior trecho angular sem coroa.
  const floor = Math.max(1, crownFaces / BINS / 20);
  let bestStart = 0;
  let bestLength = 0;
  let runStart = -1;
  for (let i = 0; i < BINS * 2; i++) {
    const empty = (bins[i % BINS] ?? 0) <= floor;
    if (empty && runStart < 0) { runStart = i; }
    if ((!empty || i === BINS * 2 - 1) && runStart >= 0) {
      const length = i - runStart;
      if (length > bestLength && length < BINS) { bestLength = length; bestStart = runStart; }
      runStart = -1;
    }
  }
  const first = (bestStart + bestLength) % BINS;
  const anterior = (bestStart + bestLength / 2 + BINS / 2) % BINS;
  const meanRadius = new Float64Array(BINS);
  let global = 0;
  let globalCount = 0;
  for (let b = 0; b < BINS; b++) { if ((bins[b] ?? 0) > 0) { global += radius[b] ?? 0; globalCount += bins[b] ?? 0; } }
  global /= Math.max(globalCount, 1);
  for (let b = 0; b < BINS; b++) { meanRadius[b] = (bins[b] ?? 0) > floor ? (radius[b] ?? 0) / (bins[b] ?? 1) : global; }
  const step = (Math.PI * 2) / BINS;
  const cumulative = new Float64Array(BINS + 1);
  const order = new Int32Array(BINS);
  for (let k = 0; k < BINS; k++) {
    const b = (first + k) % BINS;
    order[b] = k;
    cumulative[k + 1] = (cumulative[k] ?? 0) + (meanRadius[b] ?? global) * step;
  }
  const faceS = new Float64Array(count);
  let end = 0;
  for (let f = 0; f < count; f++) {
    if (crown[f] !== 1) { continue; }
    const t = theta[f] ?? 0;
    const exact = (t / step - first + BINS) % BINS;
    const k = Math.floor(exact);
    const s = (cumulative[k] ?? 0) + ((cumulative[k + 1] ?? 0) - (cumulative[k] ?? 0)) * (exact - k);
    faceS[f] = s;
    end = Math.max(end, s);
  }
  const cells = Math.ceil(end / CELL) + 2;
  const raw = new Float64Array(cells);
  for (let f = 0; f < count; f++) {
    if (crown[f] !== 1) { continue; }
    const c = Math.floor((faceS[f] ?? 0) / CELL);
    raw[c] = (raw[c] ?? 0) + 1;
  }
  const density = new Float64Array(cells);
  for (let c = 0; c < cells; c++) {
    let sum = 0;
    for (let d = -3; d <= 3; d++) { sum += raw[Math.max(0, Math.min(cells - 1, c + d))] ?? 0; }
    density[c] = sum / 7;
  }
  // Perfil oclusal: as ameias entre dentes são entalhes (mínimos) na altura da coroa.
  const top = new Float64Array(cells).fill(Number.NEGATIVE_INFINITY);
  for (let f = 0; f < count; f++) {
    if (crown[f] !== 1) { continue; }
    const c = Math.floor((faceS[f] ?? 0) / CELL);
    const e = jaw === "upper" ? -(centroids[f * 3 + 2] ?? 0) : (centroids[f * 3 + 2] ?? 0);
    if (e > (top[c] ?? Number.NEGATIVE_INFINITY)) { top[c] = e; }
  }
  let lowest = Number.POSITIVE_INFINITY;
  for (const v of top) { if (Number.isFinite(v)) { lowest = Math.min(lowest, v); } }
  for (let c = 0; c < cells; c++) { if (!Number.isFinite(top[c] ?? Number.NaN)) { top[c] = lowest; } }
  const height = new Float64Array(cells);
  for (let c = 0; c < cells; c++) {
    const w = [top[Math.max(0, c - 1)] ?? 0, top[c] ?? 0, top[Math.min(cells - 1, c + 1)] ?? 0].toSorted((a, b) => a - b);
    height[c] = w[1] ?? 0;
  }
  const notch = new Float64Array(cells);
  const reach = Math.round(4 / CELL);
  for (let c = 0; c < cells; c++) {
    let lo = Number.POSITIVE_INFINITY;
    let hi = Number.NEGATIVE_INFINITY;
    let sum = 0;
    for (let d = -2; d <= 2; d++) { sum += height[Math.max(0, Math.min(cells - 1, c + d))] ?? 0; }
    for (let d = -reach; d <= reach; d++) {
      const v = height[Math.max(0, Math.min(cells - 1, c + d))] ?? 0;
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    notch[c] = Math.max(0, Math.min(1, (sum / 5 - lo) / (hi - lo + 0.3)));
  }
  const ak = order[Math.floor(anterior)] ?? 0;
  return { faceS, crown, density, notch, midline: cumulative[ak] ?? end / 2, end };
}

function densityAt(line: ArchLine, s: number): number {
  return line.density[Math.max(0, Math.min(line.density.length - 1, Math.floor(s / CELL)))] ?? 0;
}

function meanDensity(line: ArchLine, a: number, b: number): number {
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  let sum = 0;
  let n = 0;
  for (let s = lo; s < hi; s += CELL) { sum += densityAt(line, s); n += 1; }
  return n === 0 ? 0 : sum / n;
}

// As faces proximais (mesial e distal) ficam alinhadas ao raio: a densidade angular faz pico no limite entre dentes.
function wallCost(line: ArchLine, s: number, ref: number): number {
  const notch = line.notch[Math.max(0, Math.min(line.notch.length - 1, Math.floor(s / CELL)))] ?? 1;
  return 1.4 * notch + 0.4 * Math.max(0, 1.5 - densityAt(line, s) / Math.max(ref, 1e-6));
}

function walkSide(line: ArchLine, dir: 1 | -1, jaw: ArchJaw, scale: number, midline: number, reference: number): Walk & { cost: number } {
  // Programação dinâmica: cada limite cai num vale de densidade e cada largura fica perto da típica.
  const base = jaw === "upper" ? 10 : 40;
  const limit = dir === 1 ? line.end + 2 : -2;
  const span = Math.abs(limit - midline);
  const cells = Math.max(2, Math.ceil(span / CELL) + 1);
  const at = (c: number): number => midline + dir * c * CELL;
  const ref = Math.max(reference, 1e-6);
  const toothCells = 28;
  const tail = new Float64Array(cells + 1);
  for (let c = cells - 1; c >= 0; c--) { tail[c] = (tail[c + 1] ?? 0) + densityAt(line, at(c)); }
  let prev = new Float64Array(cells).fill(Number.POSITIVE_INFINITY);
  prev[0] = 0;
  const back: Array<Int32Array> = [];
  let bestEnd = { cost: Number.POSITIVE_INFINITY, pos: 0, cell: 0 };
  for (let pos = 1; pos <= 8; pos++) {
    const w = crownSize(base + pos).width * scale;
    const lo = Math.max(1, Math.floor((w * 0.6) / CELL));
    const hi = Math.ceil((w * 1.5) / CELL);
    const next = new Float64Array(cells).fill(Number.POSITIVE_INFINITY);
    const from = new Int32Array(cells).fill(-1);
    for (let c = 0; c < cells; c++) {
      const start = prev[c] ?? Number.POSITIVE_INFINITY;
      if (!Number.isFinite(start)) { continue; }
      for (let d = lo; d <= hi && c + d < cells; d++) {
        const rel = (d * CELL - w) / w;
        const cost = start + 8 * rel * rel + wallCost(line, at(c + d), ref);
        if (cost < (next[c + d] ?? Number.POSITIVE_INFINITY)) { next[c + d] = cost; from[c + d] = c; }
      }
    }
    back.push(from);
    if (pos >= 5) {
      for (let c = 0; c < cells; c++) {
        const v = next[c] ?? Number.POSITIVE_INFINITY;
        if (!Number.isFinite(v)) { continue; }
        const total = v + (3 * (tail[c] ?? 0)) / (ref * toothCells) + (pos === 8 ? 0.6 : 0);
        if (total < bestEnd.cost) { bestEnd = { cost: total, pos, cell: c }; }
      }
    }
    prev = next;
  }
  const cellsPath: Array<number> = [bestEnd.cell];
  for (let pos = bestEnd.pos; pos >= 1; pos--) {
    const from = back[pos - 1];
    const c = from?.[cellsPath[0] ?? 0] ?? 0;
    cellsPath.unshift(Math.max(0, c));
  }
  const boundaries = cellsPath.map((c) => at(c));
  const density: Array<number> = [];
  const snapped: Array<boolean> = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const inside = meanDensity(line, boundaries[i] ?? 0, boundaries[i + 1] ?? 0);
    density.push(inside);
    snapped.push(densityAt(line, boundaries[i + 1] ?? 0) < inside * 0.6);
  }
  return { boundaries, density, snapped, cost: bestEnd.cost };
}

function presentTeeth(sides: Array<Side>): Map<number, { side: Side; index: number }> {
  const reference = median(sides.flatMap((s) => s.walk.density.slice(0, 7)).filter((d) => d > 0));
  const out = new Map<number, { side: Side; index: number }>();
  for (const side of sides) {
    side.walk.density.forEach((d, index) => {
      const pos = index + 1;
      const threshold = pos === 8 ? reference * 0.45 : reference * PRESENT;
      if (d >= threshold && reference > 0) { out.set(side.quadrant * 10 + pos, { side, index }); }
    });
  }
  return out;
}

/**
 * Identifies every tooth on a segmented arch scan in three stages: a proposal from the gaps
 * between crowns, a validation that rescales tooth widths to the measured arch and corrects the
 * boundaries, and an audit that scores the result.
 * @param centroids - xyz per triangle, in scan millimetres.
 * @param labels - Gingiva or crown per triangle.
 * @param jaw - Upper or lower scan.
 * @param center - Arch centre in the occlusal plane.
 * @returns FDI per triangle, tooth sites, missing teeth and the stage reports.
 */
export function identifyTeeth(centroids: Float32Array, labels: Uint8Array, jaw: ArchJaw, center: [number, number]): ArchTeeth {
  const faceTooth = new Uint8Array(labels.length);
  const line = archLine(centroids, labels, center, jaw);
  if (line === null) {
    return { labels, faceTooth, sites: [], missing: [], stages: [{ name: "Proposta", detail: "Sem coroas suficientes" }], audit: { score: 0, approved: false, issues: ["Escaneamento sem dentes reconhecíveis"] } };
  }
  const [qa, qb] = quadrants(jaw);
  const reference = median(Array.from(line.density).filter((d) => d > 0)) * 1.1;
  const run = (scale: number): { sides: Array<Side>; cost: number } => {
    let best: { sides: Array<Side>; cost: number } | null = null;
    for (let m = line.midline - 4; m <= line.midline + 4; m += CELL) {
      const a = walkSide(line, -1, jaw, scale, m, reference);
      const b = walkSide(line, 1, jaw, scale, m, reference);
      const cost = a.cost + b.cost + wallCost(line, m, reference);
      if (best === null || cost < best.cost) { best = { sides: [{ quadrant: qa, dir: -1, walk: a }, { quadrant: qb, dir: 1, walk: b }], cost }; }
    }
    return best ?? { sides: [], cost: Number.POSITIVE_INFINITY };
  };
  const first = run(1).sides;
  const firstPresent = presentTeeth(first);
  let scale = 1;
  let chosen = run(1);
  for (const k of [0.86, 0.92, 0.97, 1.03, 1.08, 1.14]) {
    const trial = run(k);
    if (trial.cost < chosen.cost) { chosen = trial; scale = k; }
  }
  const sides = chosen.sides;
  const present = presentTeeth(sides);
  let moved = 0;
  for (const side of sides) {
    const before = first.find((s) => s.quadrant === side.quadrant)?.walk.boundaries ?? [];
    moved += side.walk.boundaries.filter((b, i) => Math.abs(b - (before[i] ?? b)) > 0.5).length;
  }

  const faces = new Map<number, Array<number>>();
  let crownTotal = 0;
  let unassigned = 0;
  for (let f = 0; f < labels.length; f++) {
    if (line.crown[f] !== 1) { continue; }
    crownTotal += 1;
    const s = line.faceS[f] ?? 0;
    const side = s < (sides[0]?.walk.boundaries[0] ?? line.midline) ? sides[0] : sides[1];
    let tooth = 0;
    if (side !== undefined) {
      const bs = side.walk.boundaries;
      for (let i = 0; i < bs.length - 1; i++) {
        const lo = Math.min(bs[i] ?? 0, bs[i + 1] ?? 0);
        const hi = Math.max(bs[i] ?? 0, bs[i + 1] ?? 0);
        if (s >= lo && s < hi) { tooth = side.quadrant * 10 + i + 1; break; }
      }
    }
    if (tooth === 0 || !present.has(tooth)) { unassigned += 1; continue; }
    faceTooth[f] = tooth;
    const list = faces.get(tooth) ?? [];
    list.push(f);
    faces.set(tooth, list);
  }

  // Palato e mucosa lingual entram no recorte angular: corta tudo além da espessura da coroa.
  const refined = Uint8Array.from(labels);
  for (const [tooth, list] of faces) {
    const rho = list.map((f) => Math.hypot((centroids[f * 3] ?? 0) - center[0], (centroids[f * 3 + 1] ?? 0) - center[1]));
    const buccal = percentile(rho, 0.97);
    const inner = buccal - buccolingual(tooth) * 1.12;
    const kept = list.filter((_, i) => (rho[i] ?? 0) >= inner);
    for (let i = 0; i < list.length; i++) {
      if ((rho[i] ?? 0) < inner) { const f = list[i] ?? 0; faceTooth[f] = 0; refined[f] = GINGIVA; }
    }
    faces.set(tooth, kept);
  }
  // Volume relativo: altura medida da coroa contra a altura típica, comparada à mediana do paciente.
  const elevation = (f: number): number => (jaw === "upper" ? -(centroids[f * 3 + 2] ?? 0) : (centroids[f * 3 + 2] ?? 0));
  const heightRatio = new Map<number, number>();
  for (const [tooth, list] of faces) {
    const e = list.map((f) => elevation(f));
    heightRatio.set(tooth, (percentile(e, 0.97) - percentile(e, 0.03)) / crownSize(tooth).height);
  }
  const volumeRef = median([...heightRatio.values()]);
  const sites: Array<ArchSite> = [];
  for (const [tooth, list] of [...faces].toSorted((a, b) => a[0] - b[0])) {
    let x = 0;
    let y = 0;
    const zs: Array<number> = [];
    for (const f of list) { x += centroids[f * 3] ?? 0; y += centroids[f * 3 + 1] ?? 0; zs.push(centroids[f * 3 + 2] ?? 0); }
    x /= list.length;
    y /= list.length;
    const entry = present.get(tooth);
    const bs = entry?.side.walk.boundaries ?? [];
    const width = Math.abs((bs[(entry?.index ?? 0) + 1] ?? 0) - (bs[entry?.index ?? 0] ?? 0));
    sites.push({
      tooth,
      position: [x, y, percentile(zs, jaw === "upper" ? 0.92 : 0.08)],
      theta: Math.atan2(y - center[1], x - center[0]),
      width,
      volume: volumeRef === 0 ? 0 : (heightRatio.get(tooth) ?? 0) / volumeRef,
    });
  }
  // Nos anteriores, um rebaixo incisal profundo fecha o contato sem impor largura ao paciente.
  let contactCuts = 0;
  let widthCuts = 0;
  for (const site of sites) {
    const local = (faces.get(site.tooth) ?? []).map((face) => {
      const dx = (centroids[face * 3] ?? 0) - site.position[0];
      const dy = (centroids[face * 3 + 1] ?? 0) - site.position[1];
      const dz = (centroids[face * 3 + 2] ?? 0) - site.position[2];
      const sine = Math.sin(site.theta);
      const cosine = Math.cos(site.theta);
      return {
        face,
        x: jaw === "upper" ? -dx * sine + dy * cosine : dx * sine - dy * cosine,
        z: jaw === "upper" ? -dz : dz,
      };
    });
    const cut = anteriorContactCut(local, site.tooth);
    let rejected = cut === null ? [] : local.filter((point) => !keepAnteriorSide(point.x, cut, site.tooth));
    if (cut === null && site.width > 0) {
      const xs = local.map((point) => point.x);
      const measuredSpan = Math.max(...xs) - Math.min(...xs);
      if (measuredSpan > site.width * 1.12) {
        const half = site.width / 2;
        const outside = local.filter((point) => Math.abs(point.x) > half);
        if (outside.length <= local.length * 0.45) { rejected = outside; }
      }
    }
    if (rejected.length === 0) { continue; }
    for (const point of rejected) { faceTooth[point.face] = 0; }
    unassigned += rejected.length;
    if (cut === null) { widthCuts += 1; } else { contactCuts += 1; }
  }

  const expected = [qa, qb].flatMap((q) => [1, 2, 3, 4, 5, 6, 7].map((p) => q * 10 + p));
  const missing = expected.filter((t) => !faces.has(t));

  const issues: Array<string> = [];
  const countA = sites.filter((s) => Math.floor(s.tooth / 10) === qa).length;
  const countB = sites.filter((s) => Math.floor(s.tooth / 10) === qb).length;
  if (missing.length > 0) { issues.push(`Ausentes · ${missing.join(" · ")}`); }
  const low = sites.flatMap((s) => (s.volume < LOW_VOLUME ? [s.tooth] : []));
  if (low.length > 0) { issues.push(`Volume reduzido · ${low.join(" · ")}`); }
  const odd = sites.flatMap((s) => (Math.abs(s.width / (crownSize(s.tooth).width * scale) - 1) > 0.35 ? [s.tooth] : []));
  if (odd.length > 0) { issues.push(`Largura fora do padrão · ${odd.join(" · ")}`); }
  const loose = crownTotal === 0 ? 0 : unassigned / crownTotal;
  if (loose > 0.08) { issues.push(`Superfície sem dono · ${String(Math.round(loose * 100))}%`); }
  const score = Math.max(0, Math.round(100 - missing.length * 2 - low.length * 3 - odd.length * 6 - Math.max(0, loose - 0.03) * 200 - Math.abs(countA - countB) * 2));
  const approved = score >= 70 && loose <= 0.12;
  return {
    labels: refined,
    faceTooth,
    sites,
    missing,
    stages: [
      { name: "Proposta", detail: `${String(firstPresent.size)} dentes pelos vãos entre coroas` },
      { name: "Validação", detail: `Escala ${scale.toFixed(2)} · ${String(moved)} limites corrigidos · ${String(contactCuts)} contatos · ${String(widthCuts)} larguras` },
      { name: "Auditoria", detail: `${String(sites.length)} dentes · nota ${String(score)}` },
    ],
    audit: { score, approved, issues },
  };
}
```

## Pergunta final
Aponte, com número de linha, onde o código acima corta a casca antes de preencher, onde falta a classe cervical e como mudar para: aprimorar → 4 classes → dente-modelo ajustado → corte com vizinhos mesial/distal → lentes 0,6/0,4/0,2 mm cobrindo a cervical.
