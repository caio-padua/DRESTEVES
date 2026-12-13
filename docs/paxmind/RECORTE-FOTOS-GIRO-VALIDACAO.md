# Recorte, fotos salvas e giro 3D — validação

Data: 13/12/2026. Base recebida: `18574511e52728c305ccff633eccc33171d8ceaf`.

## Escopo aplicado

O pacote `PAXMED_Odonto_Auditoria_1857451.md` continha 20 arquivos. O SHA-256 do bloco de patch conferiu com `8a4d3f7b777e72d9bc2117f62a795cb3a07b7131da852937d7c30f5cd0260425`. O comando `git apply` foi recusado pelo ambiente; as mesmas adições e remoções foram aplicadas por edições de arquivo e comparadas linha a linha com o diferencial. Os três arquivos novos também foram conferidos integralmente. Não houve reconciliação adicional porque a base era exatamente a esperada.

- `tissue-review.ts` vincula marcas ao exame, arquivo, SHA-256 e arcada na sessão.
- O compilador preserva os índices do STL ao remover ilhas e aplica rótulos de gengiva, FDI e cervical exposta.
- O esmalte não confirmado não recebe marrom; a textura cervical depende da marca explícita.
- A arcada abre em 3D. As sete fotos existentes ficam sob Fotos salvas, com ocultação reversível local por vista.
- A captura para pintura usa somente as superfícies STL registradas e a mesma câmera da máscara; implantes/planejamento bloqueiam nova pintura.
- Os dois painéis acumulam deltas por atualização funcional, com identidade do ponteiro e delta final.

## Verificação técnica

- TypeScript e build da plataforma: `build OK`.
- Lint: zero erros; permanece o aviso anterior `unicorn(no-empty-file)` em `drizzle/schema.ts`.
- Vitest: **348 testes em 63 arquivos, todos aprovados e nenhum pulado**, com os 32 GLBs públicos do atlas.
- Nenhuma chamada de pintura paga foi acionada.

## Navegador no caso privado existente

O caso abriu direto na malha, com 31 dentes identificados. Não se criou outro espaço de exame e nenhum token entrou no código, relatório ou capturas.

### Tecidos

1. O resultado automático foi capturado em frontal e lateral. O marrom anterior não apareceu, mas o rosa ainda atravessou parte dos incisivos 11 e 21.
2. A gengiva translúcida revelou os dentes opacos e completos; a classificação da superfície, e não a opacidade dental, era o defeito restante.
3. Em Marcar dentes, foram revisadas as superfícies vestibulares do 11 e do 21. O JSON exportou 3.966 índices para o 11 e 4.222 para o 21, todos referentes ao STL de origem.
4. Ao voltar ao odontograma na mesma sessão, as marcas foram aplicadas ao mesmo conteúdo. As capturas frontal e lateral mostram a frente dos incisivos sem o rosa automático. Sob translucidez, permanecem opacos. A ampliação também mostrou pequenas pontas claras acima da margem após a passagem média; uma tentativa com pincel fino marcou uma faixa maior e foi descartada. Esses trechos continuam pendentes de refinamento clínico.
5. Um ponto foi marcado como Cervical exposta · 11. O marrom apareceu somente nesse ponto.

**Limite:** o recorte automático deste STL particular ainda exige revisão manual nos incisivos, e o retoque de bancada não é um contorno final aprovado. Isso não prova correção universal da margem em outros exames. Recarregar a aplicação encerra as marcas em memória; o JSON baixado conserva os índices para auditoria, sem alterar o arquivo original.

### Fotos

- As sete vistas Rosa claro + BL2 foram encontradas habilitadas.
- Direita 90° foi ocultada; Esquerda 90° e as demais continuaram disponíveis.
- Direita 90° foi restaurada e a preferência sobreviveu à reabertura da tela.
- Girar a arcada removeu imediatamente a foto e desenhou a malha no novo ângulo.
- Nenhuma foto foi regenerada ou apagada do armazenamento privado.

### Giro desenhado

- Três gestos independentes de 120 px, 12 movimentos cada: **150° no canvas em cada gesto**.
- Sequência rápida de 16 movimentos de 2 px: **40° no canvas**.
- Após a foto Direita 90°, mais 15° exibiram a malha a **−75°**.
- Dente 11 isolado: oito movimentos totalizando 80 px produziram **100°**.
- Nenhum erro de execução ou console na rodada final.

## Entrega e limites

As capturas privadas e o relatório ficam nos Files, fora do Git. Não houve publicação, deploy, geração paga, envio ao laboratório ou integração externa. A aprovação dos controles não elimina a revisão clínica do contorno nem comprova precisão de fabricação.
