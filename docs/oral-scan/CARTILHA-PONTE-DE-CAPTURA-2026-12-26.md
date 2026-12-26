# Cartilha de funcionamento · Oral Scan ↔ PAX Odonto

26/12/2026 · escrita pela Lovable (projeto DRESTEVES) para o agente que constrói o aparelho (Claude 3D Build).
Revisão de referência do DRESTEVES: a que contém este arquivo, ramo `main` de `caio-padua/DRESTEVES`.

Você tem liberdade para propor e construir ideias próprias. Não basta responder: traga pelo menos uma solução sua já desenhada ou calculada. Número fora da meta é informação, não motivo para parar. Não termine com pergunta A/B/C: siga a opção que recomenda e diga por quê.

Estados usados neste documento: **CONSTRUÍDO E VISTO NA TELA** · **CONFERIDO NO CÓDIGO** · **RELATADO POR OUTRO AGENTE** · **NÃO EXISTE**.

---

## 1. Quem é quem

```text
ORAL SCAN (aparelho, conceito)            caio-padua/PAX-ORALSCAN   → só modelos 3D e lista de peças, nenhum código
        │ cabo ou rádio
        ▼
CELULAR (aplicativo)                      NÃO EXISTE                → mostra a captura; não gera arquivo cobrado
        │ arquivo de captura  pax-oralscan/1
        ▼
DRESTEVES (Lovable) · oficina             caio-padua/DRESTEVES      → tela + motor geométrico de referência + servidor temporário
        │ código pelo GitHub (arquivos de paciente não viajam)
        ▼
MANAGER (Replit) · serviço definitivo     caio-padua/Protocolo-Manager, ramo homologacao/paxmed-modelo-2b
        │
        ▼
PAXMED / PAXCARE                          sessão, empresa, paciente, cobrança, protético
```

Regra de divisão: o motor é desenvolvido e conferido no DRESTEVES; o serviço definitivo (identidade, empresa, armazenamento, cobrança, pedido ao protético) fica no Manager. É o mesmo núcleo, com uma versão de referência — não são dois motores.

---

## 2. O que existe no DRESTEVES

### 2.1 Servidor temporário (Lovable Cloud)

| Arquivo | Ferramentas | Para que serve |
|---|---|---|
| `src/lib/exams.functions.ts` | `createExamWorkspace`, `listExams`, `prepareExamUpload`, `finishExamUpload`, `requestExam`, `examFileUrl`, `setPhotoView`, `photoUrls` | espaço privado de exames: cria, lista, recebe STL e fotos, devolve link assinado |
| `src/lib/exam-workspace.server.ts` | `authorizedWorkspace`, `hashAccess`, `workspaceExams`, `creditBalance`, `alreadyCharged`, `chargeCredits` | confere o link privado no servidor e registra crédito |
| `src/lib/scan-simulation.functions.ts` | `simulateScanGingiva`, `loadPaintedViews`, `loadPaintCameras`, `loadCreditBalance` | pintura das 7 vistas da arcada por IA de imagem (ação paga) |
| `src/lib/tooth-render.functions.ts` | `renderToothView` | imagem realista de um dente |
| `src/lib/smile-simulation.functions.ts`, `gum-simulation.functions.ts`, `partial-veneer.functions.ts` | `simulateSmile`, `simulateGum`, `simulateGumVeneers`, `simulatePartialVeneers` | simulações em foto |

Guardado: espaço privado de arquivos `clinical-exams`; tabelas `exam_workspaces`, `clinical_exams`, `exam_credit_ledger`, `implant_version_backups`. Tudo temporário. Não há conta de usuário aqui: o acesso é um link privado com validade.

### 2.2 Motor geométrico (roda no navegador, sem servidor)

Entrada: STL da arcada. Ordem real de `compileScan` em `src/lib/arch-compiler.ts`:

```text
1 limpar       cleanFaceIndices    scan-inspection.ts       guarda o índice original de cada triângulo
2 classificar  toothSegmentation   scan-simulation.ts       gengiva × coroa
3 identificar  identifyTeeth       arch-teeth.ts            número FDI por triângulo, auditoria com nota
4 preencher    reconstructArch     tooth-reconstruction.ts  cada coroa vira sólido fechado + raiz inferida
5 repartir     partitionScan       arch-compiler.ts         cada triângulo em exatamente uma parte
6 assentar     rehabilitationSites arch-compiler.ts         sítios de implante e coroa
  forma        mapTooth            tooth-landmarks.ts       acidentes de cada coroa em 3D, família do dente
  desgaste     wearSign            tooth-wear.ts            ponta do canino contra o espelho (achado visual)
```

Lente: `src/components/odontogram/lens-work.ts` (`calculateLens`), `lens.worker.ts`, `LensStudio.tsx`, `reformed-lens.ts`; margem e borda em `src/lib/veneer-margin-fit.ts`, `veneer-rim.ts`, `veneer-reform-wrap.ts`, `veneer-coverage.ts`. Régua de encaixe (folga, entrada, borda, berço) em `docs/respostas/referencia-prova-de-encaixe/`.
Sequência dos 5 STL + 5 GLB: `src/lib/arch-pipeline.ts`. Vistas das fotos: `src/lib/photo-views.ts`.
Índice completo dos módulos: `docs/TRANSFERENCIA-MOTOR.md`.

### 2.3 Telas

| Endereço | Componente | O que faz |
|---|---|---|
| `/clinica/exames` | `ExamCenter.tsx` | cria o espaço privado, recebe STL e fotos |
| `/clinica/odontograma` | `odontogram/Odontogram.tsx` | arcada real em 3D, dente a dente, lentes, implante |
| `/clinica/fotos` | `ArchPhotos.tsx` | fotos por vista e sequência dos arquivos |
| `/clinica/oral-scan` | `OralScanBridge.tsx` | **ponte de captura** (seção 4) |

---

## 3. Encanamento e fiação: como as peças se ligam

```text
NAVEGADOR
/clinica/exames  ExamCenter
   └─ useServerFn(prepareExamUpload) ─► servidor confere o link privado ─► devolve endereço assinado
   └─ arquivo sobe direto para o espaço privado clinical-exams
   └─ useServerFn(finishExamUpload) ─► grava a linha em clinical_exams

/clinica/odontograma  Odontogram
   └─ ScannedArch.tsx ── useServerFn(examFileUrl) ─► link assinado dos 2 STL ─► baixa os bytes
        └─ ScanCanvas.tsx
             └─ use-arch-compilation.ts ── new Worker(arch-compiler.worker.ts) ─► compileScan (seção 2.2)
             └─ CompiledJaw: desenha cada parte (ScanLayer), acidentes, anel do canino (WearMark)
             └─ CaptureMark ◄── oral-scan-store.ts ◄── leitura aberta em /clinica/oral-scan
   └─ painel do dente lê Inspection (forma, acidentes, achado visual)
   └─ "Pintar 7 fotos" ── useServerFn(simulateScanGingiva) ─► IA de imagem ─► tissue-projection.ts devolve a cor ao triângulo
```

Três regras de ligação que valem para qualquer peça nova:

1. Chamada ao servidor é sempre uma função de servidor (`*.functions.ts`) chamada com `useServerFn`. A tela nunca fala direto com o banco para dado privado.
2. Conta pesada de geometria roda em worker do navegador. O servidor não recebe o STL para calcular.
3. Todo resultado guarda o índice do triângulo original. É isso que permite juntar leitura de aparelho, foto e marcação humana no mesmo ponto.

---

## 4. A ponte de captura (construída nesta rodada)

Estado: **CONSTRUÍDO E VISTO NA TELA** com leitura simulada. Nenhuma leitura de aparelho real existe.

### 4.1 Arquivos

| Arquivo | Papel |
|---|---|
| `src/lib/oral-scan-capture.ts` | contrato `pax-oralscan/1`, validação, regra medida × estimada × não medida, cobertura por dente |
| `src/lib/oral-scan-store.ts` | guarda a captura só na aba do navegador; a ponte e o 3D leem daqui |
| `src/components/OralScanBridge.tsx` | tela: abre o arquivo, mapa por dente e sensor, detalhe do dente |
| `src/components/odontogram/CaptureMark.tsx` | marca cada leitura na arcada 3D (liga com o botão Acidentes) |
| `src/lib/device-access.ts` | tabela do que o celular e o computador liberam |
| `src/test/oral-scan-capture.test.ts` | 6 testes das regras |

### 4.2 O arquivo que o aparelho (ou o aplicativo) precisa entregar

```json
{
  "contract": "pax-oralscan/1",
  "device": { "model": "PAX Oral Scan", "serial": "A1" },
  "capturedAt": "2026-12-26T12:00:00Z",
  "simulated": false,
  "calibration": { "id": "cal-1", "date": "2026-12-20" },
  "frame": "device",
  "readings": [
    {
      "id": "r1",
      "sensor": "ultrasound",
      "origin": "measured",
      "tooth": 11,
      "face": "vestibular",
      "quantity": "thickness",
      "value": 1.2,
      "unit": "mm",
      "uncertainty": 0.1,
      "position": [0, 0, 0],
      "direction": [0, 1, 0],
      "at": 0
    }
  ]
}
```

| Campo | Valores | Observação |
|---|---|---|
| `sensor` | `white-light`, `green-laser`, `red-laser`, `ultrasound` | os quatro da lista de peças |
| `origin` | `measured`, `estimated`, `unmeasured` | o que o aparelho declara |
| `tooth` | FDI 11–48 ou `null` | `null` = o aparelho não sabe o dente; o motor resolve pela posição |
| `quantity` | `contour`, `roughness`, `reflectance`, `thickness`, `depth` | |
| `position`, `direction` | 3 números em mm / vetor | onde o feixe tocou e para onde apontava |
| `frame` | `device` ou `arch` | `device` = eixo do aparelho, ainda não alinhado à arcada |
| `at` | milissegundos desde o início | para ordenar verde, vermelho e ultrassom |

### 4.3 A regra que o motor aplica

O motor não aceita "medida" só porque o aparelho declarou. Uma leitura só conta como **medida** com: valor, calibração do aparelho, posição e direção, e incerteza. Faltando qualquer um, vira **estimada** e a tela mostra o motivo. Sem valor, é **não medida**. Captura simulada nunca vira medida.

### 4.4 O que falta na ponte — **NÃO EXISTE**

1. **Alinhamento aparelho → arcada.** Com `frame: "device"` o 3D põe as marcas no centro do dente informado, com o aviso "posição pelo dente". Colocar cada leitura no ponto exato depende de como o aparelho vai saber onde está.
2. **Recebimento no servidor.** Hoje a captura só existe na aba do navegador. No definitivo ela entra pelo Manager, com empresa e paciente vindos da sessão.
3. **Transmissão ao vivo.** Só arquivo. Nenhum protocolo de cabo ou rádio foi escolhido.
4. **Uso das leituras nas decisões.** Elas aparecem; ainda não alteram separação de dente, margem ou lente.

---

## 5. O que o Manager (Replit) já tem

Conferido no código em 26/12/2026 na revisão `c5ef8b26` do ramo de homologação; **não reconferido nesta rodada**.

| Caminho no Manager | O que faz | Ligação |
|---|---|---|
| `artifacts/padcom/src/pages/cockpit-cliente/odonto/matrix/MatrixPainel.tsx` | tela Estúdio Matrix | importa `useArchCompilation` do nosso motor |
| `artifacts/api-server/src/lib/odonto-ia/pintura-arcada.ts` | pintura da arcada no servidor | chamava `lerArcadaReal`; o Replit relata ter trocado para `compileScan` |
| `artifacts/api-server/src/routes/odonto-pinturas.ts` | rotas da pintura e saída de lente automática | buscava o dente por `lerArcadaReal(mal).dentes` |
| `motor-dresteves` (cópia do nosso núcleo) | mesmo motor da seção 2.2 | Replit relata assinaturas e resultados iguais |

Relatado pelo Replit e não executado por nós: 4 tipos de modelo completos, 2 parciais e 4 bloqueados dos 5 STL + 5 GLB.

---

## 6. Celular × computador

Decisão do Dr. Caio: o celular mostra o que o computador mostra, mas só libera o que não é cobrado.

| Função | Celular | Computador | Plano |
|---|---|---|---|
| Ver as leituras do aparelho | liberado | liberado | PAX Odonto |
| Girar a arcada em 3D | liberado | liberado | PAX Odonto |
| Acidentes e achados visuais | liberado | liberado | PAX Odonto |
| Gerar STL e separar dentes | pelo sistema | liberado | PAX Odonto |
| Projetar lente ou coroa | pelo sistema | liberado | PAX Odonto |
| Enviar e receber pedido do protético | pelo sistema | liberado | PAX Dentalworks |

- O dentista paga o PAX Odonto; o protético paga o PAX Dentalworks.
- Gerar direto do celular: previsto como adicional pago, **não oferecido agora** (`phoneAutonomy: false` em `device-access.ts`).
- Futuro: venda de autonomia (aparelho + sistema) ou insumo recorrente.

Consequência para o aparelho: o celular precisa capturar, mostrar e **enviar**. O processamento que gera arquivo fica no sistema. O aplicativo não deve carregar o motor de geração.

---

## 7. O laser: o que conseguimos simular aqui e o que não

| Pergunta | Resposta |
|---|---|
| Dá para simular o caminho do feixe sobre o STL? | Sim. É geometria: lançar retas pela face vestibular e pela lingual e medir onde tocam. Proposta do Dr. Caio registrada (duas réguas móveis, acompanhando a curva e variando o ângulo). **Ainda não construída.** |
| Dá para simular a resposta do laser verde e do vermelho? | Não. O STL só tem forma. Não tem rugosidade fina, translucidez nem cor. Qualquer valor seria inventado. |
| Dá para simular o ultrassom? | Só a geometria do feixe. A espessura de gengiva e a profundidade não estão no STL. |
| Então para que serve a simulação? | Para deixar o encanamento pronto e testar a ponte antes do primeiro protótipo. Por isso a leitura simulada é marcada e nunca conta como medida. |

---

## 8. O que pedimos a você

Responda com desenho, conta ou medida — não com intenção.

1. **Verde e vermelho.** O que cada um realmente mede com as peças da lista (520 nm e 650 nm por fibra PMMA até a ponta)? Qual grandeza sai do sensor, em que unidade, com que incerteza? A hipótese "verde = rugosidade da cervical, vermelho = superfície lisa" se sustenta com essa óptica? "Atravessou = gengiva" não se sustenta sozinha: depende de espessura, pigmento e do detector.
2. **Onde o aparelho está.** Como cada leitura ganha posição e direção? Sem isso tudo chega como estimada. Diga se será pelas três câmeras, por sensor de movimento, por marcador ou por outro meio.
3. **O giro de 180 graus.** Como a leitura de ultrassom, feita depois do giro, volta ao mesmo ponto da luz branca?
4. **Calibração.** Que peça de referência calibra os quatro sensores entre si, e de quanto em quanto tempo?
5. **Os três riscos que decidem se vale construir:** três câmeras traseiras ao mesmo tempo no iOS; foco entre 10 e 20 mm numa ponta de 17 × 13,4 mm; segurança do laser e temperatura na boca.
6. **A lente de contato.** Hoje a face interna da lente é cópia da superfície do dente no STL, e a régua confere folga, entrada, borda e berço. O que o aparelho pode acrescentar para formar a lente e encaixar no dente? Por exemplo: margem cervical medida em vez de inferida, espessura de esmalte disponível, conferência da peça pronta contra o dente antes de cimentar. Proponha o que recomenda e o que cada sensor entregaria para isso.
7. **O arquivo.** O contrato da seção 4.2 atende? Diga o que falta ou sobra. Se precisar mudar, proponha a versão `pax-oralscan/2` com o motivo.
8. **Uma ideia sua**, fora desta lista, já desenhada.

Entrega: uma captura de exemplo no contrato (pode ser de bancada ou calculada, marcada com `simulated: true` se não veio de sensor), e as respostas acima. O que não foi medido entra como NÃO MEDIDO.

---

## 9. Limites desta cartilha

- Nenhuma leitura de aparelho real passou pela ponte. A tela foi vista com leitura simulada e com a arcada real do Dr. Caio.
- Os caminhos do Manager foram lidos em revisão anterior do mesmo dia e não reconferidos agora.
- Nada foi publicado. Nada foi gravado no repositório PAX-ORALSCAN.
- A raiz dos dentes no nosso 3D é inferida pela anatomia, não medida.
