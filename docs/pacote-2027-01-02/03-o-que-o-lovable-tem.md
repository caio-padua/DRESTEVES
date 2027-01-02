# O que o Lovable tem hoje — lentes, ferradura, mordida e modelos

Origem de cada afirmação: CONFERIDO (teste ou navegador), MEDIDO (na arcada do Dr. Caio), ESTIMADO (regra ou leitura não clínica), OPINIÃO.

## 1. A cadeia, do escaneamento ao resultado

```text
STL do exame
  -> arch-compiler.ts            separa e preenche cada dente (motor)
  -> painted-tissue.ts           pintura por IA salva vira marca revisada (gengiva, dente, cervical)
  -> arch-measure.ts             mede largura, altura, face e curva da arcada
  -> bite-room.ts                lê a folga vertical de cada borda até a arcada oposta
  -> lens-proposal.ts            propõe altura, largura, gengiva, espessura, borda e modelo
  -> aligned-arch.ts             leva cada peça à ferradura e à linha das bordas, em 3D
  -> ProposalResult.tsx          mostra o antes e depois na arcada escaneada
```

## 2. Função por função

| Assunto | Arquivo | Função ou valor | O que faz | Origem |
| :-- | :-- | :-- | :-- | :-- |
| Arco em ferradura | `src/lib/arch-measure.ts` | `archCurve`, `fit` | Ajusta a curva da arcada vista de cima pelos centros das coroas | CONFERIDO |
| Contenção na ferradura | `src/lib/aligned-arch.ts` | `alignArch` | Leva a face de cada peça para a curva; nenhuma lente fica fora de linha | MEDIDO: face fora da curva 0,9 → 0,3 mm |
| Linha das bordas | `src/lib/lens-proposal.ts` | `edgeLine` (interna), `proposeArch` | Par espelhado termina no mesmo nível; incisivos de baixo num plano só | MEDIDO: degrau 0,5 → 0,0 mm |
| Espessura | `src/lib/lens-proposal.ts` | `exampleSettings.minThickness` 0,3 · `maxThickness` 1,5 · `facialLimit` 1 · `prepLimit` 0,5 | Dente recuado recebe mais material; dente avançado mostra o preparo | ESTIMADO, valores de exemplo ajustáveis |
| Altura de baixo pela arcada de cima | `src/lib/lens-proposal.ts` | `guideFromUpper`, `lowerHeightPerUpperWidth` [1,06 · 1,46 · 1,47 · 1,21 · 1,14] | Altura pedida de cada dente de baixo = largura do dente de cima × fator | ESTIMADO (médias de livro) |
| Limite de encostar em cima | `src/lib/bite-room.ts` | `biteRoom` (célula 0,5 mm, quantil 0,1) | Folga vertical de cada borda até a arcada oposta | MEDIDO: 0,0 a 0,8 mm nos dentes de baixo |
| Limite de encostar em cima | `src/lib/lens-proposal.ts` | `BITE_CLEARANCE` 0,3 mm | A borda nunca sobe além da folga lida menos 0,3 mm | CONFERIDO por teste |
| Gengivoplastia por dente | `src/lib/lens-proposal.ts` | `withGumCuts`, `gumLimit` 2 | Recorte escolhido pelo dentista, mostrado na arcada escaneada | CONFERIDO por teste; botões não clicados na arcada real |
| Peça no dente | `src/lib/aligned-arch.ts` | `shellOf`, `cornerDrop` (internas) | Superfície de contato a contato, afina no colo, margem fina, lóbulos, gancho onde há folga | CONFERIDO; ainda parece placa (OPINIÃO) |
| Coroa sobre toco | `src/lib/aligned-arch.ts` | `alignArch` | O dente oposto do próprio paciente espelhado (35 = 45 espelhado) | CONFERIDO |
| Perfil do sorriso | `src/lib/lens-proposal.ts` | `profiles`, `masculineEdge` {chamfer 0,5 · lateralStep 0,5} | Homem: quinas pela metade e lateral mais perto do central | CONFERIDO por teste |
| **Modelo da lente (novo)** | `src/lib/lens-proposal.ts` | `models`, `modelEdge`, `modelOrder`, `edgeFor` | Suave 1,15 · Natural 1 · Marcante 0,75 · Oval 1,3 · Jovem 0,9 + 0,25 mm de degrau | CONFERIDO por teste e clique |
| Linha média pelo rosto | `src/lib/lens-proposal.ts`, `smile-anchors.ts` | `facialMidline`, `anchorsFromPhoto` | Pondera âncoras da foto; limite 2 mm, ajustável | ESTIMADO |
| Registro | `src/lib/lens-proposal.ts` | `lensProposalSchema`, `proposalFile` | JSON `pax-proposta-lentes/1` datado, no espaço privado do exame | CONFERIDO |
| Cervical por voto | `src/lib/cervical-vote.ts` | `voteCervical`, 0,25 mm, 96 setores | Duas fontes concordando viram referência ESTIMADA | MEDIDO: 0 de 32 dentes completos |
| Mapa do caso | `src/lib/case-map.ts` | `keepAndComplete`, `replaceAllLenses`, `assembleBridges`, `toCaseMap` | Decisão por dente, trava por peça, `pax-mapa-caso/1` | CONFERIDO |
| Registro datado | `src/lib/reconstruction-log.ts` | `ENGINE_STAMP`, `jawTrend` | Cada reconstrução gravada com data, "melhorou / piorou" | CONFERIDO |

## 3. Como o modelo da lente chega ao Resultado

```text
botão do modelo (LensProposal.tsx, data-testid model-<id>)
  -> setModel -> proposeArch(..., model)
       -> edgeFor: chanfro mesial e distal × modelEdge[model].corner
       -> lateralStep + modelEdge[model].central
  -> "Gravar proposta": campo "modelo" no pax-proposta-lentes/1
  -> ProposalResult.tsx lê o registro -> alignArch -> cornerDrop usa o chanfro na borda em 3D
```

O modelo muda quinas e degrau do lateral. Não muda medida lida. Os fatores `quina` e `central` vieram de `lib-linha-unica/proposta-de-lentes.ts` do Manager; o Oval aqui usa 1,3 em vez de 1 porque aqui não existe o campo `formato` (contorno oval do cálculo 3D do Manager). Preferência "neutro" do Manager não existe aqui.

## 4. O que ainda não presta, sem enfeite

| # | Limite | Consequência |
| :-- | :-- | :-- |
| 1 | A peça em 3D é apresentação, não malha de fabricação | Não sai STL dessa tela |
| 2 | Mordida lida só na vertical, sem excursões | Pode tocar em lateralidade |
| 3 | O `formato` (oval, quadrado, combinado) do Manager não foi trazido | Os modelos diferem só em quina e degrau |
| 4 | A anatomia da face ainda é lisa; os contornos do Estúdio de Lentes (Natural, Reta, Redonda, Ponta em `veneer-reform.ts`) não entram no Resultado | Lente com cara de placa |
| 5 | Restam manchas de cervical e gengiva vindas da pintura | Colo irregular em cima |
| 6 | Prova na boca ainda desenha arcada própria | Não segue a regra de uma arcada só |
| 7 | No Mapa do caso a decisão aparece só no bloco numerado | Não colore o dente no 3D |
| 8 | Preços, limites e padrões ficam em memória ou no navegador | Gravação por clínica espera o PaxMed |
| 9 | Fila de ordens do protético só existe no Manager | O perfil Protético aqui só filtra botões |
