# PaxMind · Fechamento técnico das Etapas 2 e 3

## Escopo autorizado

Conferir o giro, proteger a margem cervical e a face palatina do dente preenchido, manter a rosca do implante no lado ósseo e unificar a lente entre arcada, painel isolado e STL. Sem trocar o STL original, alterar login/armazenamento ou ligar serviços do Replit.

## Giro

- `viewer-navigation.ts` já usa 1,25° por pixel; mantido conforme o critério mínimo do pedido.
- `draggedAngles` aplica o delta inteiro; zero movimento não altera os ângulos. Os controles de rotação não usam amortecimento/inércia.
- Teste adicional preserva sensibilidade mínima de 1,25°/pixel.

## Dente preenchido

- `tooth-fill.ts` fixa uma máscara antes do primeiro deslocamento: vértices não moldáveis, margem original com `pz <= baseZ + 0.15` e face palatina com `ny < -0.25`.
- Essa máscara vale na atração, nas três passadas de difusão do deslocamento e nas quatro passadas de relaxamento. Impede que vizinhos movam um vértice com peso de atração zero.
- A palatina usa a superfície do atlas do mesmo FDI, sem puxar fragmentos do scan. Não há recorte do STL original.
- `AtlasCrownFill` conserva `seamToRoot` como fechamento anatômico explícito posterior: não é uma passada de suavização. Esse selamento continua ajustando o colo à superfície da raiz.
- Testes com margem deslocada (`baseZ = 2`) e adjacência ativa, além de scan palatino espúrio.

## Implante e colar

- `implant-geometry.ts` constrói o corpo roscado em milímetros e incorpora a inclinação antes de limitar os vértices à plataforma local `Y <= 0`.
- O eixo local Y do implante vira Z no referencial do dente; a plataforma está em Z = -2 mm relativamente ao colo normalizado. Portanto a rosca permanece em Z <= -2 mm. Apenas o colar transmucoso e a conexão entram na região coronária.
- O topo do colar possui dois semieixos independentes (largura e profundidade); sua base permanece circular e não deforma a rosca.
- Atlas: contorno cervical projetado no referencial do implante. Scan: centro e extents robustos da faixa cervical da mesma coroa preenchida mostrada no painel, com 94% das dimensões para assentamento; não da casca original que pode conter fragmentos.
- `scanImplantSeat`, em `filled-tooth.ts`, fornece o mesmo centro/eixo/semieixos aos dois painéis. Na arcada são restaurados `baseZ` e a transformação original do dente.
- Testes exercitam o corpo roscado de todos os tipos do catálogo nos dois sinais de inclinação e verificam base circular/topo elíptico.
- A inspeção lateral conserva irregularidades no encontro cervical da coroa/raiz. O colar elíptico não reproduz um contorno cervical festonado completo por setor e não deve ser descrito como selamento perfeito.
- Essas relações são geométricas de apresentação; não validam planejamento cirúrgico, disponibilidade óssea ou posição de nervos do paciente.

## Lente única

- `extractScanCrown` retirava uma altura robusta da coroa para normalizar o colo a Z = 0, mas não devolvia essa altura. Agora `ScanCrown.baseZ` mantém esse valor.
- A arcada antes usava a superfície original e a transformação do dente sem restaurar a altura. Painel fechado e download usavam a coroa preenchida; painel aberto podia usar outra fonte.
- `loadScanVeneer` passa a ser o caminho comum dos dois painéis e do download, com uma coroa preenchida e um mesh por scan, FDI e espessura. O corpo `JawScan` é estável e compartilhado pela arcada e pelo painel isolado.
- `veneerArchMatrix` compõe `toothMatrix × translate(0,0,baseZ)` sem alterar a peça nem o STL. A transformação de enquadramento do painel (escala/centro/giro de apresentação) não é gravada no STL.
- O STL continua sendo uma peça individual em milímetros, no referencial normalizado do dente. Igualdade significa os mesmos vértices e triângulos, não a mesma posição de câmera entre telas.
- Falha de carregamento não exporta uma lente de outra fonte: aparece mensagem junto ao download.
- Imagens anteriormente renderizadas pertencem ao mesmo scan e ao mesmo estado de implante/lente/coroa; não escondem um plano alterado. Não foram geradas novas imagens pagas nesta rodada.
- Teste com transformação não identidade verifica retorno da altura, preservação da matriz e igualdade de cada coordenada serializada no STL.

## Verificação

- 201 testes aprovados em 37 arquivos; análise estrita sem erros. Aviso do arquivo gerado vazio preservado sem alterar o arquivo.
- Navegador: giro 1,25°/pixel nos dois eixos e reset; dente 11 real em frente/lateral; identidade de cada vértice/triângulo da lente nos dois painéis e no STL; 10.724 triângulos e zero arestas irregulares no arquivo baixado. Implante 11 com rosca no lado ósseo e colar elíptico confirmado nas duas cenas. Larguras 390/768 sem transbordamento; nenhuma exceção de execução na rodada aprovada.
- Capturas finais revisadas da arcada em 3D, sem sobreposição das fotos antigas, e do dente 11 em frente/lateral, lente e implante. Uma tentativa anterior de carregar fotos preexistentes retornou erro de serviço; a repetição carregou as fotos. Nenhuma mudança na pintura/armazenamento de fotos foi realizada.
- Compilação da plataforma aprovada depois das últimas mudanças de código.
- Nenhum microserviço de segmentação foi implantado; não se confirmou segmentação perfeita em qualquer paciente ou tempo universal de 3–5 segundos.
- Autenticação multi-tenant, licenças, venda de protocolos e HOF continuam aguardando a integração PaxMed. O contexto de apresentação da Etapa 1 permanece preservado.

## Código para auditoria externa

`PAXMIND-ETAPAS-2-3-CODIGO-COMPLETO.md` contém 20 arquivos completos de fontes e testes; `viewer-navigation.ts` está incluído como referência confirmada, sem alteração. O material não contém STL, fotos ou links privados do paciente.
