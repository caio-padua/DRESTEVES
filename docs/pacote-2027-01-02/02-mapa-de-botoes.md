# Mapa de botões — DRESTEVES (Lovable)

Gerado do código no commit base `de3f5a0` + alterações desta rodada. Extraído por script: cada linha aponta arquivo e linha reais. `ligaEm` lista as funções de `src/lib` que o clique alcança (direto ou pela função local). Extração automática: um botão montado dentro de `.map()` aparece uma vez; texto entre chaves é valor calculado.

## Exame — `/clinica/exames`

- Rota: `src/routes/clinica.exames.tsx`
- Componente principal: `src/components/ExamCenter.tsx`
- Componentes filhos: nenhum

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/integrations/supabase/client.ts` | supabase |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exam-catalog.ts` | classifyExam, examCategories, scanPair, validateExamFile |
| `src/lib/exams.functions.ts` | createExamWorkspace, examFileUrl, finishExamUpload, listExams, prepareExamUpload, requestExam |

**Botões e links (21)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | {title} {open ? : } | `src/components/ExamCenter.tsx:16` | `() => { setOpen(!open); }` | — |
| 2 | Preparar download | `src/components/ExamCenter.tsx:34` | `() => { download.mutate(); }` | examCategories → src/lib/exam-catalog.ts |
| 3 | Baixar arquivo | `src/components/ExamCenter.tsx:35` | `vai para download.data.url` | — |
| 4 | Visualizar | `src/components/ExamCenter.tsx:36` | `() => { preview.mutate(); }` | examCategories → src/lib/exam-catalog.ts |
| 5 | Abrir documento | `src/components/ExamCenter.tsx:38` | `vai para preview.data.url` | — |
| 6 | Apresentar arcada 3D | `src/components/ExamCenter.tsx:97` | `vai para /clinica/odontograma` | — |
| 7 | Mapa do caso | `src/components/ExamCenter.tsx:97` | `vai para /clinica/mapa-do-caso` | — |
| 8 | Ver o resultado | `src/components/ExamCenter.tsx:97` | `vai para /clinica/resultado` | — |
| 9 | Proposição de lentes | `src/components/ExamCenter.tsx:97` | `vai para /clinica/proposta-de-lentes` | — |
| 10 | Arcada separada | `src/components/ExamCenter.tsx:97` | `vai para /clinica/separacao` | — |
| 11 | Prova na boca | `src/components/ExamCenter.tsx:97` | `vai para /clinica/prova` | — |
| 12 | Fotos da arcada | `src/components/ExamCenter.tsx:97` | `vai para /clinica/fotos` | — |
| 13 | Oral Scan | `src/components/ExamCenter.tsx:97` | `vai para /clinica/oral-scan` | — |
| 14 | Vistorias do motor | `src/components/ExamCenter.tsx:97` | `vai para /clinica/vistorias` | — |
| 15 | {copied ? "Link copiado" : "Copiar link privado"} | `src/components/ExamCenter.tsx:97` | `() => { void navigator.clipboard.writeText(`${window.location.origin}/clinica/exames#acesso=${token}`).then(() => { setCopied(true); return true; }); }` | — |
| 16 | {upload.isPending ? "Enviando…" : "Enviar arquivos"} | `src/components/ExamCenter.tsx:103` | `() => { upload.mutate(); }` | validateExamFile → src/lib/exam-catalog.ts |
| 17 | Salvar pedido | `src/components/ExamCenter.tsx:108` | `` | — |
| 18 | Baixar pedido | `src/components/ExamCenter.tsx:108` | `() => { const blob = new Blob([`SOLICITAÇÃO DE EXAME\nPaciente: ${data.patient}\n${e.title}\n${examCategories.find((c) => c.id === e.category)?.label ?? e.category}\n${e.notes}\nSem assinatura digital` | examCategories → src/lib/exam-catalog.ts |
| 19 | Criar espaço privado | `src/components/ExamCenter.tsx:120` | `` | — |
| 20 | Voltar à avaliação clínica | `src/components/ExamCenter.tsx:124` | `vai para /clinica/avaliacao` | — |
| 21 | Simulação de tomografia | `src/components/ExamCenter.tsx:124` | `vai para /clinica/tomografia` | — |

## Fotos — `/clinica/fotos`

- Rota: `src/routes/clinica.fotos.tsx`
- Componente principal: `src/components/ArchPhotos.tsx`
- Componentes filhos: nenhum

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/integrations/supabase/client.ts` | supabase |
| `src/lib/arch-pipeline.ts` | archPipelineStatus |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exam-catalog.ts` | scanPair, validateExamFile |
| `src/lib/exams.functions.ts` | finishExamUpload, listExams, photoUrls, prepareExamUpload, setPhotoView |
| `src/lib/photo-views.ts` | isPatientPhoto, photoCoverage, photoGroups |

**Botões e links (6)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | {url === undefined ? : } | `src/components/ArchPhotos.tsx:21` | `() => { pick(photo.id); }` | — |
| 2 | Abrir arcada 3D | `src/components/ArchPhotos.tsx:111` | `vai para /clinica/odontograma` | — |
| 3 | Exames | `src/components/ArchPhotos.tsx:112` | `vai para /clinica/exames` | — |
| 4 | Fechar foto | `src/components/ArchPhotos.tsx:139` | `() => { setSelected(null); }` | — |
| 5 | Abrir central de exames | `src/components/ArchPhotos.tsx:187` | `vai para /clinica/exames` | — |
| 6 | Voltar à central de exames | `src/components/ArchPhotos.tsx:198` | `vai para /clinica/exames` | — |

## Arcada 3D — `/clinica/odontograma`

- Rota: `src/routes/clinica.odontograma.tsx`
- Componente principal: `src/components/odontogram/Odontogram.tsx`
- Componentes filhos: `src/components/odontogram/WearMark.tsx`, `src/components/odontogram/PiecePicker.tsx`, `src/components/odontogram/BudgetPanel.tsx`, `src/components/odontogram/DecoyTerminal.tsx`, `src/components/odontogram/ClinicalListener.tsx`, `src/components/odontogram/ScanStructures.tsx`, `src/components/odontogram/ArchPaint.tsx`, `src/components/paint/SavedPaintStart.tsx`, `src/components/odontogram/ToothFaceButtons.tsx`, `src/components/odontogram/ImplantCrownExport.tsx`, `src/components/odontogram/DesignCrown.tsx`, `src/components/odontogram/Implant3D.tsx`, `src/components/FitPlanSummary.tsx`, `src/components/odontogram/ClinicalDesignPanels.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/arch-teeth.ts` | buccolingual |
| `src/lib/arch-view-store.ts` | loadArchViews, saveArchViews |
| `src/lib/case-map-store.ts` | useConfirmedCaseMap |
| `src/lib/case-map.ts` | allowsLens |
| `src/lib/clinical-views.ts` | CLINICAL_VIEWS, paintKey |
| `src/lib/clinical-workspace.ts` | clinicalWorkspaceKey, unconnectedWorkspace |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exam-credits.ts` | CREDITS_PER_EXAM |
| `src/lib/fit-defaults.ts` | fitDefaultOrigins |
| `src/lib/fit-planning.tsx` | useFitPlanning |
| `src/lib/implant-crown-frame.ts` | buildPlannedCrownInArch |
| `src/lib/implant-exit.ts` | implantAxisExit |
| `src/lib/implant-fit.ts` | adjustedImplantSeat |
| `src/lib/implant-geometry.ts` | implantCollarGeometry, implantFixtureGeometry |
| `src/lib/implant-placement.ts` | PLATFORM_BELOW_CEJ_MM, extractionAfterImplant, implantConnection, implantCrownOpacity, implantSide |
| `src/lib/implants.ts` | crownSize, fitsMaterial, fitsTooth, implantMaterials, implantTypes, recommendedImplant |
| `src/lib/odontogram.ts` | budgetPhases, findingKinds, normalizeAngle, priorities, priorityOf, regionAt, teeth, toothPriority |
| `src/lib/paint-frame.ts` | PAINT_SIZE, fitBox |
| `src/lib/painted-arch.ts` | NOT_PAINTED |
| `src/lib/pricing-config.ts` | usePricingConfig |
| `src/lib/scan-restorations.ts` | aestheticCutMm, downloadGingiva, downloadStl, measureScanCrown, veneerProfile, veneerProfiles |
| `src/lib/scan-simulation.functions.ts` | loadCreditBalance, loadPaintCameras, loadPaintedViews, simulateScanGingiva |
| `src/lib/scan-simulation.ts` | defaultSimulation, gumSwatches, toothSwatches |
| `src/lib/stl-solid.ts` | solidFromStl |
| `src/lib/tooth-landmarks.ts` | expectedFamily |
| `src/lib/tooth-view-presets.ts` | toothFaceAngles |
| `src/lib/treatment-catalog.ts` | complexities, crownMaterials, designContours, designModes, designWraps, implantDiameters, implantLengths, lensMaterials, lensShades, lensThicknesses |
| `src/lib/treatment-quote.ts` | brl, conflicts, isFdi, itemPrice, itemTitle, manualKey, parseMoney, planItems, planSignature, syncItems, totals |
| `src/lib/viewer-navigation.ts` | arrowAngles, draggedAngles, wheelZoom |
| `src/lib/voice-commander.ts` | parseClinicalVoice, parseTranscriptionResponse |

**Botões e links (109)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Voltar à avaliação clínica | `src/components/odontogram/Odontogram.tsx:594` | `vai para /clinica/avaliacao` | — |
| 2 | Marcar dentes | `src/components/odontogram/Odontogram.tsx:596` | `vai para /clinica/marcacao` | — |
| 3 | Fotos e exames | `src/components/odontogram/Odontogram.tsx:597` | `vai para /clinica/exames` | — |
| 4 | Tomografia | `src/components/odontogram/Odontogram.tsx:598` | `vai para /clinica/tomografia` | — |
| 5 | Protocolos · em preparação | `src/components/odontogram/Odontogram.tsx:602` | `(sem onClick direto: formulário ou componente pai)` | — |
| 6 | HOF / DICOM · futuro módulo | `src/components/odontogram/Odontogram.tsx:603` | `(sem onClick direto: formulário ou componente pai)` | — |
| 7 | Todos | `src/components/odontogram/Odontogram.tsx:608` | `(): void => { setFilter(null); }` | allowsLens (pelo estado filter) → src/lib/case-map.ts; priorityOf (pelo estado filter) → src/lib/odontogram.ts |
| 8 | {p.level} · {p.label} | `src/components/odontogram/Odontogram.tsx:610` | `(): void => { setFilter(filter === p.level ? null : p.level); }` | allowsLens (pelo estado filter) → src/lib/case-map.ts; priorityOf (pelo estado filter) → src/lib/odontogram.ts |
| 9 | Arcada básica | `src/components/odontogram/Odontogram.tsx:623` | `(): void => { setSource("basic"); archReset(); }` | — |
| 10 | Minha arcada | `src/components/odontogram/Odontogram.tsx:624` | `(): void => { setSource("patient"); archReset(); }` | — |
| 11 | Arcada premium | `src/components/odontogram/Odontogram.tsx:625` | `(): void => { setSource("premium"); }` | — |
| 12 | {j.label} | `src/components/odontogram/Odontogram.tsx:629` | `(): void => { setScanJaw(j.id); }` | — |
| 13 | {expandedPanel === "arch" ? : }{expandedPanel === "arch" ? "Restaurar" : "Expandir"} | `src/components/odontogram/Odontogram.tsx:631` | `(): void => { setExpandedPanel(expandedPanel === "arch" ? null : "arch"); }` | — |
| 14 | {realScan ? (open ? "Separadas" : "Encaixadas") : (open ? "Boca aberta" : "Boca fechada")} | `src/components/odontogram/Odontogram.tsx:632` | `(): void => { setOpen(!open); }` | — |
| 15 | Estruturas | `src/components/odontogram/Odontogram.tsx:634` | `(): void => { setStructuresMenu(!structuresMenu); }` | — |
| 16 | {xray ? : }Raízes | `src/components/odontogram/Odontogram.tsx:637` | `(): void => { setXray(!xray); }` | — |
| 17 | {structures.gingiva ? : }Gengiva | `src/components/odontogram/Odontogram.tsx:638` | `(): void => { setStructures({ ...structures, gingiva: !structures.gingiva }); }` | — |
| 18 | {structures.bone ? : }Osso | `src/components/odontogram/Odontogram.tsx:639` | `(): void => { setStructures({ ...structures, bone: !structures.bone }); }` | — |
| 19 | {structures.sinus ? : }Seio maxilar | `src/components/odontogram/Odontogram.tsx:640` | `(): void => { setStructures({ ...structures, sinus: !structures.sinus }); }` | — |
| 20 | {structures.nerves ? : }Nervos · referência | `src/components/odontogram/Odontogram.tsx:641` | `(): void => { setStructures({ ...structures, nerves: !structures.nerves }); }` | — |
| 21 | Acidentes | `src/components/odontogram/Odontogram.tsx:645` | `(): void => { setLandmarks(!landmarks); setHovered(null); }` | — |
| 22 | Abrir central de exames | `src/components/odontogram/Odontogram.tsx:656` | `vai para /clinica/exames` | — |
| 23 | Antes × Depois | `src/components/odontogram/Odontogram.tsx:663` | `(): void =>{ setSplit(split === undefined ? 50 : undefined); }` | — |
| 24 | Cores por tecido | `src/components/odontogram/Odontogram.tsx:665` | `(): void => { setNatural(!natural); }` | — |
| 25 | Translucidez manual da gengiva | `src/components/odontogram/Odontogram.tsx:666` | `(): void => { setGumXray(!gumXray); }` | — |
| 26 | {anchorTooth === selected ? "Clique no rebordo para posicionar" : "Posicionar sítio no reb | `src/components/odontogram/Odontogram.tsx:667` | `(): void => { setAnchorTooth(anchorTooth === selected ? null : selected); }` | — |
| 27 | Vista frontal | `src/components/odontogram/Odontogram.tsx:671` | `(): void => { archReset(); }` | — |
| 28 | Vista oclusal | `src/components/odontogram/Odontogram.tsx:672` | `(): void => { setArchYaw(0); setArchPitch(80); setResetKey((k): number => k + 1); }` | arrowAngles (pelo estado archPitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado archYaw) → src/lib/viewer-navigation.ts |
| 29 | Vista lateral | `src/components/odontogram/Odontogram.tsx:673` | `(): void => { setArchYaw(90); setArchPitch(0); setResetKey((k): number => k + 1); }` | arrowAngles (pelo estado archPitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado archYaw) → src/lib/viewer-navigation.ts |
| 30 | ← 15° | `src/components/odontogram/Odontogram.tsx:674` | `(): void => { setArchYaw((v): number => v - 15); }` | arrowAngles (pelo estado archYaw) → src/lib/viewer-navigation.ts |
| 31 | STL para impressão | `src/components/odontogram/Odontogram.tsx:675` | `vai para /clinica/exames` | — |
| 32 | 15° → | `src/components/odontogram/Odontogram.tsx:676` | `(): void => { setArchYaw((v): number => v + 15); }` | arrowAngles (pelo estado archYaw) → src/lib/viewer-navigation.ts |
| 33 | {t.label} | `src/components/odontogram/Odontogram.tsx:685` | `(): void => { chooseImplant({ type: t.id }); }` | allowsLens → src/lib/case-map.ts; extractionAfterImplant → src/lib/implant-placement.ts |
| 34 | {m.label} | `src/components/odontogram/Odontogram.tsx:689` | `(): void => { chooseImplant({ material: m.id }); }` | allowsLens → src/lib/case-map.ts; extractionAfterImplant → src/lib/implant-placement.ts |
| 35 | Com coroa nova | `src/components/odontogram/Odontogram.tsx:692` | `(): void => { chooseImplant({ crown: true }); }` | allowsLens → src/lib/case-map.ts; extractionAfterImplant → src/lib/implant-placement.ts |
| 36 | Só implante | `src/components/odontogram/Odontogram.tsx:693` | `(): void => { chooseImplant({ crown: false }); }` | allowsLens → src/lib/case-map.ts; extractionAfterImplant → src/lib/implant-placement.ts |
| 37 | Coroa fechada | `src/components/odontogram/Odontogram.tsx:696` | `(): void => { setCrownOpen(false); }` | — |
| 38 | Coroa vazada | `src/components/odontogram/Odontogram.tsx:697` | `(): void => { setCrownOpen(true); }` | — |
| 39 | {presentation ? "Sair da apresentação" : "Modo apresentação"} | `src/components/odontogram/Odontogram.tsx:713` | `(): void => { setPresentation(!presentation); }` | — |
| 40 | ↑ | `src/components/odontogram/Odontogram.tsx:721` | `(): void => { scrollPanel("arch", -1); }` | regionAt → src/lib/odontogram.ts; teeth → src/lib/odontogram.ts; wheelZoom → src/lib/viewer-navigation.ts |
| 41 | ↓ | `src/components/odontogram/Odontogram.tsx:722` | `(): void => { scrollPanel("arch", 1); }` | regionAt → src/lib/odontogram.ts; teeth → src/lib/odontogram.ts; wheelZoom → src/lib/viewer-navigation.ts |
| 42 | ← | `src/components/odontogram/Odontogram.tsx:724` | `(): void => { rotateArch(-12, 0); }` | draggedAngles → src/lib/viewer-navigation.ts |
| 43 | Frente | `src/components/odontogram/Odontogram.tsx:725` | `archReset` | — |
| 44 | → | `src/components/odontogram/Odontogram.tsx:726` | `(): void => { rotateArch(12, 0); }` | draggedAngles → src/lib/viewer-navigation.ts |
| 45 | Implante | `src/components/odontogram/Odontogram.tsx:729` | `(): void => { setImplantMenu(!implantMenu); setGumMenu(false); setVeneerMenu(false); }` | — |
| 46 | Gengiva | `src/components/odontogram/Odontogram.tsx:730` | `(): void => { setGumMenu(!gumMenu); setImplantMenu(false); setVeneerMenu(false); }` | — |
| 47 | Lentes | `src/components/odontogram/Odontogram.tsx:731` | `(): void => { setVeneerMenu(!veneerMenu); setImplantMenu(false); setGumMenu(false); setTissueView("arcada"); }` | — |
| 48 | {implantMode ? "Implante · ligado" : "Colocar implante"} | `src/components/odontogram/Odontogram.tsx:732` | `(): void => { setImplantMode(!implantMode); lastClick.current = null; }` | — |
| 49 | Estúdio de Lentes{selected === null ? " · dente 11" : ` · dente ${String(selected)}`} | `src/components/odontogram/Odontogram.tsx:734` | `openLensStudio` | draggedAngles → src/lib/viewer-navigation.ts |
| 50 | Orçamento | `src/components/odontogram/Odontogram.tsx:735` | `(): void => { setBudgetOpen(!budgetOpen); }` | — |
| 51 | {expandedPanel === "tooth" ? : }{expandedPanel === "tooth" ? "Restaurar" : "Expandir"} | `src/components/odontogram/Odontogram.tsx:744` | `(): void => { setExpandedPanel(expandedPanel === "tooth" ? null : "tooth"); }` | — |
| 52 | {s}° | `src/components/odontogram/Odontogram.tsx:746` | `(): void => { setStep(s); }` | arrowAngles (pelo estado step) → src/lib/viewer-navigation.ts |
| 53 | Restaurar posição | `src/components/odontogram/Odontogram.tsx:785` | `resetImplantAdjustment` | arrowAngles → src/lib/viewer-navigation.ts |
| 54 | − | `src/components/odontogram/Odontogram.tsx:790` | `(): void => { adjustImplant(item.key, -item.step); }` | — |
| 55 | + | `src/components/odontogram/Odontogram.tsx:792` | `(): void => { adjustImplant(item.key, item.step); }` | — |
| 56 | ↑ | `src/components/odontogram/Odontogram.tsx:801` | `(): void => { scrollPanel("tooth", -1); }` | regionAt → src/lib/odontogram.ts; teeth → src/lib/odontogram.ts; wheelZoom → src/lib/viewer-navigation.ts |
| 57 | ↓ | `src/components/odontogram/Odontogram.tsx:802` | `(): void => { scrollPanel("tooth", 1); }` | regionAt → src/lib/odontogram.ts; teeth → src/lib/odontogram.ts; wheelZoom → src/lib/viewer-navigation.ts |
| 58 | ← | `src/components/odontogram/Odontogram.tsx:804` | `(): void => { rotateTooth(-12, 0); }` | draggedAngles → src/lib/viewer-navigation.ts; wheelZoom → src/lib/viewer-navigation.ts |
| 59 | Frente | `src/components/odontogram/Odontogram.tsx:805` | `(): void => { setYaw(0); setPitch(0); setFaceChoice(null); setToothZoom(1); }` | arrowAngles (pelo estado pitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado yaw) → src/lib/viewer-navigation.ts; regionAt (pelo estado pitch) → src/lib/odontogram.ts; regionAt (pelo estado yaw) → src/lib/odontogram.ts |
| 60 | → | `src/components/odontogram/Odontogram.tsx:806` | `(): void => { rotateTooth(12, 0); }` | draggedAngles → src/lib/viewer-navigation.ts; wheelZoom → src/lib/viewer-navigation.ts |
| 61 | {layers ? : }Polpa e canais | `src/components/odontogram/Odontogram.tsx:809` | `(): void => { if(realScan && piece!=="root"){showPiece("root");setLayers(true);}else{setLayers(!layers);} }` | — |
| 62 | {selected !== null && extracted.includes(selected) ? "Recolocar dente" : "Manter fora"} | `src/components/odontogram/Odontogram.tsx:811` | `(): void => { if (selected !== null) { setExtracted((all): Array<number> => (all.includes(selected) ? all.filter((t): boolean => t !== selected) : [...all, selected])); if (extracted.includes(selected` | extractionAfterImplant → src/lib/implant-placement.ts |
| 63 | {selected !== null && implants[selected] !== undefined ? "Tirar implante" : "Pôr implante" | `src/components/odontogram/Odontogram.tsx:812` | `(): void => { if (selected !== null) { if (implants[selected] === undefined) { placeImplant(selected); } else { removeImplant(selected); } } }` | extractionAfterImplant → src/lib/implant-placement.ts |
| 64 | {v.split("-").toReversed().join("/")} · {String((dated[v] ?? []).length)} | `src/components/odontogram/Odontogram.tsx:827` | `(): void => { setVisit(v); }` | — |
| 65 | Avaliação de hoje | `src/components/odontogram/Odontogram.tsx:828` | `newVisit` | budgetPhases → src/lib/odontogram.ts; priorityOf → src/lib/odontogram.ts; toothPriority → src/lib/odontogram.ts |
| 66 | {wearNoted ? "Achado registrado" : "Registrar achado visual"} | `src/components/odontogram/Odontogram.tsx:845` | `noteWear` | priorityOf → src/lib/odontogram.ts; toothPriority → src/lib/odontogram.ts |
| 67 | {k.label} | `src/components/odontogram/Odontogram.tsx:857` | `(): void => { toggleFinding(k.id); }` | budgetPhases → src/lib/odontogram.ts; priorityOf → src/lib/odontogram.ts; toothPriority → src/lib/odontogram.ts |
| 68 | Remover | `src/components/odontogram/Odontogram.tsx:874` | `(): void => { remove(index); }` | budgetPhases → src/lib/odontogram.ts; priorityOf → src/lib/odontogram.ts; toothPriority → src/lib/odontogram.ts |
| 69 | Confirmar | `src/components/odontogram/Odontogram.tsx:875` | `(): void => { remove(index); }` | budgetPhases → src/lib/odontogram.ts; priorityOf → src/lib/odontogram.ts; toothPriority → src/lib/odontogram.ts |
| 70 | Peça anterior | `src/components/odontogram/PiecePicker.tsx:34` | `(): void => { move(-1); }` | — |
| 71 | {label} | `src/components/odontogram/PiecePicker.tsx:46` | `(): void => { onChange(piece); }` | — |
| 72 | Próxima peça | `src/components/odontogram/PiecePicker.tsx:63` | `(): void => { move(1); }` | — |
| 73 | Importar plano 3D | `src/components/odontogram/BudgetPanel.tsx:180` | `(): void => { setItems(syncItems(items, planned)); }` | conflicts (pelo estado items) → src/lib/treatment-quote.ts; itemPrice (pelo estado items) → src/lib/treatment-quote.ts; planSignature (pelo estado items) → src/lib/treatment-quote.ts; syncItems → src/lib/treatment-quote.ts; totals (pelo estado items) → src/lib/treatment-quote.ts |
| 74 | Tabela de preços (nova aba) | `src/components/odontogram/BudgetPanel.tsx:181` | `vai para /clinica/configuracao#cfg-matrix` | — |
| 75 | Remover | `src/components/odontogram/BudgetPanel.tsx:195` | `(): void => { setItems(items.filter((i): boolean => i.key !== item.key)); }` | conflicts (pelo estado items) → src/lib/treatment-quote.ts; itemPrice (pelo estado items) → src/lib/treatment-quote.ts; planSignature (pelo estado items) → src/lib/treatment-quote.ts; totals (pelo estado items) → src/lib/treatment-quote.ts |
| 76 | Adicionar | `src/components/odontogram/BudgetPanel.tsx:202` | `add` | implantTypes → src/lib/implants.ts; isFdi → src/lib/treatment-quote.ts; manualKey → src/lib/treatment-quote.ts |
| 77 | Salvar revisão {revision} | `src/components/odontogram/BudgetPanel.tsx:219` | `saveVersion` | totals → src/lib/treatment-quote.ts |
| 78 | Baixar PDF | `src/components/odontogram/BudgetPanel.tsx:220` | `(): void => { void download(); }` | syncItems → src/lib/treatment-quote.ts |
| 79 | Abrir | `src/components/odontogram/BudgetPanel.tsx:222` | `(): void => { restore(v); }` | — |
| 80 | PDF | `src/components/odontogram/BudgetPanel.tsx:222` | `(): void => { void print(v.header, v.revision, v.rows, v.totals); }` | totals → src/lib/treatment-quote.ts |
| 81 | {stopped ? "Retomar texto" : "Pausar texto"} | `src/components/odontogram/DecoyTerminal.tsx:91` | `(): void => { setPaused(!stopped); }` | — |
| 82 | {listening ? "Concluir ditado" : "Ouvinte Clínico"} | `src/components/odontogram/ClinicalListener.tsx:140` | `toggle` | — |
| 83 | Executar | `src/components/odontogram/ClinicalListener.tsx:164` | `` | — |
| 84 | {item.label} | `src/components/odontogram/ScanStructures.tsx:59` | `() => { props.onSurface(item.color); }` | — |
| 85 | {tooth.id} | `src/components/odontogram/ScanStructures.tsx:69` | `() => { props.onSelect(tooth.id); }` | — |
| 86 | Dente com raiz | `src/components/odontogram/ScanStructures.tsx:73` | `() => { props.onLayers(false); }` | — |
| 87 | Polpa e canais | `src/components/odontogram/ScanStructures.tsx:74` | `() => { props.onLayers(true); }` | — |
| 88 | {item.label} | `src/components/odontogram/ScanStructures.tsx:81` | `() => { props.onPlan(item.id); }` | — |
| 89 | {p} | `src/components/odontogram/ArchPaint.tsx:263` | `(): void => { setPayer(p); }` | — |
| 90 | {progress === null ? (done === total ? "Fotos prontas" : ready ? `Continuar · faltam ${Str | `src/components/odontogram/ArchPaint.tsx:265` | `(): void => { void generate(); }` | CLINICAL_VIEWS → src/lib/clinical-views.ts; loadArchViews → src/lib/arch-view-store.ts |
| 91 | {photoVisible ? "Voltar ao 3D" : "Fotos salvas"} | `src/components/odontogram/ArchPaint.tsx:266` | `togglePhoto` | CLINICAL_VIEWS → src/lib/clinical-views.ts |
| 92 | Criar lentes | `src/components/odontogram/ArchPaint.tsx:267` | `(): void => { props.onPhotosOpen(false); props.onPlanVeneers(); }` | — |
| 93 | {isHidden ? "Restaurar esta foto" : "Ocultar esta foto"} | `src/components/odontogram/ArchPaint.tsx:279` | `toggleHidden` | CLINICAL_VIEWS → src/lib/clinical-views.ts |
| 94 | {v.label} | `src/components/odontogram/ArchPaint.tsx:282` | `(): void => { choosePhoto(k); }` | CLINICAL_VIEWS → src/lib/clinical-views.ts |
| 95 | {s.label} | `src/components/odontogram/ArchPaint.tsx:286` | `(): void => { props.onGumColor(s.color); }` | — |
| 96 | {s.label} | `src/components/odontogram/ArchPaint.tsx:289` | `(): void => { onToothColor(s.color); }` | — |
| 97 | {viewer && face === "apical" ? "Apical / implante" : face} | `src/components/odontogram/ToothFaceButtons.tsx:18` | `() => { onSelect(face); }` | — |
| 98 | {busy ? "Preparando coroa…" : "Baixar coroa com canal · STL"} | `src/components/odontogram/ImplantCrownExport.tsx:296` | `(): void => { void download(); }` | buildPlannedCrownInArch → src/lib/implant-crown-frame.ts; downloadStl → src/lib/scan-restorations.ts; solidFromStl → src/lib/stl-solid.ts |
| 99 | Ajustar padrões de geração | `src/components/FitPlanSummary.tsx:18` | `vai para /clinica/configuracao` | — |
| 100 | {item.label} | `src/components/odontogram/ClinicalDesignPanels.tsx:63` | `(): void => { props.onView(item.id); }` | — |
| 101 | {row.tooth} | `src/components/odontogram/ClinicalDesignPanels.tsx:79` | `(): void => { props.onSelect(row.tooth); }` | — |
| 102 | 0,1 mm | `src/components/odontogram/ClinicalDesignPanels.tsx:107` | `(): void => { setCut(current.tooth, cut - 0.1); }` | — |
| 103 | 0,1 mm | `src/components/odontogram/ClinicalDesignPanels.tsx:119` | `(): void => { setCut(current.tooth, cut + 0.1); }` | — |
| 104 | Propor contorno estético | `src/components/odontogram/ClinicalDesignPanels.tsx:134` | `propose` | aestheticCutMm → src/lib/scan-restorations.ts |
| 105 | Gengiva {jaw === "upper" ? "superior" : "inferior"} | `src/components/odontogram/ClinicalDesignPanels.tsx:151` | `(): void => { if (scan !== undefined) { downloadGingiva(scan); } }` | downloadGingiva → src/lib/scan-restorations.ts |
| 106 | {profile.label} {mm(profile.thicknessMm)} | `src/components/odontogram/ClinicalDesignPanels.tsx:207` | `(): void => { props.onProfile(profile.id); }` | — |
| 107 | Criar nos dentes visíveis | `src/components/odontogram/ClinicalDesignPanels.tsx:223` | `props.onAll` | — |
| 108 | {row.tooth} | `src/components/odontogram/ClinicalDesignPanels.tsx:233` | `(): void => { toggle(row.tooth); }` | veneerProfiles → src/lib/scan-restorations.ts |
| 109 | Ver | `src/components/odontogram/ClinicalDesignPanels.tsx:274` | `(): void => { props.onSelect(row.tooth); }` | — |

## Mapa do caso — `/clinica/mapa-do-caso`

- Rota: `src/routes/clinica.mapa-do-caso.tsx`
- Componente principal: `src/components/case-map/CaseMap.tsx`
- Componentes filhos: `src/components/ResultBar.tsx`, `src/components/case-map/ExamArch.tsx`, `src/components/odontogram/SharedArch.tsx`, `src/components/paint/PaintNotice.tsx`, `src/components/case-map/ToothPad.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/integrations/supabase/client.ts` | supabase |
| `src/lib/arch-split.ts` | isFdi, splitExams |
| `src/lib/case-map-quote.ts` | caseTotals |
| `src/lib/case-map-store.ts` | clearPatientReport, confirmCaseMap, openCaseMap, readPatientReport, resetCaseMap, setCaseChoice, updateCaseDraft, useCaseMapState |
| `src/lib/case-map.ts` | allowedDecisions, applyPatientReport, archRows, assembleBridges, clearCervical, confirmCervical, confirmEstimated, confirmReported, draftIssues, fromCaseMap, hasTestCheck, keepAndComplete, lockAll, lockItems, lockModes, pieceKind, readCaseMap, referenceTeeth, replaceAllLenses, setDecision, setLock, setState, startFromExam, teethInPlan, toCaseMap, toothOf, toothStates |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exam-catalog.ts` | scanPair |
| `src/lib/exams.functions.ts` | examFileUrl, finishExamUpload, listExams, prepareExamUpload |
| `src/lib/painted-arch.ts` | NOT_PAINTED |
| `src/lib/pricing-config.ts` | usePricingConfig |
| `src/lib/scan-simulation.ts` | defaultSimulation |
| `src/lib/treatment-catalog.ts` | crownMaterials, lensMaterials, lensShades |
| `src/lib/treatment-quote.ts` | brl |
| `src/lib/viewer-navigation.ts` | arrowAngles, draggedAngles |

**Botões e links (39)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Central de exames | `src/components/case-map/CaseMap.tsx:67` | `vai para /clinica/exames` | — |
| 2 | Girar à esquerda | `src/components/case-map/CaseMap.tsx:80` | `() => { setYaw(yaw - 25); }` | — |
| 3 | Frente | `src/components/case-map/CaseMap.tsx:81` | `() => { setYaw(0); }` | — |
| 4 | Girar à direita | `src/components/case-map/CaseMap.tsx:82` | `() => { setYaw(yaw + 25); }` | — |
| 5 | {open ? "Fechar a boca" : "Abrir a boca"} | `src/components/case-map/CaseMap.tsx:83` | `() => { setOpen(!open); }` | — |
| 6 | {lockIcons[mode]}{lockLabels[mode]} | `src/components/case-map/CaseMap.tsx:97` | `() => { change({ ...lock, trava: mode }); }` | — |
| 7 | Aplicar a todas | `src/components/case-map/CaseMap.tsx:110` | `() => { applyAll(lock); }` | — |
| 8 | Conferi a cervical deste dente | `src/components/case-map/CaseMap.tsx:134` | `() => { updateCaseDraft((d) => confirmCervical(d, { fdi, por: "dentista", em: new Date().toISOString(), teste: test })); }` | confirmCervical → src/lib/case-map.ts; updateCaseDraft → src/lib/case-map-store.ts |
| 9 | Desfazer conferência | `src/components/case-map/CaseMap.tsx:140` | `() => { updateCaseDraft((d) => clearCervical(d, fdi)); }` | clearCervical → src/lib/case-map.ts; updateCaseDraft → src/lib/case-map-store.ts |
| 10 | Confirmar ausência | `src/components/case-map/CaseMap.tsx:160` | `() => { updateCaseDraft((d) => ({ ...d, estimated: d.estimated.filter((t) => t !== tooth.fdi) })); }` | updateCaseDraft → src/lib/case-map-store.ts |
| 11 | {stateLabels[s]} | `src/components/case-map/CaseMap.tsx:166` | `() => { updateCaseDraft((d) => setState(d, tooth.fdi, s)); }` | setState → src/lib/case-map.ts; updateCaseDraft → src/lib/case-map-store.ts; useCaseMapState (pelo estado state) → src/lib/case-map-store.ts |
| 12 | {decisionLabels[d]} | `src/components/case-map/CaseMap.tsx:172` | `() => { updateCaseDraft((x) => setDecision(x, tooth.fdi, d, locks)); }` | setDecision → src/lib/case-map.ts; updateCaseDraft → src/lib/case-map-store.ts |
| 13 | Definir preço | `src/components/case-map/CaseMap.tsx:207` | `vai para /clinica/configuracao` | — |
| 14 | {save.isPending ? "Gravando…" : `Gravar versão ${String(confirmed.versao)} no espaço priva | `src/components/case-map/CaseMap.tsx:277` | `() => { save.mutate(confirmed); }` | fromCaseMap → src/lib/case-map.ts; openCaseMap → src/lib/case-map-store.ts; readCaseMap → src/lib/case-map.ts; supabase → src/integrations/supabase/client.ts |
| 15 | Abrir versão {latest.version} gravada | `src/components/case-map/CaseMap.tsx:278` | `() => { open.mutate(latest.id); }` | fromCaseMap → src/lib/case-map.ts; hasTestCheck → src/lib/case-map.ts; openCaseMap → src/lib/case-map-store.ts; readCaseMap → src/lib/case-map.ts |
| 16 | Confirmar mapa | `src/components/case-map/CaseMap.tsx:324` | `confirm` | confirmCaseMap → src/lib/case-map-store.ts; toCaseMap → src/lib/case-map.ts |
| 17 | Abrir estúdio de lentes | `src/components/case-map/CaseMap.tsx:325` | `vai para /clinica/odontograma` | — |
| 18 | Central de exames | `src/components/case-map/CaseMap.tsx:333` | `vai para /clinica/exames` | — |
| 19 | Preços e travas | `src/components/case-map/CaseMap.tsx:334` | `vai para /clinica/configuracao` | — |
| 20 | Ver o resultado | `src/components/case-map/CaseMap.tsx:335` | `vai para /clinica/resultado` | — |
| 21 | Proposição de lentes | `src/components/case-map/CaseMap.tsx:336` | `vai para /clinica/proposta-de-lentes` | — |
| 22 | Usar no mapa | `src/components/case-map/CaseMap.tsx:343` | `() => { updateCaseDraft((d) => applyPatientReport(d, report)); clearPatientReport(); setReport(null); }` | applyPatientReport → src/lib/case-map.ts; clearPatientReport → src/lib/case-map-store.ts; updateCaseDraft → src/lib/case-map-store.ts |
| 23 | Dispensar | `src/components/case-map/CaseMap.tsx:344` | `() => { clearPatientReport(); setReport(null); }` | clearPatientReport → src/lib/case-map-store.ts |
| 24 | Trocar todas as lentes | `src/components/case-map/CaseMap.tsx:350` | `() => { updateCaseDraft((d) => replaceAllLenses(d, config.locks)); }` | replaceAllLenses → src/lib/case-map.ts; updateCaseDraft → src/lib/case-map-store.ts |
| 25 | Manter as que tem e completar | `src/components/case-map/CaseMap.tsx:351` | `() => { updateCaseDraft((d) => keepAndComplete(d, config.locks)); }` | keepAndComplete → src/lib/case-map.ts; updateCaseDraft → src/lib/case-map-store.ts |
| 26 | Escolher dente a dente | `src/components/case-map/CaseMap.tsx:352` | `() => { setSelected(selected ?? 11); }` | — |
| 27 | Zona do sorriso · {draft.smileZone.length} dentes | `src/components/case-map/CaseMap.tsx:353` | `() => { setZoneOpen(!zoneOpen); }` | — |
| 28 | Conferi o que o paciente informou | `src/components/case-map/CaseMap.tsx:354` | `() => { updateCaseDraft(confirmReported); }` | confirmReported → src/lib/case-map.ts; updateCaseDraft → src/lib/case-map-store.ts |
| 29 | Conferi as ausências estimadas · {draft.estimated.length} | `src/components/case-map/CaseMap.tsx:355` | `() => { updateCaseDraft(confirmEstimated); }` | confirmEstimated → src/lib/case-map.ts; updateCaseDraft → src/lib/case-map-store.ts |
| 30 | Baixar mapa do caso | `src/components/case-map/CaseMap.tsx:396` | `download` | toCaseMap → src/lib/case-map.ts |
| 31 | Novo mapa | `src/components/case-map/CaseMap.tsx:397` | `() => { resetCaseMap(); setSelected(null); setMessage(null); }` | resetCaseMap → src/lib/case-map-store.ts |
| 32 | Ver histórico por data | `src/components/odontogram/SharedArch.tsx:130` | `vai para /clinica/vistorias` | — |
| 33 | {view.label} | `src/components/odontogram/SharedArch.tsx:136` | `(): void => { inertia.stop(); setYaw(view.yaw); setPitch(view.pitch); setOpen(view.open); setJaw(view.jaw); setResetKey((k) => k + 1); }` | arrowAngles (pelo estado pitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado yaw) → src/lib/viewer-navigation.ts |
| 34 | {item.label} | `src/components/odontogram/SharedArch.tsx:141` | `(): void => { setJaw(item.id); }` | — |
| 35 | Abrir a boca | `src/components/odontogram/SharedArch.tsx:142` | `(): void => { setOpen(!open); }` | — |
| 36 | Frente | `src/components/odontogram/SharedArch.tsx:143` | `(): void => { inertia.stop(); setYaw(0); setPitch(0); setResetKey((k) => k + 1); }` | arrowAngles (pelo estado pitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado yaw) → src/lib/viewer-navigation.ts |
| 37 | Pintar 7 fotos · {String(state.perExam)} créditos | `src/components/paint/PaintNotice.tsx:26` | `vai para /clinica/odontograma` | — |
| 38 | Faixa INCERTO | `src/components/paint/PaintNotice.tsx:44` | `(): void => { onDoubt(doubt !== true); }` | — |
| 39 | {fdi} {t.locked ? : null} {t.flag === true ? : null} | `src/components/case-map/ToothPad.tsx:21` | `() => { onPick(fdi); }` | — |

## Lentes e gengiva — `/clinica/proposta-de-lentes`

- Rota: `src/routes/clinica.proposta-de-lentes.tsx`
- Componente principal: `src/components/lens-proposal/LensProposal.tsx`
- Componentes filhos: `src/components/ResultBar.tsx`, `src/components/odontogram/SharedArch.tsx`, `src/components/lens-proposal/MidlinePhoto.tsx`, `src/components/lens-proposal/ProposalHistory.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/integrations/supabase/client.ts` | supabase |
| `src/lib/aligned-arch.ts` | alignArch |
| `src/lib/arch-measure.ts` | intercanineOf, measureArch |
| `src/lib/arch-split.ts` | isFdi |
| `src/lib/bite-room.ts` | biteRoom |
| `src/lib/case-map-store.ts` | useCaseMapState |
| `src/lib/case-map.ts` | pieceKind, toothOf |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exams.functions.ts` | examFileUrl, finishExamUpload, listExams, prepareExamUpload |
| `src/lib/lens-proposal.ts` | LENS_PROPOSAL_CONTRACT, anchorLabels, anchorsFromPhoto, exampleSettings, facialMidline, guideFromUpper, lensProposalSchema, modelHints, modelLabels, modelOrder, photoPointLabels, photoPoints, profileHints, profileLabels, profiles, proposalFile, proposeArch, roles, styleHints, styleLabels, styles, withGumCuts |
| `src/lib/scan-marking.ts` | GINGIVA |
| `src/lib/scan-simulation.ts` | defaultSimulation, toothSwatches |
| `src/lib/smile-anchors.functions.ts` | readSmileAnchors |
| `src/lib/smile-anchors.ts` | anchorPhotoMaxBytes, anchorPhotoTypes |
| `src/lib/treatment-catalog.ts` | lensShades |
| `src/lib/viewer-navigation.ts` | arrowAngles, draggedAngles |

**Botões e links (29)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Mapa do caso | `src/components/lens-proposal/LensProposal.tsx:162` | `vai para /clinica/mapa-do-caso` | — |
| 2 | Ver o resultado | `src/components/lens-proposal/LensProposal.tsx:163` | `vai para /clinica/resultado` | — |
| 3 | Central de exames | `src/components/lens-proposal/LensProposal.tsx:176` | `vai para /clinica/exames` | — |
| 4 | Hoje | `src/components/lens-proposal/LensProposal.tsx:181` | `(): void => { setOnArch(false); }` | — |
| 5 | Com a proposta | `src/components/lens-proposal/LensProposal.tsx:182` | `(): void => { setOnArch(true); }` | — |
| 6 | {jawLabels[id]} | `src/components/lens-proposal/LensProposal.tsx:192` | `(): void => { setJaw(id); setSelected(null); setSaved(null); }` | guideFromUpper (pelo estado jaw) → src/lib/lens-proposal.ts; proposalFile (pelo estado jaw) → src/lib/lens-proposal.ts |
| 7 | Seguir a proporção dos dentes de cima | `src/components/lens-proposal/LensProposal.tsx:196` | `(): void => { setFollow(!follow); setSaved(null); }` | guideFromUpper (pelo estado follow) → src/lib/lens-proposal.ts |
| 8 | {profileLabels[id]} | `src/components/lens-proposal/LensProposal.tsx:203` | `(): void => { setProfile(id); setSaved(null); }` | proposeArch (pelo estado profile) → src/lib/lens-proposal.ts; styles (pelo estado profile) → src/lib/lens-proposal.ts; withGumCuts (pelo estado profile) → src/lib/lens-proposal.ts |
| 9 | {modelLabels[id]} | `src/components/lens-proposal/LensProposal.tsx:210` | `(): void => { setModel(id); setSaved(null); }` | proposeArch (pelo estado model) → src/lib/lens-proposal.ts; styles (pelo estado model) → src/lib/lens-proposal.ts; withGumCuts (pelo estado model) → src/lib/lens-proposal.ts |
| 10 | {styleLabels[p.style]} {styleHints[p.style]} Peças {p.summary.pieces} Gengiva {p.summary.g | `src/components/lens-proposal/LensProposal.tsx:216` | `(): void => { setStyle(p.style); setSaved(null); }` | — |
| 11 | Foto do mesmo exame · usar {num(intercanine)} mm | `src/components/lens-proposal/LensProposal.tsx:252` | `(): void => { setScale(intercanine); setSaved(null); }` | — |
| 12 | Manter todas as peças | `src/components/lens-proposal/LensProposal.tsx:262` | `(): void => { setOverride({ ...override, ...Object.fromEntries(inputs.flatMap((m): Array<[number, ToothRole]> => (m.role === "fora" ? [] : [[m.fdi, "mantida"]]))) }); setSaved(null); }` | — |
| 13 | Lente nova em todos | `src/components/lens-proposal/LensProposal.tsx:263` | `(): void => { setOverride({ ...override, ...Object.fromEntries(measures.flatMap((m): Array<[number, ToothRole]> => (draft.smileZone.includes(m.fdi) ? [[m.fdi, "lente"]] : []))) }); setSaved(null); }` | — |
| 14 | Voltar ao Mapa do caso | `src/components/lens-proposal/LensProposal.tsx:264` | `(): void => { setOverride({}); setSaved(null); }` | — |
| 15 | {roleLabels[role]} | `src/components/lens-proposal/LensProposal.tsx:269` | `(): void => { setOverride({ ...override, [selected]: role }); setSaved(null); }` | — |
| 16 | Recortar menos | `src/components/lens-proposal/LensProposal.tsx:275` | `(): void => { setGumCuts({ ...gumCuts, [picked.fdi]: Math.max(0, Math.round((picked.gumCut - 0.5) * 10) / 10) }); setSaved(null); }` | proposeArch (pelo estado gumCuts) → src/lib/lens-proposal.ts; styles (pelo estado gumCuts) → src/lib/lens-proposal.ts; withGumCuts (pelo estado gumCuts) → src/lib/lens-proposal.ts |
| 17 | Recortar mais | `src/components/lens-proposal/LensProposal.tsx:277` | `(): void => { setGumCuts({ ...gumCuts, [picked.fdi]: Math.min(settings.gumLimit, Math.round((picked.gumCut + 0.5) * 10) / 10) }); setSaved(null); }` | proposeArch (pelo estado gumCuts) → src/lib/lens-proposal.ts; styles (pelo estado gumCuts) → src/lib/lens-proposal.ts; withGumCuts (pelo estado gumCuts) → src/lib/lens-proposal.ts |
| 18 | Voltar à sugestão | `src/components/lens-proposal/LensProposal.tsx:278` | `(): void => { setGumCuts(Object.fromEntries(Object.entries(gumCuts).filter(([fdi]): boolean => Number(fdi) !== picked.fdi))); setSaved(null); }` | proposeArch (pelo estado gumCuts) → src/lib/lens-proposal.ts; styles (pelo estado gumCuts) → src/lib/lens-proposal.ts; withGumCuts (pelo estado gumCuts) → src/lib/lens-proposal.ts |
| 19 | {store.isPending ? "Gravando…" : "Gravar proposta"} | `src/components/lens-proposal/LensProposal.tsx:326` | `(): void => { store.mutate(); }` | LENS_PROPOSAL_CONTRACT → src/lib/lens-proposal.ts; proposalFile → src/lib/lens-proposal.ts; supabase → src/integrations/supabase/client.ts |
| 20 | Ver histórico por data | `src/components/odontogram/SharedArch.tsx:130` | `vai para /clinica/vistorias` | — |
| 21 | {view.label} | `src/components/odontogram/SharedArch.tsx:136` | `(): void => { inertia.stop(); setYaw(view.yaw); setPitch(view.pitch); setOpen(view.open); setJaw(view.jaw); setResetKey((k) => k + 1); }` | arrowAngles (pelo estado pitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado yaw) → src/lib/viewer-navigation.ts |
| 22 | {item.label} | `src/components/odontogram/SharedArch.tsx:141` | `(): void => { setJaw(item.id); }` | — |
| 23 | Abrir a boca | `src/components/odontogram/SharedArch.tsx:142` | `(): void => { setOpen(!open); }` | — |
| 24 | Frente | `src/components/odontogram/SharedArch.tsx:143` | `(): void => { inertia.stop(); setYaw(0); setPitch(0); setResetKey((k) => k + 1); }` | arrowAngles (pelo estado pitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado yaw) → src/lib/viewer-navigation.ts |
| 25 | {photoPoints.map((id) => { const m = marks[id]; return m === undefined ? null : ; })} | `src/components/lens-proposal/MidlinePhoto.tsx:62` | `place` | anchorPhotoTypes → src/lib/smile-anchors.ts; photoPointLabels → src/lib/lens-proposal.ts; photoPoints → src/lib/lens-proposal.ts |
| 26 | {suggest.isPending ? "Lendo a foto…" : "Sugerir os pontos pela foto"} | `src/components/lens-proposal/MidlinePhoto.tsx:71` | `(): void => { suggest.mutate(); }` | anchorPhotoMaxBytes → src/lib/smile-anchors.ts; anchorPhotoTypes → src/lib/smile-anchors.ts; photoPoints → src/lib/lens-proposal.ts |
| 27 | Limpar pontos | `src/components/lens-proposal/MidlinePhoto.tsx:72` | `(): void => { setMarks({}); }` | anchorsFromPhoto (pelo estado marks) → src/lib/lens-proposal.ts; photoPoints (pelo estado marks) → src/lib/lens-proposal.ts |
| 28 | {photoPointLabels[id]} {marks[id] === undefined ? "marcar" : "marcado"} | `src/components/lens-proposal/MidlinePhoto.tsx:79` | `(): void => { setActive(id); }` | photoPoints (pelo estado active) → src/lib/lens-proposal.ts |
| 29 | Abrir proposta | `src/components/lens-proposal/ProposalHistory.tsx:46` | `(): void => { open.mutate(exam.id); }` | lensProposalSchema → src/lib/lens-proposal.ts |

## Resultado — `/clinica/resultado`

- Rota: `src/routes/clinica.resultado.tsx`
- Componente principal: `src/components/lens-proposal/ProposalResult.tsx`
- Componentes filhos: `src/components/odontogram/SharedArch.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/aligned-arch.ts` | alignArch |
| `src/lib/arch-split.ts` | isFdi |
| `src/lib/bite-room.ts` | biteRoom |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exams.functions.ts` | examFileUrl, listExams |
| `src/lib/lens-proposal.ts` | lensProposalSchema, modelLabels, profileHints, profileLabels, styleLabels |
| `src/lib/scan-marking.ts` | GINGIVA |
| `src/lib/scan-simulation.ts` | defaultSimulation, toothSwatches |
| `src/lib/viewer-navigation.ts` | arrowAngles, draggedAngles |

**Botões e links (12)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Ir para a entrada | `src/components/lens-proposal/ProposalResult.tsx:111` | `vai para /acesso` | — |
| 2 | Montar a proposta | `src/components/lens-proposal/ProposalResult.tsx:119` | `vai para /clinica/proposta-de-lentes` | — |
| 3 | Hoje | `src/components/lens-proposal/ProposalResult.tsx:151` | `(): void => { setProposed(false); }` | — |
| 4 | Com a proposta | `src/components/lens-proposal/ProposalResult.tsx:152` | `(): void => { setProposed(true); }` | — |
| 5 | {swatch.label} | `src/components/lens-proposal/ProposalResult.tsx:155` | `(): void => { setPicked(swatch.label); }` | toothSwatches (pelo estado picked) → src/lib/scan-simulation.ts |
| 6 | Mudar a proposta | `src/components/lens-proposal/ProposalResult.tsx:183` | `vai para /clinica/proposta-de-lentes` | — |
| 7 | Mapa do caso | `src/components/lens-proposal/ProposalResult.tsx:184` | `vai para /clinica/mapa-do-caso` | — |
| 8 | Ver histórico por data | `src/components/odontogram/SharedArch.tsx:130` | `vai para /clinica/vistorias` | — |
| 9 | {view.label} | `src/components/odontogram/SharedArch.tsx:136` | `(): void => { inertia.stop(); setYaw(view.yaw); setPitch(view.pitch); setOpen(view.open); setJaw(view.jaw); setResetKey((k) => k + 1); }` | arrowAngles (pelo estado pitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado yaw) → src/lib/viewer-navigation.ts |
| 10 | {item.label} | `src/components/odontogram/SharedArch.tsx:141` | `(): void => { setJaw(item.id); }` | — |
| 11 | Abrir a boca | `src/components/odontogram/SharedArch.tsx:142` | `(): void => { setOpen(!open); }` | — |
| 12 | Frente | `src/components/odontogram/SharedArch.tsx:143` | `(): void => { inertia.stop(); setYaw(0); setPitch(0); setResetKey((k) => k + 1); }` | arrowAngles (pelo estado pitch) → src/lib/viewer-navigation.ts; arrowAngles (pelo estado yaw) → src/lib/viewer-navigation.ts |

## Prova na boca — `/clinica/prova`

- Rota: `src/routes/clinica.prova.tsx`
- Componente principal: `src/components/FitProof.tsx`
- Componentes filhos: `src/components/FitPlanSummary.tsx`, `src/components/paint/PaintNotice.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/case-map-store.ts` | useConfirmedCaseMap |
| `src/lib/case-map.ts` | teethInPlan |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exam-catalog.ts` | scanPair |
| `src/lib/exams.functions.ts` | examFileUrl, listExams |
| `src/lib/fit-case.ts` | LIFT_MAX_MM, caseExams, fitViews, liftLabel, originLabels, readCase |
| `src/lib/fit-defaults.ts` | fitDefaultOrigins |
| `src/lib/fit-planning.tsx` | useFitPlanning |
| `src/lib/painted-arch.ts` | NOT_PAINTED |

**Botões e links (9)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | {label} | `src/components/FitProof.tsx:46` | `change` | — |
| 2 | {item.dentes.join("-")} | `src/components/FitProof.tsx:72` | `() => { pick(index); }` | — |
| 3 | Padrões de folga e contato | `src/components/FitProof.tsx:81` | `vai para /clinica/configuracao` | — |
| 4 | Encaixar a peça | `src/components/FitProof.tsx:160` | `() => { glideLift(lift < 0.01 ? LIFT_MAX_MM : lift, 0, SEAT_MS); }` | LIFT_MAX_MM → src/lib/fit-case.ts |
| 5 | Central de exames | `src/components/FitProof.tsx:186` | `vai para /clinica/exames` | — |
| 6 | Central de exames | `src/components/FitProof.tsx:200` | `vai para /clinica/exames` | — |
| 7 | Ajustar padrões de geração | `src/components/FitPlanSummary.tsx:18` | `vai para /clinica/configuracao` | — |
| 8 | Pintar 7 fotos · {String(state.perExam)} créditos | `src/components/paint/PaintNotice.tsx:26` | `vai para /clinica/odontograma` | — |
| 9 | Faixa INCERTO | `src/components/paint/PaintNotice.tsx:44` | `(): void => { onDoubt(doubt !== true); }` | — |

## Avaliação — `/clinica/avaliacao`

- Rota: `src/routes/clinica.avaliacao.tsx`
- Componente principal: `src/components/ClinicalEvaluation.tsx`
- Componentes filhos: `src/components/EvaluationLocation.tsx`, `src/components/VeneerPricing.tsx`, `src/components/PartialVeneerPreview.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/control.ts` | controlClass |
| `src/lib/evaluation.ts` | brazilLocations, citiesForState |
| `src/lib/partial-veneer.functions.ts` | simulatePartialVeneers |
| `src/lib/pricing-config.ts` | usePricingConfig |
| `src/lib/shade-images.ts` | shadeImage |
| `src/lib/smile-pricing.ts` | simulationPriceLabel |
| `src/lib/treatment-plan.ts` | createTreatmentPlanDraft, simulationOptions |
| `src/lib/veneer-materials.ts` | veneerMaterials |
| `src/lib/veneer-pricing.ts` | brl, cardPlans, ceilReal, mirrorCounts, mirroredTeeth, paymentPlans, quote |

**Botões e links (24)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | {selected ? : null} {shade} Opção 0{index + 1} Antes Simulação {description} {selected ? : | `src/components/ClinicalEvaluation.tsx:34` | `onSelect` | — |
| 2 | Dr. Bruno Esteves Odontologia Estética de Precisão | `src/components/ClinicalEvaluation.tsx:99` | `vai para /` | — |
| 3 | Consulta | `src/components/ClinicalEvaluation.tsx:107` | `(sem onClick direto: formulário ou componente pai)` | — |
| 4 | Consulta | `src/components/ClinicalEvaluation.tsx:108` | `vai para /clinica/consulta` | — |
| 5 | Medidas | `src/components/ClinicalEvaluation.tsx:110` | `(sem onClick direto: formulário ou componente pai)` | — |
| 6 | Medidas | `src/components/ClinicalEvaluation.tsx:111` | `vai para /clinica/medidas` | — |
| 7 | Odontograma 3D | `src/components/ClinicalEvaluation.tsx:113` | `(sem onClick direto: formulário ou componente pai)` | — |
| 8 | Odontograma 3D | `src/components/ClinicalEvaluation.tsx:114` | `vai para /clinica/odontograma` | — |
| 9 | Fotos e exames | `src/components/ClinicalEvaluation.tsx:116` | `(sem onClick direto: formulário ou componente pai)` | — |
| 10 | Fotos e exames | `src/components/ClinicalEvaluation.tsx:117` | `vai para /clinica/exames` | — |
| 11 | Configuração | `src/components/ClinicalEvaluation.tsx:119` | `(sem onClick direto: formulário ou componente pai)` | — |
| 12 | Configuração | `src/components/ClinicalEvaluation.tsx:120` | `vai para /clinica/configuracao` | — |
| 13 | Área restrita Voltar | `src/components/ClinicalEvaluation.tsx:122` | `(sem onClick direto: formulário ou componente pai)` | — |
| 14 | Área restrita Voltar | `src/components/ClinicalEvaluation.tsx:123` | `vai para /acesso` | — |
| 15 | {a.label} | `src/components/ClinicalEvaluation.tsx:213` | `() => { setArch(a.id); invalidatePreparedPlan(); }` | controlClass → src/lib/control.ts; createTreatmentPlanDraft → src/lib/treatment-plan.ts; mirroredTeeth (pelo estado arch) → src/lib/veneer-pricing.ts |
| 16 | {c === 14 ? "Todos" : c} | `src/components/ClinicalEvaluation.tsx:217` | `() => { setMirror(c); invalidatePreparedPlan(); }` | controlClass → src/lib/control.ts; createTreatmentPlanDraft → src/lib/treatment-plan.ts; mirroredTeeth (pelo estado mirror) → src/lib/veneer-pricing.ts |
| 17 | Revisar para envio | `src/components/ClinicalEvaluation.tsx:227` | `` | — |
| 18 | Voltar e editar | `src/components/ClinicalEvaluation.tsx:270` | `() => { setReviewOpen(false); }` | — |
| 19 | Preparar envio | `src/components/ClinicalEvaluation.tsx:271` | `preparePlan` | controlClass → src/lib/control.ts; createTreatmentPlanDraft → src/lib/treatment-plan.ts |
| 20 | Configuração | `src/components/VeneerPricing.tsx:58` | `vai para /clinica/configuracao` | — |
| 21 | {o.label} | `src/components/VeneerPricing.tsx:117` | `() => { setModeLabel(o.label); }` | — |
| 22 | {c.installments}x {c.feeFree ? "Sem juros" : "Com taxa do cartão"} | `src/components/VeneerPricing.tsx:139` | `() => { setInstallments(c.installments); }` | — |
| 23 | {text} | `src/components/PartialVeneerPreview.tsx:35` | `() => { onChange(v); }` | — |
| 24 | {busy ? : }{busy ? "Gerando…" : `Gerar · ${simulationPriceLabel}`} | `src/components/PartialVeneerPreview.tsx:78` | `() => { void generate(); }` | — |

## Consulta — `/clinica/consulta`

- Rota: `src/routes/clinica.consulta.tsx`
- Componente principal: `src/components/ClinicalConsultation.tsx`
- Componentes filhos: `src/components/GumSimulator.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/control.ts` | controlClass |
| `src/lib/cpf.ts` | formatCpf, isValidCpf |
| `src/lib/gum-simulation.functions.ts` | simulateGum, simulateGumVeneers |
| `src/lib/smile-pricing.ts` | gumSimulationPriceLabel, simulationPriceLabel |
| `src/lib/smile-simulation.ts` | simulationMaxBytes, simulationShades, simulationTypes |

**Botões e links (8)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Avaliação clínica | `src/components/ClinicalConsultation.tsx:19` | `(sem onClick direto: formulário ou componente pai)` | — |
| 2 | Avaliação clínica | `src/components/ClinicalConsultation.tsx:19` | `vai para /clinica/avaliacao` | — |
| 3 | Iniciar consulta | `src/components/ClinicalConsultation.tsx:42` | `` | — |
| 4 | (ícone) | `src/components/GumSimulator.tsx:19` | `onToggle` | — |
| 5 | Baixar | `src/components/GumSimulator.tsx:22` | `vai para src` | — |
| 6 | {photo === null ? "Enviar foto" : "Trocar foto"} | `src/components/GumSimulator.tsx:111` | `() => picker.current?.click()` | — |
| 7 | {busy ? : }{busy ? "Gerando…" : "Simular gengiva"} | `src/components/GumSimulator.tsx:112` | `() => { void run(); }` | — |
| 8 | {busy ? : }Simular lentes sobre o resultado | `src/components/GumSimulator.tsx:132` | `() => { void runVeneers(); }` | gumSimulationPriceLabel → src/lib/smile-pricing.ts; simulationPriceLabel → src/lib/smile-pricing.ts |

## Marcar dentes — `/clinica/marcacao`

- Rota: `src/routes/clinica.marcacao.tsx`
- Componente principal: `src/components/odontogram/ToothMarking.tsx`
- Componentes filhos: nenhum

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/scan-marking.ts` | GINGIVA, MARK_JAWS, UNMARKED, clearLabel, exportMarking, jawLabels, labelColor, labelCounts |

**Botões e links (13)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | {l > GINGIVA ? 0 ? css(l) : "transparent" }} /> : null}{name(l)} | `src/components/odontogram/ToothMarking.tsx:55` | `(): void => { setLabel(l); }` | GINGIVA (pelo estado label) → src/lib/scan-marking.ts; UNMARKED (pelo estado label) → src/lib/scan-marking.ts; labelColor (pelo estado label) → src/lib/scan-marking.ts |
| 2 | Voltar ao odontograma | `src/components/odontogram/ToothMarking.tsx:62` | `vai para /clinica/odontograma` | — |
| 3 | {j === "upper" ? "Superior" : "Inferior"} | `src/components/odontogram/ToothMarking.tsx:69` | `(): void => { setJaw(j); setLabel(j === "upper" ? 11 : 41); setPitch(j === "upper" ? 60 : -60); setYaw(0); }` | GINGIVA (pelo estado jaw) → src/lib/scan-marking.ts; GINGIVA (pelo estado label) → src/lib/scan-marking.ts; UNMARKED (pelo estado label) → src/lib/scan-marking.ts; jawLabels (pelo estado jaw) → src/lib/scan-marking.ts; labelColor (pelo estado label) → src/lib/scan-marking.ts; labelCounts (pelo estado jaw) → src/lib/scan-marking.ts |
| 4 | Abrir central de exames | `src/components/odontogram/ToothMarking.tsx:72` | `vai para /clinica/exames` | — |
| 5 | Oclusal | `src/components/odontogram/ToothMarking.tsx:81` | `(): void => { setYaw(0); setPitch(jaw === "upper" ? 60 : -60); }` | — |
| 6 | Frontal | `src/components/odontogram/ToothMarking.tsx:82` | `(): void => { setYaw(0); setPitch(0); }` | — |
| 7 | Lateral | `src/components/odontogram/ToothMarking.tsx:83` | `(): void => { setYaw(90); setPitch(0); }` | — |
| 8 | Gengiva | `src/components/odontogram/ToothMarking.tsx:90` | `(): void => { setLabel(GINGIVA); }` | GINGIVA → src/lib/scan-marking.ts; GINGIVA (pelo estado label) → src/lib/scan-marking.ts; UNMARKED (pelo estado label) → src/lib/scan-marking.ts; labelColor (pelo estado label) → src/lib/scan-marking.ts |
| 9 | Borracha | `src/components/odontogram/ToothMarking.tsx:91` | `(): void => { setLabel(UNMARKED); }` | GINGIVA (pelo estado label) → src/lib/scan-marking.ts; UNMARKED → src/lib/scan-marking.ts; UNMARKED (pelo estado label) → src/lib/scan-marking.ts; labelColor (pelo estado label) → src/lib/scan-marking.ts |
| 10 | Cervical exposta · {label % 100} | `src/components/odontogram/ToothMarking.tsx:98` | `(): void => { setLabel(label > 100 ? label - 100 : label + 100); }` | GINGIVA (pelo estado label) → src/lib/scan-marking.ts; UNMARKED (pelo estado label) → src/lib/scan-marking.ts; labelColor (pelo estado label) → src/lib/scan-marking.ts |
| 11 | {["Fino", "Médio", "Largo"][i]} | `src/components/odontogram/ToothMarking.tsx:101` | `(): void => { setRadius(r); }` | — |
| 12 | Limpar {name(label)} | `src/components/odontogram/ToothMarking.tsx:110` | `clearCurrent` | GINGIVA → src/lib/scan-marking.ts; UNMARKED → src/lib/scan-marking.ts; clearLabel → src/lib/scan-marking.ts; exportMarking → src/lib/scan-marking.ts; jawLabels → src/lib/scan-marking.ts |
| 13 | Baixar marcação | `src/components/odontogram/ToothMarking.tsx:111` | `download` | GINGIVA → src/lib/scan-marking.ts; exportMarking → src/lib/scan-marking.ts; jawLabels → src/lib/scan-marking.ts |

## Medidas — `/clinica/medidas`

- Rota: `src/routes/clinica.medidas.tsx`
- Componente principal: `src/components/PeriodontalMeasures.tsx`
- Componentes filhos: nenhum

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/control.ts` | controlClass |
| `src/lib/periodontal-measures.ts` | biologicalWidthMm, planTooth |

**Botões e links (2)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Voltar à avaliação clínica | `src/components/PeriodontalMeasures.tsx:110` | `(sem onClick direto: formulário ou componente pai)` | — |
| 2 | Voltar à avaliação clínica | `src/components/PeriodontalMeasures.tsx:110` | `vai para /clinica/avaliacao` | — |

## Tomografia — `/clinica/tomografia`

- Rota: `src/routes/clinica.tomografia.tsx`
- Componente principal: `src/components/Tomography.tsx`
- Componentes filhos: nenhum

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/tomography-import.ts` | importTomography |
| `src/lib/tomography.ts` | assembleVolume, windowValue |

**Botões e links (5)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Reconstruir em 3D | `src/components/Tomography.tsx:90` | `() => { setReconstruct(true); }` | — |
| 2 | Centralizar vistas | `src/components/Tomography.tsx:95` | `() => { setReset((key) => key+1); }` | — |
| 3 | Limpar sessão | `src/components/Tomography.tsx:95` | `() => { setSlices([]); setSeries(""); setPremiumFile(null); setError(""); setReconstruct(false); }` | windowValue (pelo estado slices) → src/lib/tomography.ts |
| 4 | Voltar à central de exames | `src/components/Tomography.tsx:102` | `vai para /clinica/exames` | — |
| 5 | Odontograma 3D | `src/components/Tomography.tsx:102` | `vai para /clinica/odontograma` | — |

## Separação — `/clinica/separacao`

- Rota: `src/routes/clinica.separacao.tsx`
- Componente principal: `src/components/ArchSplit.tsx`
- Componentes filhos: nenhum

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/arch-split.ts` | MATCH_OVERLAP, SPREAD_MAX_MM, readSplit, splitExams, splitViews |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exam-catalog.ts` | scanPair |
| `src/lib/exams.functions.ts` | examFileUrl, listExams |

**Botões e links (3)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | {label} | `src/components/ArchSplit.tsx:28` | `change` | — |
| 2 | Central de exames | `src/components/ArchSplit.tsx:183` | `vai para /clinica/exames` | — |
| 3 | Central de exames | `src/components/ArchSplit.tsx:197` | `vai para /clinica/exames` | — |

## Oral Scan — `/clinica/oral-scan`

- Rota: `src/routes/clinica.oral-scan.tsx`
- Componente principal: `src/components/OralScanBridge.tsx`
- Componentes filhos: nenhum

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/device-access.ts` | accessLabels, defaultAccess, featureAccess |
| `src/lib/oral-scan-capture.ts` | coverage, originLabels, originOf, parsePacket, resolveReading, sensors, simulatedPacket |
| `src/lib/oral-scan-store.ts` | storeCapture, useCapture |

**Botões e links (5)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | {tooth} {sensors.map((s) => )} | `src/components/OralScanBridge.tsx:23` | `() => { pick(tooth); }` | — |
| 2 | Usar leitura simulada | `src/components/OralScanBridge.tsx:102` | `() => { storeCapture(simulatedPacket()); setErrors([]); setSelected(11); }` | simulatedPacket → src/lib/oral-scan-capture.ts; storeCapture → src/lib/oral-scan-store.ts |
| 3 | Limpar | `src/components/OralScanBridge.tsx:103` | `() => { storeCapture(null); setSelected(null); }` | storeCapture → src/lib/oral-scan-store.ts |
| 4 | Ver na arcada 3D | `src/components/OralScanBridge.tsx:104` | `vai para /clinica/odontograma` | — |
| 5 | Voltar à central de exames | `src/components/OralScanBridge.tsx:147` | `vai para /clinica/exames` | — |

## Vistorias — `/clinica/vistorias`

- Rota: `src/routes/clinica.vistorias.tsx`
- Componente principal: `src/components/EngineRuns.tsx`
- Componentes filhos: `src/components/ReconstructionHistory.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/engine-comparisons.ts` | CEMENT_RANGE_MM, engineComparisons, versionSummary |
| `src/lib/engine-runs.ts` | FIT_LIMIT_MM, crownFidelity, crownImplant, engineRuns, lensMargin, lensSeat, runSummary, verdictLabels |
| `src/lib/exam-access.ts` | useExamAccess |
| `src/lib/exams.functions.ts` | examFileUrl, listExams |
| `src/lib/reconstruction-log.ts` | jawTrend, readReconstruction, reconstructionExams, trendLabels |

**Botões e links (4)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | Baixar registro | `src/components/EngineRuns.tsx:50` | `vai para `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(run, null, 2))` | — |
| 2 | Baixar comparação | `src/components/EngineRuns.tsx:145` | `vai para `data:application/json;charset=utf-8,${encodeURIComponent(JSON.stringify(item, null, 2))` | — |
| 3 | Central de exames | `src/components/EngineRuns.tsx:161` | `vai para /clinica/exames` | — |
| 4 | {when(item.executadoEm)} | `src/components/EngineRuns.tsx:170` | `() => { setIndex(i); }` | engineRuns (pelo estado index) → src/lib/engine-runs.ts |

## Preços e travas — `/clinica/configuracao`

- Rota: `src/routes/clinica.configuracao.tsx`
- Componente principal: `src/components/PricingSettings.tsx`
- Componentes filhos: `src/components/CatalogPriceSettings.tsx`, `src/components/FitDefaultSettings.tsx`, `src/components/DesignLockSettings.tsx`

**Código do motor que esta tela usa**

| Arquivo | Funções e valores importados |
| :-- | :-- |
| `src/lib/case-map.ts` | lockItems, lockModes |
| `src/lib/control.ts` | controlClass |
| `src/lib/fit-defaults.ts` | clinicFitDraft, exampleFitDefaults, fitDefaultOrigins, updateClinicFitDraft |
| `src/lib/fit-planning.tsx` | useFitPlanning |
| `src/lib/implants.ts` | implantMaterials, implantTypes |
| `src/lib/pricing-config.ts` | resetPricingConfig, savePricingConfig, usePricingConfig |
| `src/lib/treatment-catalog.ts` | complexities, crownMaterials, designContours, designModes, designWraps, extraLabel, implantDiameters, implantLengths, implantMatrix, lensMaterials, lensMatrix, lensShades, lensThicknesses |
| `src/lib/treatment-quote.ts` | brl |
| `src/lib/veneer-materials.ts` | veneerMaterials |

**Botões e links (11)**

| # | Texto na tela | Onde está | Ao clicar | Liga em |
| :-- | :-- | :-- | :-- | :-- |
| 1 | (ícone) | `src/components/PricingSettings.tsx:32` | `(sem onClick direto: formulário ou componente pai)` | — |
| 2 | Voltar à avaliação | `src/components/PricingSettings.tsx:32` | `vai para /clinica/avaliacao` | — |
| 3 | (ícone) | `src/components/PricingSettings.tsx:61` | `() => { edit({ ...draft, tiers: draft.tiers.filter((_, j) => j !== i) }); }` | controlClass → src/lib/control.ts; veneerMaterials → src/lib/veneer-materials.ts |
| 4 | Faixa | `src/components/PricingSettings.tsx:65` | `() => { edit({ ...draft, tiers: [...draft.tiers, { minTeeth: 20, discount: 0.25 }] }); }` | controlClass → src/lib/control.ts; veneerMaterials → src/lib/veneer-materials.ts |
| 5 | {t} | `src/components/PricingSettings.tsx:90` | `() => { edit({ ...draft, card: { ...draft.card, passFee: v } }); }` | controlClass → src/lib/control.ts; veneerMaterials → src/lib/veneer-materials.ts |
| 6 | Salvar | `src/components/PricingSettings.tsx:115` | `() => { savePricingConfig(draft); setSaved(true); }` | savePricingConfig → src/lib/pricing-config.ts |
| 7 | Valores médios | `src/components/PricingSettings.tsx:116` | `() => { resetPricingConfig(); setSaved(false); }` | resetPricingConfig → src/lib/pricing-config.ts |
| 8 | Aplicar ao rascunho da clínica | `src/components/FitDefaultSettings.tsx:51` | `apply` | clinicFitDraft → src/lib/fit-defaults.ts; updateClinicFitDraft → src/lib/fit-defaults.ts |
| 9 | Restaurar exemplos | `src/components/FitDefaultSettings.tsx:52` | `(): void => { setCement(String(exampleFitDefaults.cementMm)); setContact(String(exampleFitDefaults.contactMm)); setPrescribed(false); setApplied(null); setError(null); }` | exampleFitDefaults → src/lib/fit-defaults.ts; updateClinicFitDraft (pelo estado cement) → src/lib/fit-defaults.ts; updateClinicFitDraft (pelo estado contact) → src/lib/fit-defaults.ts; updateClinicFitDraft (pelo estado prescribed) → src/lib/fit-defaults.ts |
| 10 | Ver padrões na prova | `src/components/FitDefaultSettings.tsx:53` | `(sem onClick direto: formulário ou componente pai)` | — |
| 11 | Ver padrões na prova | `src/components/FitDefaultSettings.tsx:53` | `vai para /clinica/prova` | — |
