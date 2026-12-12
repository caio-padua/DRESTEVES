# Solução final proposta · STL aprimorado → cervical → dente fechado → lentes

Princípio: **IA enxerga e classifica; o código mede, transfere para os triângulos e constrói.**
Tudo roda **uma vez por exame**; o resultado fica salvo; o clique no dente é instantâneo.

```text
STL original (intacto)
   │
   ▼
E1  Aprimorar malha ............ código        → STL aprimorado + mapa "original/preenchido"
   │
   ▼
E2  Renderizar N vistas com ID .. código        → imagens + "id-buffer" (cada pixel = nº do triângulo)
   │
   ▼
E3  IA classifica cada vista .... IA (visão)    → 4 classes + FDI por pixel
   │                                             esmalte · CERVICAL · gengiva · base
   ▼
E4  Votação nos triângulos ...... código        → cada triângulo recebe a classe mais votada
   │                                             + suavização pela vizinhança da malha
   ▼
E5  Dente por dente (FDI) ....... código        → coroa + cervical de cada dente, contatos separados
   │
   ├─► E6 Dente fechado ......... código+atlas → STL do dente inteiro (visto = original, oculto = simulado)
   ├─► E7 Gengiva sem dentes .... código        → STL da gengiva com alvéolos + mm de cada buraco
   ├─► E8 Lentes 0,2/0,4/0,6 .... código        → STL por lente, cobrindo esmalte + CERVICAL
   ├─► E9 Gengivoplastia ........ código        → corte em curva de zênite por dente, em mm
   └─► E10 Modelo colorido ...... código        → GLB com BL1/BL2/A1/A2 + tom de gengiva aprovado
```

---

## E1 · Aprimorar o STL (código, sem IA)

- Soldar vértices pela posição (tolerância 0,01 mm).
- Remover triângulos duplicados, degenerados e ilhas pequenas (< 0,5% da área).
- Corrigir arestas não-manifold.
- Fechar buracos com preenchimento por "frente de avanço" + suavização da área nova.
- Suavização **Taubin** (não encolhe), 5–10 iterações, para tirar o enrugado.
- Remalhar isotrópico ~0,15 mm (triângulos regulares → normais estáveis).
- Guardar por vértice: `origem = original | preenchido`.

```ts
// src/lib/stl-enhance.ts (novo)
export type EnhancedMesh = {
  positions: Float32Array;     // mm
  index: Uint32Array;
  origin: Uint8Array;          // 0 = original do scan, 1 = preenchido
  sourceFace: Int32Array;      // triângulo original mais próximo (rastreabilidade)
};
export function enhanceScan(raw: Float32Array): EnhancedMesh;
```

Critério de aceite: 0 arestas não-manifold; buracos < 2 mm² fechados; desvio médio ao original ≤ 0,05 mm.

## E2 · Vistas com "id-buffer" (código)

- 12 câmeras: frontal, ±45°, ±90°, oclusal, e 6 vistas próximas da cervical (mais rasantes).
- Para cada vista, duas imagens no **mesmo quadro**:
  - render realista neutro (para a IA ver);
  - render onde a cor de cada pixel = número do triângulo (para voltar ao 3D).

## E3 · IA classifica (visão) — **aqui entra a definição de cervical**

Modelo sugerido: visão forte com saída de máscara (ex.: Gemini 2.5/3 Pro via Lovable AI Gateway) — pergunta 1 do arquivo 05.

Prompt (núcleo):

```text
Você recebe a imagem de um escaneamento intraoral 3D. Pinte CADA pixel com UMA cor:
- AZUL  = esmalte (coroa): branca, convexa, lisa, brilhante.
- AMARELO = CERVICAL exposta: é a RAIZ do dente que deveria estar dentro da gengiva,
  mas ficou à mostra porque a gengiva retraiu (escovação/trauma, álcool, fumo, estresse).
  Fica ENTRE o fim do esmalte e o início da gengiva. É mais estreita que a coroa,
  côncava ou com degrau, sem brilho de esmalte, e no scan costuma parecer borrada.
  Pode ter de 0 mm (sem retração) a vários mm. Se você delimitou o esmalte e a gengiva,
  o que sobra entre os dois NO DENTE é cervical.
- ROSA  = gengiva: tecido mole, margem em curva (zênite) com papilas entre os dentes.
- CINZA = base do modelo, palato, bordas cortadas.
Em seguida, escreva o número FDI dentro de cada dente.
Não redesenhe, não mova, não aumente nada. Mesmo enquadramento, mesmas bordas.
```

Saída: imagem com paleta fixa → quantizada para 4 classes; FDI por região.

## E4 · Voltar para os triângulos (código)

```ts
// src/lib/tissue-classes.ts (novo)
export const ENAMEL = 2, CERVICAL = 3, GINGIVA = 1, BASE = 4;
export function voteFaceClasses(views: Array<{ idBuffer: Uint32Array; classes: Uint8Array }>,
                                faceCount: number): Uint8Array;   // maioria ponderada pela área visível
export function smoothClasses(labels: Uint8Array, adjacency: Array<Array<number>>,
                              geometricPrior: Float32Array): Uint8Array; // grafo (min-cut/MRF)
```

- "Prior geométrico" ajuda a IA: curvatura côncava + estreitamento = provável cervical.
- Regra de ordem obrigatória por dente: **esmalte → cervical → gengiva** (nunca gengiva entre esmalte e cervical).

## E5 · Dente por dente

- Instância = esmalte + cervical conectados, com o FDI votado.
- Contato entre vizinhos: corte mínimo (min-cut) na região fundida, guiado pela linha entre os dois FDI.
- Triângulos sem dono: atribuídos ao vizinho mais próximo pela malha (não por distância reta).

## E6 · Dente inteiro fechado ("clico e sai o dente")

- Pegar o dente do atlas do **mesmo FDI** (`anatomy-v2/tooth-XX.glb`).
- Registrar no dente do paciente: alinhamento rígido (ICP) + deformação suave (ARAP/CPD) usando **esmalte + cervical** como alvo.
- União: onde o scan viu → superfície original; onde não viu (trás, contatos, raiz dentro da gengiva) → atlas deformado.
- Fechar costura e gerar sólido (reconstrução de Poisson ou união booleana).
- Saída: `dente-XX.stl` + mapa `visto/simulado`. Flash no clique = só destacar a instância já pronta.

## E7 · Gengiva sem dentes

- Remover esmalte + cervical. O contorno do buraco = **margem gengival real**.
- Medir por dente: largura mesio-distal, vestíbulo-lingual, perímetro (mm, 0,1 mm).
- Fundo do alvéolo simulado pela raiz do atlas registrada em E6.

## E8 · Lentes que cobrem a cervical

```ts
// src/lib/veneer-cervical.ts (novo) · substitui o corte de 52%
export function createVeneer(tooth: ToothInstance, profile: VeneerProfile): SolidMesh {
  // 1. área = faces ESMALTE + CERVICAL cuja normal aponta para vestibular (cos > 0,35)
  // 2. limite cervical = MARGEM GENGIVAL (fronteira CERVICAL|GINGIVA), não 52% da profundidade
  // 3. limite lateral = 0,1 mm antes da linha de contato com o vizinho
  // 4. borda incisal: envolve 0,5 mm (opção)
  // 5. espessura variável: 0 na margem → nominal no corpo (0,2 / 0,4 / 0,6) → +0,1 na incisal
  // 6. deslocar pela normal SUAVIZADA (malha aprimorada), não pela normal crua do scan
  // 7. fechar borda, validar: sólido fechado, espessura mínima, sem tocar a lente vizinha (≥ 0,05 mm)
}
```

## E9 · Gengivoplastia em curva

- Nova margem = curva por dente com zênite (ligeiramente distal nos centrais/caninos superiores) e papila preservada.
- Corte medido **ao longo do eixo do dente**, a partir da margem real (E4), não de uma altura única.

## E10 · Modelo colorido girável

- GLB com cor por vértice: classe → cor (esmalte BL1/BL2/A1/A2, cervical levemente mais amarelada, gengiva no tom aprovado).
- Troca de cor instantânea (só reatribui cores). Sem fotos.

---

## Testes de aceite (no STL do Caio)

| Etapa | Métrica | Meta |
| --- | --- | --- |
| E1 | arestas não-manifold | 0 |
| E4 | triângulos sem classe | < 1% |
| E4 | ordem esmalte→cervical→gengiva violada | 0 dentes |
| E5 | superfície sem dono | < 2% (hoje ~10%) |
| E6 | dente fechado (sólido) | 31/31 |
| E8 | lente termina na margem gengival | desvio ≤ 0,2 mm |
| E8 | lentes vizinhas se tocam | 0 |
| E9 | corte segue curva (não reta) | variação de altura do corte ≥ 0,3 mm entre zênite e papila |
| Tela | clique → dente destacado | < 100 ms |

## Custo estimado (testes, pago pelo Caio)

- 12 vistas × 1 chamada de visão por arcada ≈ 24 chamadas por exame (2 arcadas).
- Executado **uma vez**; tudo depois é cálculo local.
