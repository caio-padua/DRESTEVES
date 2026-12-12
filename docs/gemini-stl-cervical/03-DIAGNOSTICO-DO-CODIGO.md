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
