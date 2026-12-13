# Recuperação da coroa anatômica e reforma de lentes

## Escopo integrado

- Base conferida: `9cbed11`, sem alterações locais antes da aplicação.
- Manifesto do anexo: 42 arquivos TypeScript/TSX, 26 novos e 16 modificados; todos os hashes de origem e destino conferidos.
- Documento mestre: duas inserções previstas no anexo, complementadas pelo resultado desta integração.
- Acréscimo posterior ao anexo: ativar **Colocar implante** oculta a foto pintada e mantém a arcada 3D; desligar restaura a foto. A regra está testada em `src/test/arch-paint-implant.test.tsx`.
- Nenhuma publicação, cobrança, conexão externa, migração ou escrita de banco realizada.

## Arquitetura

- `anatomical-proposal.ts` e seus trabalhadores escolhem a proposta por contralateral aproveitável, próprio dente reconstruído ou catálogo FDI. `DesignCrown` e o exportador compartilham a mesma origem; a caixa genérica não substitui anatomia indisponível.
- `piece-state.ts` e `PiecePicker.tsx` mantêm sete peças compatíveis com o contexto, rascunhos por exame/FDI/perfil e a janela de duplo clique inferior a 700 ms no mesmo dente e exame.
- `LensStudio.tsx`, `reformed-lens.ts`, `lens-work.ts` e `lens.worker.ts` separam encaixe e face externa, com Preservar, Suavizar, Reparar, contornos e retorno incisal condicionado ao suporte. As versões vivem apenas na sessão.
- `veneer-coverage.ts` mede as duas direções entre a referência cervical estimada e a borda interna; `RealToothViewer` apresenta o maior desvio sobre a geometria.
- `review-package.ts`, `review-geometry.ts` e `ReviewDelivery.tsx` geram STL de revisão e, somente após versão salva, validação e confirmação da mesma revisão, ZIP local com STL, GLB colorido e manifesto JSON com unidades e hashes.
- A segmentação suspeita impede aprovação automática. Fechamento topológico sozinho não comprova ausência de autointerseções, adaptação cervical ou precisão clínica.

## Verificação técnica

- 32 GLBs públicos do catálogo baixados em área temporária; formato, tamanho e os 32 SHA-256 conferidos com o anexo.
- `bun run lint`: aprovado, mantendo somente o aviso herdado de arquivo vazio em `drizzle/schema.ts`.
- Vitest: **338 testes aprovados em 60 arquivos**, nenhum pulado. Inclui os 32 modelos e espelhamentos, tempos de 600/699/700 ms, contextos de clique, versões, margem, bloqueios e pacote ZIP válido de controle.
- Compilação automática da prévia: `build OK`.
- `git diff --check`: sem erros.

## Prévia privada

A arcada autorizada foi exercitada em Chromium nos dentes 11, 23 e 26, incluindo peça isolada, arcada, vista apical, origem da coroa, implante, retorno incisal, reforma, V1/V2, downloads de revisão, maior desvio e larguras de 390/768/1.440 px.

Os relatórios, hashes e capturas desse exame ficam somente nos Files privados do proprietário, fora do Git. A restauração da V1 foi idêntica byte a byte; a liberação privada ao protético permaneceu bloqueada pela inspeção geométrica e cervical.

## Limites que permanecem

- Conferir separação/numeração, altura incisal e contatos no escaneamento original antes de aceitar qualquer proposta.
- Revisar trechos cervicais pendentes e autointerseções; o caso privado não foi liberado ao laboratório.
- O ZIP positivo foi validado com a malha de controle dos testes; nenhum pacote privado foi liberado ou enviado.
- Persistência, Portal do Laboratório, Exocad, impressoras, Gemini, Replit e cobrança continuam para etapas posteriores.
- Não se declara precisão clínica, convexidade universal, folga física uniforme nem prontidão para impressão.
