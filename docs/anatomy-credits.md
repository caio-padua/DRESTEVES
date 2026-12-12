# Créditos da anatomia 3D

## Arcada e dentes

- Base: **BodyParts3D**, © The Database Center for Life Science (DBCLS).
- Licença: **CC BY-SA 2.1 Japan**.
- Fonte original: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html
- Processamento atual: **Dental Scope**, https://github.com/yoosseph/dental-scope
- Arquivos usados: `dental-core-v2.glb` e os 32 GLBs de `anatomy-v2`.
- Modificações da fonte processada: seleção odontológica, transformação de eixos, simplificação com preservação de malha fechada, anatomia interna por dente e compressão meshopt.

## Nervos de referência

- Base dos trajetos: **Z-Anatomy**, Lluís Vinent e colaboradores.
- Licença: **CC BY-SA 4.0 International**.
- Fonte: https://github.com/Z-Anatomy/Models-of-human-anatomy
- Ajuste às maxilas BodyParts3D: Dental Scope, com ICP de similaridade documentado pela fonte.
- Arquivo usado: `dental-neurovascular.glb`.
- O aplicativo mostra somente os nervos orais locais, separados por arcada, com material âmbar.
- Os trajetos superiores alveolares adicionais são identificados como esquemáticos pela fonte. Todo o conjunto é referência anatômica, não medição do paciente.

## Implante e coroa

- A coroa fechada usa as camadas originais de esmalte e dentina coronária do mesmo dente FDI.
- O limite curvo esmalte–cemento e o contato com a gengiva não são substituídos por um corte plano.
- A opção Coroa vazada altera somente a transparência, sem mover ou escalar a coroa.
- Referências clínicas do perfil de emergência:
  - https://pubmed.ncbi.nlm.nih.gov/31815974/
  - https://doi.org/10.11607/prd.3697
  - https://pubmed.ncbi.nlm.nih.gov/20664835/
