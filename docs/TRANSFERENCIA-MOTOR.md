# Transferência do motor · DRESTEVES → Protocolo-Manager

Revisão de referência: `e05576e871ce158f40ad874ec49e4e48b71c16c2` (ramo `main` de `caio-padua/DRESTEVES`).
Conferido em 26/12/2026: o GitHub e o projeto estão na mesma revisão. 346 testes passam, 6 pulados.

Objetivo: o Replit usa o motor que já existe aqui, na ordem em que ele roda, em vez de reescrever.

## 1. O que viaja e o que não viaja

| Parte | Onde está | Viaja pelo GitHub? |
|---|---|---|
| Código do motor (geometria, lentes, implantes) | `src/lib/`, `src/components/odontogram/` | Sim |
| Regras e catálogos (exames, vistas, preços, esteira) | `src/lib/` | Sim |
| Estrutura do banco | `drizzle/migrations/0000` a `0004` | Sim |
| Arquivos do paciente (STL, fotos) | espaço privado `clinical-exams` | Não. O Replit já tem o STL e as fotos do Dr. Caio no ambiente dele |
| Registros (exames, créditos, vistas das fotos) | tabelas `clinical_exams`, `exam_credit_ledger`, `exam_workspaces`, `implant_version_backups` | Não |
| Chave de IA de imagem | serviço da Lovable | Não. O Replit usa o provedor dele nas funções `*.functions.ts` |

## 2. A ordem real do motor

Tudo começa em `compileScan` (`src/lib/arch-compiler.ts`). A ordem abaixo é a do código, não uma descrição.

```text
STL original
  1. limpar            cleanFaceIndices           tira micro-ilhas, guarda o índice original de cada triângulo
  2. classificar       toothSegmentation          gengiva × coroa por triângulo (aceita marcação revisada)
  3. identificar       identifyTeeth              número FDI por triângulo: proposta, validação de largura, auditoria
     └ contato         anteriorContactCut         separa anteriores pelo contato incisal profundo
  4. preencher         reconstructArch            cada coroa vira sólido fechado ("gesso no molde") + raiz + polpa
  5. repartir          partitionScan              cada triângulo original em exatamente uma parte
  6. assentar          rehabilitationSites        sítios de implante e coroa
```

Depois, por dente:

| Etapa | Arquivo | Função |
|---|---|---|
| Fechar a base do dente extraído | `src/lib/basal-cap.ts` | topologia de bordas abertas |
| Moldar o dente do atlas na coroa real | `src/lib/tooth-fill.ts` | `moldToScan`, `seamToRoot` |
| Volume do sólido (prova de fechado) | `src/lib/tooth-reconstruction.ts` | `signedVolume` |
| Ilhas suspeitas | `src/lib/tooth-islands.ts` | `suspectIslands` |
| Cor da IA → triângulo | `src/lib/tissue-projection.ts` | `classifyPixel`, `addVotes`, `votesToMarks` |
| Marcação por triângulo | `src/lib/scan-marking.ts` | `paintFaces`, `exportMarking` |
| Lente: margem, borda, retorno incisal | `veneer-margin-fit.ts`, `veneer-rim.ts`, `veneer-reform-wrap.ts` | `chooseVeneerSource`, `veneerRim`, `incisalReturn` |
| Lente calculada | `src/components/odontogram/lens-work.ts` | `calculateLens` |
| Implante | `implant-fit.ts`, `implant-placement.ts`, `implant-crown-boolean.ts` | `estimateCrownAxis`, `adjustedImplantSeat` |
| Esteira 5 STL + 5 GLB | `src/lib/arch-pipeline.ts` | `archPipelineStatus` |
| Vistas das fotos | `src/lib/photo-views.ts` | `photoCoverage` |

Observação: o preenchimento (4) acontece depois da identificação (3) e antes da repartição final (5). Um dente só é válido quando o sólido fecha.

## 3. Funções de servidor

| Arquivo | Funções |
|---|---|
| `exams.functions.ts` | `createExamWorkspace`, `listExams`, `prepareExamUpload`, `finishExamUpload`, `requestExam`, `examFileUrl`, `setPhotoView`, `photoUrls` |
| `scan-simulation.functions.ts` | `simulateScanGingiva`, `loadPaintedViews`, `loadPaintCameras`, `loadCreditBalance` |
| `tooth-render.functions.ts` | `renderToothView` |
| `smile-simulation.functions.ts` | `simulateSmile` |
| `gum-simulation.functions.ts` | `simulateGum`, `simulateGumVeneers` |
| `partial-veneer.functions.ts` | `simulatePartialVeneers` |

Acesso aos exames: `src/lib/exam-workspace.server.ts` (link privado com validade, conferido no servidor). No PaxMed a identidade vem da sessão do PaxMed.

## 4. Prova de importação

Não vale relato. Valem números que só saem rodando o código.

1. `git rev-parse HEAD` no clone do DRESTEVES → `e05576e871ce158f40ad874ec49e4e48b71c16c2` ou mais novo.
2. `bun install && bun run test` → 346 passam, 6 pulados, 0 falham.
3. `git rev-parse --short=10 HEAD:<arquivo>` para:

| Arquivo | Esperado |
|---|---|
| `src/lib/arch-compiler.ts` | `3cefdcf290` |
| `src/lib/tooth-reconstruction.ts` | `d479605ea4` |
| `src/lib/arch-teeth.ts` | `fe676abd27` |
| `src/lib/tooth-fill.ts` | `352b3234d0` |
| `src/lib/tissue-projection.ts` | `15634d8d78` |

4. Rodar `compileScan` nos dois STL reais do Dr. Caio, sem reescrever, e entregar por arcada:
   - triângulos de entrada, mantidos e descartados;
   - dentes identificados (FDI), ausentes e nota da auditoria;
   - por dente: triângulos, `signedVolume` em mm³ do sólido `full`, comprimento da raiz;
   - soma dos triângulos de todas as partes = triângulos mantidos.
5. O que não rodou entra como NÃO RODOU, com o erro literal.

## 5. Limites

- Este motor foi escrito para o navegador (usa `three` e workers). No servidor do Replit, `compileScan`, `reconstructArch` e `identifyTeeth` são funções puras e rodam sem tela.
- Os números desta página vêm do código e dos testes; nenhuma arcada foi processada no ambiente do Replit.
- A raiz é inferida pela anatomia; não é medida.
