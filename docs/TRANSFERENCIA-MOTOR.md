# Transferência do motor · DRESTEVES → Protocolo-Manager

Atualização de coordenação em 26/12/2026: leia primeiro `docs/CONSOLIDACAO-BASE-MANAGER-2026-12-26.md`. As referências e contagens abaixo registram a rodada anterior. Hash bruto diferente pode refletir somente prefixos de importação; compare também o código com normalização restrita. O Replit agora relata execução local, mas esta rodada não a reexecutou.

Revisão de referência: `e05576e871ce158f40ad874ec49e4e48b71c16c2` (ramo `main` de `caio-padua/DRESTEVES`).
Conferido em 26/12/2026: o GitHub e o projeto estão na mesma revisão. 346 testes passam, 6 pulados.

Objetivo: o Replit usa o motor que já existe aqui, na ordem em que ele roda, em vez de reescrever.

## 1. O que viaja e o que não viaja

| Parte | Onde está | Viaja pelo GitHub? |
|---|---|---|
| Código do motor (geometria, lentes, implantes) | `src/lib/`, `src/components/odontogram/` | Sim |
| Regras e catálogos (exames, vistas, preços, esteira) | `src/lib/` | Sim |
| Estrutura do banco | `drizzle/migrations/` (arquivos 0000 a 0004) | Sim |
| Arquivos do paciente (STL, fotos) | espaço privado `clinical-exams` | Não. O Replit já tem o STL e as fotos do Dr. Caio no ambiente dele |
| Registros (exames, créditos, vistas das fotos) | tabelas `clinical_exams`, `exam_credit_ledger`, `exam_workspaces`, `implant_version_backups` | Não |
| Chave de IA de imagem | serviço da Lovable | Não. O Replit usa o provedor dele nas funções `*.functions.ts` |

## 2. A ordem real do motor

Tudo começa em `compileScan` (`src/lib/arch-compiler.ts`). A ordem abaixo é a do código, não uma descrição.

```text
STL original
  1. limpar        cleanFaceIndices     src/lib/scan-inspection.ts      tira micro-ilhas, guarda o índice original de cada triângulo
  2. classificar   toothSegmentation    src/lib/scan-simulation.ts      gengiva × coroa por triângulo (aceita marcação revisada)
  3. identificar   identifyTeeth        src/lib/arch-teeth.ts           número FDI por triângulo: proposta, validação de largura, auditoria
     └ contato     anteriorContactCut   src/lib/tooth-contact.ts        separa anteriores pelo contato incisal profundo
  4. preencher     reconstructArch      src/lib/tooth-reconstruction.ts cada coroa vira sólido fechado ("gesso no molde") + raiz + polpa
  5. repartir      partitionScan        src/lib/arch-compiler.ts        cada triângulo original em exatamente uma parte
  6. assentar      rehabilitationSites  src/lib/arch-compiler.ts        sítios de implante e coroa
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
2. `bun install && bun run test` → 346 passam, 6 pulados, 0 falham. Os 6 pulados precisam do arquivo do atlas indicado nas variáveis `PAXMIND_ATLAS_11` e `PAXMIND_ATLAS_DIR`; sem ele, pular é o esperado.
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
6. A conta já está pronta: `src/test/vistoria-arcada-real.test.ts` com `PAXMIND_SCAN_DIR`. O resultado esperado por arcada está em `docs/VISTORIA-BASE-2026-12-26.md`; a tabela por dente fica com a Lovable como gabarito.

## 5. Limites

- Este motor foi escrito para o navegador (usa `three` e workers). No servidor do Replit, `compileScan`, `reconstructArch` e `identifyTeeth` são funções puras e rodam sem tela.
- Em 26/12/2026 o motor rodou aqui nos dois STL reais do Dr. Caio (`docs/VISTORIA-BASE-2026-12-26.md`); no ambiente do Replit ainda não.
- A raiz é inferida pela anatomia; não é medida.

## 6. Índice completo

Gerado do próprio código na revisão de referência: 142 arquivos de `src/lib/` e `src/components/odontogram/`, sem exceção. Nenhum módulo fica fora desta lista.

| Arquivo | Linhas | Exporta |
|---|---|---|
| `src/lib/access-security.ts` | 57 | `accessProfiles`, `securityBadges` |
| `src/lib/arch-compiler.ts` | 276 | `partitionScan`, `rehabilitationSites`, `compileScan`, `inspectLabels` |
| `src/lib/arch-compiler.worker.ts` | 20 |  |
| `src/lib/arch-pipeline.ts` | 41 | `archPipeline`, `archPipelineStatus` |
| `src/lib/arch-teeth.ts` | 522 | `buccolingual`, `identifyTeeth` |
| `src/lib/arch-view-store.ts` | 51 | `saveArchViews`, `loadArchViews` |
| `src/lib/basal-cap.ts` | 601 | `closedCrown`, `closeMoldedCrown` |
| `src/lib/clinic-contact.ts` | 19 | `clinicContact`, `clinicDirections`, `clinicSocial` |
| `src/lib/clinical-views.ts` | 25 | `CLINICAL_VIEWS`, `paintKey` |
| `src/lib/clinical-workspace.ts` | 24 | `unconnectedWorkspace`, `clinicalWorkspaceKey` |
| `src/lib/control.ts` | 6 | `controlClass` |
| `src/lib/cpf.ts` | 25 | `cpfDigits`, `formatCpf`, `isValidCpf` |
| `src/lib/curved-contact.ts` | 168 | `contactBoundary` |
| `src/lib/enamel-finish.ts` | 179 | `PEARL_BASE`, `CERVICAL_TONE`, `pearlMaterial`, `toothTip`, `heightAboveOwnCervix`, `enamelColor`, `enamelCoordinates`, `paintLocalTooth` |
| `src/lib/error-capture.ts` | 81 | `describeError`, `consumeLastCapturedError` |
| `src/lib/error-page.ts` | 30 | `renderErrorPage` |
| `src/lib/evaluation.ts` | 139 | `brazilLocations`, `mediaLimit`, `mediaFieldName`, `evaluationMedia`, `mediaError`, `citiesForState`, `evaluationData` |
| `src/lib/exam-access.ts` | 27 | `useExamAccess` |
| `src/lib/exam-catalog.ts` | 83 | `examCategories`, `categorySchema`, `accessSchema`, `maxExamBytes`, `examSchema`, `classifyExam`, `validateExamFile`, `validBinaryStl`, `scanPair` |
| `src/lib/exam-credits.ts` | 10 | `CREDITS_PER_EXAM`, `examChargeLabel` |
| `src/lib/exam-workspace.server.ts` | 72 | `authorizedWorkspace`, `hashAccess`, `workspaceExams`, `creditBalance`, `alreadyCharged`, `chargeCredits` |
| `src/lib/exams.functions.ts` | 112 | `createExamWorkspace`, `listExams`, `prepareExamUpload`, `finishExamUpload`, `requestExam`, `examFileUrl`, `setPhotoView`, `photoUrls` |
| `src/lib/facial-patch.ts` | 169 | `includeEnclosed`, `facialDisk` |
| `src/lib/gum-simulation.functions.ts` | 53 | `simulateGum`, `simulateGumVeneers` |
| `src/lib/gum-simulation.ts` | 24 | `gumInput`, `gumForm`, `gumMarkPrompt`, `gumCorrectedPrompt`, `gumVeneerPrompt`, `gumVeneerForm` |
| `src/lib/implant-crown-boolean.ts` | 91 | `buildImplantCrown`, `buildImplantCrownStl` |
| `src/lib/implant-crown-frame.ts` | 50 | `buildCrownInArch` |
| `src/lib/implant-exit.ts` | 22 | `implantAxisExit` |
| `src/lib/implant-fit.ts` | 82 | `estimateCrownAxis`, `adjustedImplantSeat` |
| `src/lib/implant-geometry.ts` | 66 | `implantFixtureGeometry`, `implantCollarGeometry` |
| `src/lib/implant-placement.ts` | 267 | `implantJaw`, `extractionAfterImplant`, `implantXray`, `implantCrownOpacity`, `implantGingivaXray`, `implantConnection`, `implantSide`, `PLATFORM_BELOW_CEJ_MM`, `implantSeatFromCervical`, `implantSeatFromCrown`, `crownEmergenceRadii`, `crownEmergenceOutline`, `cervicalSeat` |
| `src/lib/implants.ts` | 102 | `implantTypes`, `implantMaterials`, `fitsTooth`, `fitsMaterial`, `recommendedImplant`, `crownSize` |
| `src/lib/instagram-results.ts` | 19 | `instagramResults` |
| `src/lib/lovable-error-reporting.ts` | 70 | `reportLovableError` |
| `src/lib/odontogram.ts` | 128 | `toothKind`, `toothFromId`, `teeth`, `normalizeAngle`, `regionAt`, `priorities`, `findingKinds`, `priorityOf`, `toothPriority`, `budgetPhases` |
| `src/lib/paint-frame.ts` | 17 | `PAINT_SIZE`, `fitBox` |
| `src/lib/partial-veneer.functions.ts` | 29 | `simulatePartialVeneers` |
| `src/lib/partial-veneer.ts` | 38 | `describeTeeth`, `partialVeneerPrompt`, `partialVeneerForm` |
| `src/lib/paxter-symbol-path.ts` | 4 | `PAXTER_SYMBOL_VIEWBOX`, `PAXTER_SYMBOL_PATH` |
| `src/lib/periodontal-measures.ts` | 48 | `biologicalWidthMm`, `planTooth` |
| `src/lib/photo-views.ts` | 72 | `photoGroups`, `photoViewSchema`, `isPatientPhoto`, `photoCoverage` |
| `src/lib/pricing-config.ts` | 55 | `defaultPricingConfig`, `savePricingConfig`, `resetPricingConfig`, `usePricingConfig` |
| `src/lib/quote-pdf.ts` | 94 | `quotePdf` |
| `src/lib/review-delivery.ts` | 67 | `reviewKey`, `pendingReview` |
| `src/lib/review-delivery.worker.ts` | 13 |  |
| `src/lib/review-geometry.ts` | 125 | `validateDeliveryMesh` |
| `src/lib/review-package.ts` | 212 | `prepareReview` |
| `src/lib/scan-capture.ts` | 54 | `hierarchyVisible`, `captureSurfaces` |
| `src/lib/scan-crown.ts` | 78 | `extractArchCrownPositions`, `extractScanCrown`, `crownFromSurface` |
| `src/lib/scan-inspection.ts` | 431 | `cleanFaceIndices`, `surfaceSignals`, `inspectParts` |
| `src/lib/scan-marking.ts` | 117 | `UNMARKED`, `GINGIVA`, `MARK_JAWS`, `jawLabels`, `labelColor`, `faceCentroids`, `paintFaces`, `labelCounts`, `clearLabel`, `exportMarking` |
| `src/lib/scan-restorations.ts` | 822 | `veneerProfiles`, `veneerProfile`, `aestheticCutMm`, `measureScanCrown`, `VENEER_TAPER_MM`, `VENEER_EDGE_MM`, `veneerThicknessAt`, `enamelTriangles`, `createVeneerMesh`, `veneerFromTriangles`, `veneerArchMatrix`, `meshGeometry`, `extractGingivaPositions`, `binaryStl` … |
| `src/lib/scan-simulation-form.ts` | 89 | `SCAN_LABEL_MAX`, `scanSimulationForm`, `paintFolder`, `projectedPaintFolder`, `paintedViewsInput`, `scanSimulationPrompt` |
| `src/lib/scan-simulation.functions.ts` | 105 | `simulateScanGingiva`, `loadPaintedViews`, `loadPaintCameras`, `loadCreditBalance` |
| `src/lib/scan-simulation.ts` | 399 | `defaultSimulation`, `gumSwatches`, `toothSwatches`, `archHeights`, `segmentArch`, `simulateLabels`, `anatomicalRootCount`, `rootPlacements`, `toothSegmentation` |
| `src/lib/scan-surface-finish.ts` | 264 | `finishScanSurface`, `smoothAtlasSurface` |
| `src/lib/seo.ts` | 25 | `publicOrigin`, `canonicalURL`, `dentistStructuredData` |
| `src/lib/shade-images.ts` | 8 | `shadeImage` |
| `src/lib/site-credit.ts` | 28 | `siteCredit` |
| `src/lib/sitemap.ts` | 98 | `sitemapRouteInventoryVersion`, `isSitemapRouteIncluded`, `sitemapStaticPaths`, `sitemapPathForLocation`, `sitemapXML` |
| `src/lib/smile-comparison.ts` | 9 | `smileConditions`, `toothTurnSeconds` |
| `src/lib/smile-pricing.ts` | 20 | `simulationCostSamplesCredits`, `simulationPriceMultiplier`, `simulationCreditUsdRate`, `simulationUsdBrlRate`, `simulationAverageCostCredits`, `simulationPriceCents`, `simulationPriceLabel`, `gumSimulationEditCount`, `gumSimulationPriceCents`, `gumSimulationPriceLabel` |
| `src/lib/smile-simulation.functions.ts` | 30 | `simulateSmile` |
| `src/lib/smile-simulation.ts` | 22 | `simulationShades`, `simulationMaxBytes`, `simulationTypes`, `simulationInput`, `simulationPrompt`, `simulationForm` |
| `src/lib/stl-solid.ts` | 40 | `solidFromStl`, `transformSolid` |
| `src/lib/tissue-projection.ts` | 163 | `TISSUE`, `viewCameraSchema`, `shadeSaturation`, `classifyPixel`, `addVotes`, `votesToMarks` |
| `src/lib/tissue-review.ts` | 56 | `registerScan`, `scanReview`, `reviewedFaces`, `editableFaces`, `applyReviewedFaces`, `setReviewedFaces` |
| `src/lib/tomography-import.ts` | 35 | `importTomography` |
| `src/lib/tomography-parser.ts` | 62 | `readDicom` |
| `src/lib/tomography.ts` | 37 | `assembleVolume`, `windowValue` |
| `src/lib/tooth-contact.ts` | 104 | `anteriorContactCut`, `keepAnteriorSide`, `cutPlan` |
| `src/lib/tooth-fill.ts` | 560 | `smoothstep`, `moldToScan`, `surfaceRoughness`, `cervicalWeight`, `robustExtent`, `moldWindow`, `moldBoundsAt`, `rimDistances`, `SEAM_OVERLAP`, `SEAM_DROP`, `seamToRoot`, `distanceIndex` |
| `src/lib/tooth-islands.ts` | 144 | `suspectIslands` |
| `src/lib/tooth-reconstruction.ts` | 404 | `SEGMENTS`, `toothFrame`, `rootCount`, `typicalRootLength`, `signedVolume`, `toLocal`, `reconstructTooth`, `reconstructArch` |
| `src/lib/tooth-render.functions.ts` | 30 | `renderToothView` |
| `src/lib/tooth-render.ts` | 99 | `RENDER_YAWS`, `TOOTH_VIEWS`, `PEARL`, `toothViewPlanKey`, `nearestToothView`, `nearestView`, `rootWording`, `MAX_VIEW_CHARS`, `toothViewInput`, `toothRenderPrompt` |
| `src/lib/tooth-shape.ts` | 16 | `toothSection` |
| `src/lib/tooth-view-presets.ts` | 18 | `toothFaceAngles` |
| `src/lib/treatment-catalog.ts` | 191 | `lensMaterials`, `lensShades`, `lensThicknesses`, `designModes`, `designContours`, `designWraps`, `implantDiameters`, `implantLengths`, `complexities`, `crownMaterials`, `defaultCatalogPrices`, `mergeCatalog`, `lensPrice`, `implantPrice` … |
| `src/lib/treatment-plan.ts` | 40 | `simulationOptions`, `createTreatmentPlanDraft` |
| `src/lib/treatment-quote.ts` | 211 | `mergeChoice`, `planItems`, `planSignature`, `syncItems`, `conflicts`, `manualKey`, `itemPrice`, `totals`, `brl`, `isFdi`, `parseMoney` |
| `src/lib/utils.ts` | 6 | `cn` |
| `src/lib/veneer-coverage.ts` | 352 | `measureMeshMargin`, `measureMargin` |
| `src/lib/veneer-margin-fit.ts` | 83 | `chooseVeneerSource` |
| `src/lib/veneer-materials.ts` | 22 | `veneerMaterials`, `rankByResistance` |
| `src/lib/veneer-pricing.ts` | 127 | `mirrorCounts`, `defaultToothPrices`, `volumeTiers`, `paymentModes`, `installmentCount`, `mirroredTeeth`, `volumeDiscount`, `quote`, `ceilReal`, `paymentPlans`, `defaultCardConfig`, `cardPlans`, `brl` |
| `src/lib/veneer-profiles.worker.ts` | 16 |  |
| `src/lib/veneer-reform-wrap.ts` | 209 | `incisalReturn` |
| `src/lib/veneer-reform.ts` | 339 | `BASE_REFORM`, `reformVeneer` |
| `src/lib/veneer-rim.ts` | 164 | `veneerRim` |
| `src/lib/viewer-inertia.ts` | 55 | `createViewerInertia` |
| `src/lib/viewer-navigation.ts` | 60 | `DRAG_DEGREES_PER_PIXEL`, `ARROW_STEP_DEGREES`, `MIN_TOOTH_ZOOM`, `MAX_TOOTH_ZOOM`, `archCameraDistance`, `draggedAngles`, `arrowAngles`, `wheelZoom` |
| `src/lib/voice-commander.ts` | 160 | `parseClinicalVoice`, `parseTranscriptionResponse` |
| `src/components/odontogram/AnatomicTooth.tsx` | 67 | `AnatomicTooth` |
| `src/components/odontogram/ArchNerves.tsx` | 28 | `ArchNerves` |
| `src/components/odontogram/ArchPaint.tsx` | 295 | `paintedPhotoVisible`, `ArchPaint`, `ArchPhotoSeries` |
| `src/components/odontogram/ArchScene.tsx` | 278 |  |
| `src/components/odontogram/AtlasCrownFill.tsx` | 156 | `AtlasCrownFill` |
| `src/components/odontogram/AtlasRoot.tsx` | 108 | `AtlasRoot` |
| `src/components/odontogram/BudgetPanel.tsx` | 222 | `BudgetPanel` |
| `src/components/odontogram/ClinicalDesignPanels.tsx` | 302 | `GingivaPlanner`, `VeneerPlanner` |
| `src/components/odontogram/ClinicalListener.tsx` | 172 | `ClinicalListener` |
| `src/components/odontogram/DecoyTerminal.tsx` | 142 | `terminalArt`, `DecoyTerminal` |
| `src/components/odontogram/DesignCrown.tsx` | 196 | `warmAnatomicalCrown`, `referenceSeat`, `PlannedFixture` |
| `src/components/odontogram/Implant3D.tsx` | 88 | `catalogFixture`, `Implant3D` |
| `src/components/odontogram/ImplantCrown.tsx` | 38 | `ImplantCrown` |
| `src/components/odontogram/ImplantCrownExport.tsx` | 291 | `ImplantCrownExport` |
| `src/components/odontogram/LensStudio.tsx` | 248 |  |
| `src/components/odontogram/Odontogram.tsx` | 876 | `priorityColor`, `Odontogram` |
| `src/components/odontogram/PiecePicker.tsx` | 75 | `PiecePicker` |
| `src/components/odontogram/RawComparison.tsx` | 87 | `RawComparison` |
| `src/components/odontogram/RealToothViewer.tsx` | 440 |  |
| `src/components/odontogram/ReviewDelivery.tsx` | 176 | `ReviewDelivery` |
| `src/components/odontogram/ScanCanvas.tsx` | 410 | `CompiledJaw`, `JawContent`, `ScanCanvas` |
| `src/components/odontogram/ScanFeedback.tsx` | 42 | `SeatPulse` |
| `src/components/odontogram/ScanLayer.tsx` | 219 | `ScanLayer` |
| `src/components/odontogram/ScanStructures.tsx` | 93 | `ScanStructures` |
| `src/components/odontogram/ScannedArch.tsx` | 66 |  |
| `src/components/odontogram/SeatedImplant.tsx` | 64 | `SeatedImplant` |
| `src/components/odontogram/ToothFaceButtons.tsx` | 20 | `ToothFaceButtons` |
| `src/components/odontogram/ToothMarking.tsx` | 121 | `ToothMarking` |
| `src/components/odontogram/ToothViewer.tsx` | 29 |  |
| `src/components/odontogram/anatomical-catalog.worker.ts` | 30 |  |
| `src/components/odontogram/anatomical-crown.ts` | 163 | `catalogCrown`, `crownExtent`, `fitCrown`, `mirrorCrown`, `seatProposal` |
| `src/components/odontogram/anatomical-export.ts` | 47 | `crownArchMatrix`, `proposalInArch` |
| `src/components/odontogram/anatomical-proposal.ts` | 341 | `usableCrown`, `presentCrown`, `crownSite`, `setCrownAnchor`, `useCrownSite`, `availableWidth`, `chooseAnatomy`, `loadAnatomicalCrown` |
| `src/components/odontogram/anatomy-assets.ts` | 60 | `coreModelUrl`, `neurovascularModelUrl`, `toothModelUrl`, `toothPose`, `extractionOf`, `toothSite` |
| `src/components/odontogram/anatomy-materials.ts` | 42 | `isMesh`, `enamel`, `bone`, `gingiva`, `nerve`, `layer`, `makeSeeThrough` |
| `src/components/odontogram/atlas-crown-geometry.ts` | 350 | `buildAtlasTooth`, `cachedAtlasTooth`, `rememberBuilt`, `readBuilt` |
| `src/components/odontogram/atlas-fit.worker.ts` | 29 |  |
| `src/components/odontogram/atlas-transfer.ts` | 55 | `packLayer`, `unpackLayer` |
| `src/components/odontogram/filled-tooth.ts` | 516 | `scanImplantSeat`, `preparedTooth`, `windowFor`, `loadFilledCrown`, `useScanImplantSeat`, `useScanImplantExit`, `loadScanVeneer`, `warmScan` |
| `src/components/odontogram/lens-work.ts` | 32 | `calculateLens` |
| `src/components/odontogram/lens.worker.ts` | 7 |  |
| `src/components/odontogram/piece-state.ts` | 80 | `pieces`, `available`, `defaultPiece`, `readDraft`, `writeDraft`, `draftVersion`, `confirmsImplant` |
| `src/components/odontogram/processing-activity.ts` | 105 | `createActivity`, `ProcessingContext`, `useProcessing`, `useCountedProgress`, `useActivityStore` |
| `src/components/odontogram/real-tooth.tsx` | 83 | `toBodies`, `useDisposeBodies`, `SolidTooth` |
| `src/components/odontogram/reformed-lens.ts` | 212 | `loadDesignedLens`, `useDesignedLens`, `useLensGeometry` |
| `src/components/odontogram/scene-parts.tsx` | 43 | `ZoomCamera`, `StudioLights`, `Finish` |
| `src/components/odontogram/use-arch-compilation.ts` | 77 | `useArchCompilation` |
| `src/components/odontogram/use-tablet-view.ts` | 87 | `useTabletView` |
| `src/components/odontogram/use-viewer-inertia.ts` | 25 | `useViewerInertia` |
