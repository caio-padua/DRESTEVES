# Atualizacao do motor-dresteves no Manager (ensaio do Claude, 27/12/2026)

De: DRESTEVES 513c887 (copia atual no Manager). Para: DRESTEVES 11b62e7.
Base do Manager: ramo homologacao/paxmed-modelo-2b, commit 4de52515.
Destino: artifacts/padcom/src/motor-dresteves/ (mesmos caminhos).

O que foi feito: copia literal, com o prefixo @/ trocado por @/motor-dresteves/.
filled-tooth.ts foi juntado em tres pontas para manter o ajuste local fonteDeModelo. Sem conflito.

Provado fora do Replit, com as bibliotecas do DRESTEVES:
- antes: 187 testes passam, 4 pulados
- depois: 231 testes passam, 4 pulados
Os cinco arquivos de assinatura do motor (arch-compiler, tooth-reconstruction, arch-teeth, tooth-fill, tissue-projection) nao mudam.

Nao provado: compilacao do padcom inteiro, tela aberta, exame real, banco.
Falta instalar no padcom: manifold-3d 4.0.0 (usada por implant-crown-boolean.ts).
Falta atualizar: ORIGEM.json (commit e hashes) e MOTOR_REVISAO_REFERENCIA.
seated-lens.ts, lens-fit.ts e mesh-query.ts entram como biblioteca: nenhuma tela os usa ainda, nem no DRESTEVES.

| Acao | Arquivo | SHA-256 (inicio) |
| :-- | :-- | :-- |
| JUNTAR | components/odontogram/filled-tooth.ts | 5673aef77bdb |
| SUBSTITUI | components/odontogram/lens-work.ts | 26b5ac8730ce |
| SUBSTITUI | components/odontogram/lens.worker.ts | ef24c1523027 |
| NOVO | components/odontogram/piece-neighbours.ts | c5b890304558 |
| SUBSTITUI | components/odontogram/reformed-lens.ts | 8bd23e4aa710 |
| NOVO | lib/arch-pipeline.ts | 5fc173e7cca3 |
| NOVO | lib/exam-catalog.ts | 6f4bee9ecb24 |
| NOVO | lib/fit-case.ts | 8b143642320f |
| NOVO | lib/fit-defaults.ts | 42bec7d051b4 |
| NOVO | lib/fit-planning.tsx | 344e5babbe72 |
| NOVO | lib/implant-crown-boolean.ts | 39eecf8edcbb |
| NOVO | lib/implant-crown-frame.ts | ba8859e6bc8b |
| NOVO | lib/lens-fit.ts | ddb9fcdb42a5 |
| NOVO | lib/mesh-query.ts | 52e51b758e1d |
| NOVO | lib/photo-views.ts | dccc79050355 |
| SUBSTITUI | lib/review-delivery.ts | 2f59f0c8dc21 |
| SUBSTITUI | lib/review-package.ts | 4980b90b116e |
| SUBSTITUI | lib/scan-restorations.ts | efd569e4e626 |
| NOVO | lib/seated-lens.ts | 7e7da5ce2b17 |
| SUBSTITUI | lib/veneer-margin-fit.ts | ca7cfeeb2f22 |
| SUBSTITUI | lib/veneer-profiles.worker.ts | c644ef424c78 |
| NOVO | test/configured-generation.test.ts | add593019e80 |
| NOVO | test/fit-case.test.ts | cb3debf051a7 |
| NOVO | test/fit-defaults.test.ts | 2fd77bf30456 |
| NOVO | test/implant-crown-boolean.test.ts | e3e8e4001c8f |
| NOVO | test/photo-views.test.ts | d6b06cf66b3b |
| NOVO | test/seated-lens.test.ts | dc852fd18aac |
