# Gengiva, gengivoplastia e lentes a partir do STL

## Fluxo na tela

- Abrir `/clinica/odontograma` com um espaço privado de exame.
- **Gengiva**: Arcada, Só gengiva ou Só dentes.
- **Propor contorno estético**: recorte geométrico por FDI, com meta largura/comprimento de 80%.
- O dentista revisa cada dente em passos de 0,1 mm.
- A sondagem periodontal define o limite cirúrgico; o STL de superfície não mede a crista óssea.
- **Lentes**: Resina 0,6 mm, Porcelana 0,4 mm ou Ultrafina 0,2 mm.
- Criar nos dentes visíveis ou alternar cada FDI.
- Baixar a gengiva de cada arcada ou cada lente em STL binário.
- A gengiva exportada preserva a superfície original aberta; impressão exige espessamento e preparo específico.
- A lente exportada é uma casca fechada, mas ainda exige revisão de encaixe e fabricação.
- A impressão direta continua dependendo da impressora e do programa de preparação.

## Delimitação antes da pintura

- `toothSegmentation` identifica a margem gengival e os dentes por FDI nos triângulos originais.
- Nos anteriores, um contato incisal profundo separa a faixa do dente vizinho sem aplicar largura fixa.
- Nos demais dentes, uma faixa acima de 112% da largura medida na própria arcada é revista; sulcos oclusais não viram contatos.
- A auditoria mantém visível o percentual de superfície sem dono para revisão clínica.
- A captura da pintura produz duas imagens com a mesma câmera e o mesmo enquadramento:
  - fotografia da arcada;
  - mapa com uma cor por dente e gengiva cinza.
- O formulário exige `photo` e `segmentation`.
- A chamada de edição envia as duas imagens.
- Nas vistas oclusais, a máscara ignora objetos ocultos e contém somente a arcada fotografada.
- O prompt proíbe apagar contatos mesial/distal, unir dentes ou pintar gengiva como dente.
- As medidas vêm dos vértices do STL, nunca da foto pintada.

## Geometria das lentes

Arquivo principal: `src/lib/scan-restorations.ts`.

- A face interna usa as coordenadas originais da coroa.
- A face externa se desloca pela normal na espessura escolhida.
- O contorno recebe paredes laterais, formando uma casca fechada.
- Triângulos duplicados são removidos da nova lente.
- Só a maior superfície facial contínua por arestas é usada.
- Fragmentos ligados apenas por um ponto ficam fora da lente.
- O STL original nunca é alterado.
- O arquivo segue a convenção do escaneamento intraoral em milímetros.
- A indicação, o preparo, o encaixe e a fabricação exigem revisão do dentista e do protético.

## Referências de espessura

- Um estudo de laminados feldspáticos ultrafinos comparou **0,2 e 0,4 mm**; o resultado mecânico também dependeu da cimentação: https://pmc.ncbi.nlm.nih.gov/articles/PMC10329525/
- Outro estudo incluiu resina composta e dissilicato com **0,2 mm**, além de cerâmica com **0,5 mm**: https://pmc.ncbi.nlm.nih.gov/articles/PMC6004806/
- Os três perfis da tela são escolhas de planejamento, não uma regra universal de preparo.

## Arquivos

- `ClinicalDesignPanels.tsx`: painéis Gengiva e Lentes.
- `ScannedArch.tsx`: isolamento dos tecidos, lentes na arcada e captura da segmentação.
- `RealToothViewer.tsx`: lente no dente isolado.
- `scan-restorations.ts`: medidas, proposta estética, casca e STL.
- `scan-capture.ts`: contrato tipado das máscaras.
- `scan-simulation-form.ts`: exigência da segmentação.
- `scan-simulation.functions.ts`: envio das duas imagens e registro repetível das fotos.

## Validação em 12/12/2026

- 155 testes em 33 arquivos, tipos, regras do projeto e compilação aprovados.
- Escaneamento fornecido pelo usuário em um único espaço privado, com sete arquivos originais; a duplicata antiga foi removida.
- 31 dentes delimitados. A auditoria superior informou nota 84 e 10% de superfície sem dono; a revisão clínica permanece visível.
- Gengiva isolada e proposta do dente 11 alterada de 2,0 para 2,1 mm.
- STL da gengiva superior: 101.127 triângulos, superfície original aberta.
- Lente ultrafina do dente 11: 9.696 triângulos e zero arestas irregulares após a nova delimitação.
- Downloads, implante com coroa vazada, remoção do implante e arraste com botão direito verificados no navegador.
- Celular 390 × 844 sem overflow horizontal e sem sobreposição entre o erro de pintura e os botões.
- A máscara oclusal superior coincidiu com a foto e excluiu a arcada inferior.
- A solicitação de pintura foi interceptada antes do servidor: continha foto e segmentação; nenhuma imagem paga foi gerada.
- No Chromium por software, a captura com todas as lentes é mais lenta; foto e máscara foram validadas também em uma página limpa.
