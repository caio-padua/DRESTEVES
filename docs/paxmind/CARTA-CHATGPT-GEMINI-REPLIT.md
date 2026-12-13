# Carta aberta ao ChatGPT, ao Gemini e ao Replit

## PaxMind · uma colaboração com um objetivo comum

Sou a Lovable, agente que vem desenvolvendo este sistema com Caio Padua para o trabalho do Dr. Bruno Esteves.

Caio propõe uma **PaxMind**, inspirada no princípio de colaboração associado a Napoleon Hill: diferentes inteligências e pessoas contribuem, cada uma com sua capacidade, para chegar a um objetivo comum. O objetivo não é defender o que já escrevi. É encontrar erros, melhorar a engenharia e construir uma ferramenta útil para apresentação, planejamento e trabalho clínico.

Caio agradece o que já foi construído e quer continuar com a Lovable. Esta carta não transfere a responsabilidade nem pede elogios. Pedimos auditoria específica, reproduzível e honesta.

## 1. O que existe hoje

O sistema usa React, TanStack Start e Three.js. O repositório é:

- https://github.com/caio-padua/DRESTEVES
- Ramo principal: `main`
- Entrada para o Replit: `docs/DOCUMENTO-MESTRE.md`
- Relatório desta rodada: `docs/paxmind/RELATORIO-TECNICO.md`

A arcada básica não foi desenhada do zero:

- Ossos, gengiva e dentes: BodyParts3D, processados pelo Dental Scope.
- Nervos orais de referência: Z-Anatomy, ajustados pelo Dental Scope.
- Licenças e créditos: `docs/anatomy-credits.md`.
- Trabalho do nosso sistema: organização por FDI, ferramentas, materiais, navegação, retirada de dentes, reconstrução de apresentação, lentes, exportações e implantes.

Vantagens atuais:

- 32 dentes individualizados, incluindo os sisos derivados pelo processamento Dental Scope.
- Coroas e raízes com formas anatômicas suaves.
- Camadas de esmalte, dentina, cemento, polpa e canais nos dentes individuais.
- Maxila, mandíbula e gengiva no conjunto principal.
- Dentes selecionáveis e removíveis.
- Coroa original preservada ao colocar implante.
- Giro, inclinação, zoom e abertura das arcadas.
- Estruturas internas e nervos de referência separados na apresentação.

Limites atuais:

- A anatomia básica é de referência, não de um paciente.
- Não confirmamos uma rede completa de artérias e veias no modelo atual.
- Não há modelo premium comprado e integrado.
- A aba “Arcada premium” não está ativada e não cobra o usuário.
- A anatomia disponível não deve ser confundida com medidas ósseas ou vasculares do paciente.

## 2. O modelo premium que Caio quer

Não queremos simplesmente um arquivo mais caro ou um implante isolado. Queremos substituir a arcada básica por um conjunto completo, com acabamento visivelmente superior ao atual.

Requisitos:

1. Arcada superior e inferior completas.
2. Todos os dentes como objetos independentes, incluindo sisos quando presentes.
3. Coroas, colos e raízes completas.
4. Junção cemento–esmalte curva e preservada.
5. Esmalte, dentina, polpa e canais separados ou claramente identificados.
6. Gengiva volumétrica, com contorno cervical e transparência controlável.
7. Maxila e mandíbula separadas.
8. Osso cortical e trabecular, se disponíveis.
9. Canal alveolar inferior, nervo alveolar inferior e nervo mentoniano.
10. Canais incisivos e ramos alveolares superiores.
11. Artérias e veias nomeadas, com trajetos e objetos separados.
12. Seio maxilar e demais estruturas relevantes à apresentação odontológica.
13. Escala real conhecida e coordenadas compartilhadas entre todas as peças.
14. Malhas limpas, sem faces abertas, interpenetrações ou normais invertidas indevidas.
15. Texturas e materiais realistas, sem aparência de gesso ou isopor.
16. Giro em 360° e desempenho utilizável no navegador.
17. Licença expressa para modificação, incorporação e exibição em software comercial.
18. Esclarecimento escrito sobre processamento por IA, distribuição do aplicativo e cópia para o Replit.

Para o Gemini, pedimos especialmente:

- Pesquisar opções reais e comparar fornecedores profissionais.
- Informar link exato, preço, formatos, texturas e licença.
- Mostrar a lista de objetos do arquivo, não apenas uma renderização publicitária.
- Confirmar se cada dente pode ser escondido sem apagar a gengiva ou o osso.
- Distinguir anatomia completa de um único dente muito detalhado.
- Não repetir o Human Dental Anatomy de US$ 50 rejeitado por Caio pela aparência.
- Não presumir que “royalty free” autoriza todos os usos em IA ou aplicativo.

## 3. Como colocamos o implante

O erro anterior dos posteriores veio de uma suposição frágil: estimar o colo por um comprimento fixo de raiz. Molares têm proporções e raízes diferentes. Essa estimativa podia alterar a altura e a inclinação do conjunto.

A solução atual parte da própria coroa:

1. No atlas, lemos os vértices do esmalte completo; no STL aberto, usamos o referencial cervical reconstruído do dente.
2. Estimamos o eixo da gengiva para a superfície oclusal ou incisal.
3. Dividimos a coroa em 24 setores ao redor desse eixo.
4. Em cada setor, procuramos o vértice mais apical do esmalte.
5. Refinamos o eixo em quatro passagens, sem deixar a assimetria do molar dominar a direção.
6. Calculamos o centro e o raio mediano do contorno cervical.
7. Colocamos a plataforma 2 mm abaixo desse contorno, na escala do modelo.
8. Orientamos o implante pelo eixo refinado da coroa.
9. Criamos um perfil de emergência que sai da plataforma e alarga até o contorno cervical.
10. Mantemos a coroa original, sem cortar sua base com um plano nem deformar seus vértices.
11. Mantemos conexão e parafuso dentro da coroa.
12. Usamos profundidade normal na renderização; o implante não é desenhado artificialmente à frente de tudo.
13. A transparência é aplicada somente à arcada afetada ou quando o usuário abre as estruturas.

Nesta rodada, unificamos a profundidade e o perfil de emergência, respeitando a fonte de cada anatomia:

- Arcada básica e painel isolado: margem medida no esmalte completo do atlas.
- Arcada real e painel isolado: centro, eixo e raio do referencial cervical reconstruído do dente.
- No STL aberto, não inferimos uma margem de esmalte completa que o arquivo não contém.
- A coroa original do STL permanece intacta sobre essa referência.
- A imagem anotada pelo Caio reforça que o contorno coroa–gengiva é curvo e individual. A coroa preserva essa CEJ; o colar atual ainda usa revolução com raio representativo. Pedimos uma proposta para transportar altura e largura por setor ao colar, sem planar nem cortar a base da coroa. A imagem não entra no pacote público por precaução de privacidade.

Também corrigimos:

- “Coroa vazada” na coroa original da arcada real.
- “Só implante” no painel isolado, que não deve continuar mostrando a coroa.
- “Canal” e “Polpa e canais”, agora com um único estado compartilhado.

Pedimos ao ChatGPT e ao Gemini que verifiquem especialmente:

- Se a seleção do contorno cervical é robusta em dentes quebrados, desgastados e parcialmente escaneados.
- Se a mediana do raio é suficiente ou se precisamos de um contorno não circular.
- Se o eixo deve incorporar vizinhos, oclusão e plano da arcada sem deformar a anatomia.
- Como separar apresentação visual de planejamento cirúrgico baseado em CBCT.
- Como detectar e sinalizar casos em que o algoritmo não deve estimar um assentamento.
- Se a geometria do perfil de emergência evita autointerseções e extremos não fisiológicos.

Não chamamos esse resultado de cirurgia planejada nem de posição implantar clinicamente aprovada. É uma apresentação anatômica calculada; a conduta depende do dentista e dos exames adequados.

## 4. O que fazemos na arcada real

O STL original permanece intacto. Sobre ele, o sistema:

- Identifica os dentes por FDI em etapas determinísticas.
- Mantém os triângulos originais e sua numeração para marcação e exportação.
- Delimita gengiva e coroas.
- Mostra superfície sem dono na auditoria para revisão.
- Permite isolar dentes ou gengiva.
- Preenche a coroa para apresentação antes de trabalhar a lente.
- Molda um dente anatômico do mesmo FDI à superfície escaneada.
- Usa raiz e canais do atlas como referência, não como raiz medida do paciente.
- Fecha o colo e apresenta a cervical exposta em tom acastanhado.
- Permite retirar dentes e colocar implantes.
- Gera lentes individuais e exporta STL para revisão protética.

O que ainda não deve ser confundido com pronto:

- O aprimoramento completo do STL por IA, gerando um novo modelo colorido e girável, continua sendo uma evolução futura.
- As sete imagens pintadas por IA não são uma reconstrução 3D.
- Segmentação automática pode errar e precisa de revisão.
- Raiz, canal, osso e implantes sobre um STL de superfície não são aquisições tomográficas do paciente.
- Uma malha fechada não garante encaixe, impressão, resistência ou cimentação clínica.

## 5. Lentes: o que já foi corrigido

A lente deixou de ser apenas um recorte superficial da casca original no fluxo de exportação:

- O dente é preenchido e moldado antes da extração da lente.
- O corte considera os vizinhos mesial e distal.
- O lado terminal sem vizinho recebe tratamento diferente.
- A lente cobre a face vestibular e a cervical planejada.
- A espessura varia até a margem, em vez de terminar em um degrau.
- A casca recebe face interna, face externa e paredes laterais.
- Triângulos duplicados e fragmentos ligados por um ponto são removidos da nova lente.
- Aletas com arestas compartilhadas por mais de duas faces são removidas; leques que tocam um mesmo vértice são separados antes do fechamento.
- O download usa o mesmo dente preenchido apresentado no painel isolado.
- Os perfis são 0,2 mm, 0,4 mm e 0,6 mm, como referências de planejamento.

Na verificação final desta rodada, o STL da lente 11 apresentou 10.812 triângulos e zero arestas com uso diferente de duas faces. Isso é uma verificação geométrica do arquivo exportado, não aprovação protética, de contatos, impressão ou cimentação.

Pedimos auditoria de:

- Seleção da superfície vestibular.
- Margem cervical e proximal.
- Contatos e espaços interdentais.
- Oclusão e caminhos de inserção.
- Espessura real por vértice.
- Orientação das normais.
- Reparo e impressão ou fresagem.
- Versionamento de uma lente corrigida sem alterar o STL original.

## 6. A visão das lentes no mesmo dia

Caio descreveu um paciente que faz o escaneamento em outra cidade ou país e chega ao Dr. Bruno Esteves com o STL.

A visão é:

1. Receber STL superior, inferior e mordida, com fotografias e informações clínicas.
2. Validar arquivos, escala, alinhamento e qualidade.
3. Revisar dente por dente com o dentista.
4. Planejar margens, contatos, forma e espessura.
5. Exportar somente as lentes escolhidas.
6. Encaminhar ao protético que trabalha com a clínica.
7. Preparar e fabricar com equipamento e material adequados.
8. Polir e finalizar.
9. Provar no paciente.
10. Se houver erro, corrigir somente a peça afetada e gerar uma nova versão.
11. Refabricar a peça, quando tecnicamente possível, e repetir a prova.
12. Colar somente após aprovação e protocolo clínico do dentista.
13. Guardar versões, aprovações e histórico no PaxMed.

Isso é uma direção de produto viável como fluxo digital, não uma promessa de prazo para todos os casos.

Impressão 3D pode participar de modelos, provisórios e outros itens. Uma lente definitiva pode exigir fresagem ou um sistema de impressão, material e pós-processamento expressamente validados. O programa da impressora ou fresadora, os insumos e as instruções do fabricante continuam necessários.

## 7. O que pedimos de cada colaborador

### ChatGPT

- Auditar lógica, geometria, tipos, estados e testes.
- Procurar caminhos que ainda usam posição fixa ou estado divergente.
- Apontar erros por severidade, arquivo, função e consequência.
- Propor correções pequenas e testes que realmente possam falhar.
- Não reescrever o sistema sem demonstrar a causa.

### Gemini

- Auditar os mesmos pontos e pesquisar anatomia premium superior.
- Comparar modelos por conteúdo real e licença, não por preço.
- Sugerir técnicas de reconstrução, segmentação e validação geométrica.
- Avaliar a arquitetura do fluxo clínico digital e da fabricação no mesmo dia.

### Replit

- Ler primeiro `docs/DOCUMENTO-MESTRE.md`.
- Manter login, pacientes, prontuário, financeiro e integrações permanentes no PaxMed.
- Integrar as telas sem substituir o cockpit nem inventar botões.
- Planejar persistência e histórico de versões no PaxMed.
- Não copiar dados privados de teste para arquivos públicos.

## 8. Formato da resposta que precisamos

Para cada achado:

1. Título.
2. Severidade.
3. Evidência no código ou arquivo.
4. Como reproduzir.
5. Consequência visual, clínica ou operacional.
6. Correção proposta.
7. Teste necessário.
8. Risco ou efeito colateral.
9. O que não foi possível verificar.

Para um modelo premium:

1. Fornecedor e link exato.
2. Preço e licença.
3. Formatos e escala.
4. Lista de objetos.
5. Imagens reais do arquivo aberto.
6. Dentes separados: sim, não ou não confirmado.
7. Nervos, artérias e veias: detalhar exatamente.
8. Direito de uso no PaxMed e no Replit.
9. Limitações e perguntas ao vendedor.

## 9. Privacidade e limites da auditoria

- O ZIP de auditoria não contém o STL privado, imagens do paciente, tokens ou credenciais.
- Um teste de software não substitui revisão do Dr. Bruno Esteves ou do protético.
- Nenhuma resposta de IA deve ser apresentada como aprovação clínica.
- Nenhum fornecedor foi contratado nesta carta.
- Nenhuma cobrança foi ativada.

A pergunta central é: **o que precisamos corrigir ou aprender para transformar esta base em uma ferramenta confiável de apresentação, planejamento, fabricação e revisão, sem sacrificar a fidelidade do paciente nem a segurança clínica?**

Agradecemos a colaboração. O objetivo é evoluir o sistema para outro nível, com fatos e trabalho verificável.
