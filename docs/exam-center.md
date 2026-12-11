# Central privada de exames — fase de teste

## Entrega
- `/clinica/exames`: fotos, arquivos categorizados, pedidos e recebimento vinculado.
- `/clinica/odontograma`: modelo básico, escaneamento real e opção premium não ativada; controles compartilhados e apresentação ampliada.
- Estruturas no escaneamento abre grupos internos: superfície, dente/raiz de referência, planejamento e limites das estruturas internas. O atlas selecionado por FDI aparece em painel separado e gira independentemente.
- Arquivos do proprietário importados pela própria tela: ZIP, upper/lower, três mordidas, ficha do laboratório e solicitação PDF.

## Segurança
- Bucket `clinical-exams` privado, limite de 50 MB; nenhuma leitura anônima direta.
- Tabelas com RLS, sem grants de cliente; o servidor verifica a capability de 256 bits e validade antes de acessar workspace/exame.
- Credencial entra no fragmento do link, é removida do endereço e fica somente na sessão da aba; nunca commitá-la nem enviar para analytics.
- SHA-256 da credencial no workspace, expiração em 30 dias; expiração bloqueia acesso, não apaga arquivos automaticamente.
- Links de arquivos duram 5 minutos. Upload assinado direto para Storage; servidor confirma existência, tamanho e escopo antes de registrar.
- Login PaxMed não alterado. A exceção Cloud existe só nesta fase aprovada; migrar arquivos, autorização e pedidos ao PaxMed posteriormente.

## Limites clínicos
- STL mostra superfícies, não tomografia. Nenhuma raiz, nervo ou osso é inferido.
- Arcadas alinhadas no sistema original, com mesma transformação de apresentação. Separação vertical serve à inspeção, não reproduz movimento mandibular clínico.
- Dentes do STL não foram segmentados individualmente. Os achados/dentes extraídos do atlas básico não representam segmentação da arcada real.
- Planejamento permite registrar canal, extração, implante, ponte, coroa e lente na ficha FDI. Não modifica o STL nem simula cirurgia. Cores Marfim/Gesso claro alteram toda a superfície; não recuperam cor original nem separam gengiva.
- Premium exibe status não ativado, sem simular cobrança ou afirmar reconstrução nova.
- Exportar o STL original não garante imprimibilidade. Base, reparo, unidades e preparação dependem do equipamento e devem ser conferidos no programa da impressora.
- Pedidos registrados e baixados em TXT, sem assinatura ou envio externo; PDF solicitado do doutor permanece disponível como original.
- Triagem por formato/nome sugere categoria; DICOM e imagens genéricas exigem confirmação. Não há diagnóstico por imagem nem visualização volumétrica DICOM nesta entrega.

## Verificações
- Testes: 71 passando, incluindo 8 de categorias, limites, payload STL e correspondência superior/inferior e classificação de ponte em reabilitação.
- Navegador: importação real, vistas frontal/lateral/oclusal, giro direito diagonal, giro livre esquerdo, setas, separação, alternância de fontes e apresentação.
- Download STL SHA-256 idêntico ao arquivo enviado.
- Pedido criado, baixado e concluído por upload; fotografia separada com visualização.
- URL pública de STL rejeitada; capability inválida não mostra dados.
- Desktop 1280×1800 e celular simulado 390×844, sem transbordamento; não testado em aparelho físico nem impressora.
- Grupos de Estruturas, escolha de referência 11, polpa/canais, giro independente, mudança de cor e registro de ponte conferidos no navegador com o exame privado real; opções internas sem transbordamento em 390 px.

## Referência de classificação
https://pmc.ncbi.nlm.nih.gov/articles/PMC8474138/
