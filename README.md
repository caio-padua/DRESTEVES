# Dr. Esteves — Odontologia e Estética de Precisão

Site institucional do consultório de odontologia estética do Dr. Bruno Esteves, com foco em
facetas de porcelana e lentes de contato dental. O domínio de produção é
[www.dresteves.com.br](https://www.dresteves.com.br).

Todo o motor do produto (autenticação, cadastros, histórico clínico e agendamentos) pertence ao
**PaxMed**, o backend construído pelo responsável do consultório. Este repositório contém apenas a
camada de apresentação: páginas, formulários, ilustrações e o contrato de envio da avaliação
estética. Não há banco de dados, sessão ou login próprio neste projeto.

## PaxMind · auditoria técnica colaborativa

Material preparado para ChatGPT, Gemini e Replit, com fatos verificados, limites e perguntas de engenharia:

- [Carta aberta aos colaboradores](docs/paxmind/CARTA-CHATGPT-GEMINI-REPLIT.md)
- [Relatório técnico completo](docs/paxmind/RELATORIO-TECNICO.md)
- [Validação desta rodada](docs/paxmind/VALIDACAO.md)
- [Pacote ZIP de auditoria](docs/paxmind/PAXMIND-PACOTE-AUDITORIA.zip)

O pacote não contém STL, fotografias, links ou credenciais privadas de pacientes. Para executar o sistema e os testes, use o repositório completo.

## Rotas

| Rota         | Conteúdo                                                            |
| ------------ | ------------------------------------------------------------------- |
| `/`          | Apresentação completa do consultório, em painéis sobrepostos         |
| `/avaliacao` | Solicitação de avaliação estética em três etapas, com fotos e vídeo  |
| `/acesso`    | Entrada separada para paciente e para clínica (ligada ao PaxMed)     |

## Seções da página inicial

1. **Início** — chamada principal, marca metálica e atalhos para contato e avaliação.
2. **Consultório panorâmico** — ambiente ilustrado com cadeira odontológica moderna e vista da cidade.
3. **Facetas** — apresentação do trabalho em facetas e lentes de contato dental.
4. **Técnica** — materiais, escalas de cor e adesão, em abas (Materiais / Cores / Adesão).
5. **Tecnologia** — galeria de equipamentos que abre imagem e descrição ao passar o mouse, focar pelo teclado ou tocar.
6. **Antes e depois** — casos de facetas e harmonização do sorriso.
7. **Pacientes e amigos** — galeria de personalidades atendidas, com nome e arroba do Instagram.
8. **Depoimentos** — avaliações de pacientes.
9. **Contato e como chegar** — endereço, telefone, WhatsApp, Telegram, Instagram, Google Maps e rotas para Google Maps e Waze.

## Contato do consultório

- **Endereço:** Rua Prefeito Carlos Lopes, 703 — Sala 1412, Helbor Dual Patteo Mogilar
- **Bairro:** Vila Mogilar, Mogi das Cruzes — SP · CEP 08773-490
- **Telefone / WhatsApp:** (11) 96461-9998
- **Instagram:** @dr.esteves
- **Telegram:** contato pelo mesmo número

Endereço, telefone e destinos de rota ficam em um único módulo, `src/lib/clinic-contact.ts`, usado
por todos os botões de contato, pelo mapa e pelos links de navegação. Os canais sociais ficam em
`src/components/SocialLinks.tsx`.

## Materiais e cores apresentados

O catálogo de materiais fica em `src/lib/veneer-materials.ts` e é apresentado como referência
aproximada de tela — a escolha final de shade e material é clínica:

- Resina composta
- Porcelana feldspática
- Dissilicato de lítio
- Zircônia

As escalas de cor exibidas incluem BL1 a BL4 (branco clínico, mais claro ao mais saturado) e
referências da escala A/B, como A1 e B1.

## Avaliação estética

`src/routes/avaliacao.tsx` conduz o pedido em três etapas: **Seus dados**, **Fotos e vídeo** e
**Revisar pedido**.

- Estado e cidade são seletores encadeados com dados oficiais do IBGE
  (`src/data/brazil-locations.json`); trocar o estado limpa a cidade.
- Cada ângulo tem um campo de arquivo próprio e nome estável, para que o backend associe o anexo
  sem deduzir pelo nome do arquivo: `photo_face_front`, `photo_smile_front`, `photo_smile_close`,
  `photo_profile_right`, `photo_profile_left`, `photo_teeth_upper`, `photo_teeth_lower` e
  `video_smile`.
- Cada campo mostra um exemplo ilustrativo de enquadramento até o paciente escolher o próprio
  arquivo; os exemplos nunca preenchem o campo.
- As prévias vivem apenas na memória do navegador, com URLs revogáveis. Nenhum arquivo é enviado
  enquanto o endpoint do PaxMed não estiver conectado.

O contrato multipart completo, os limites de tamanho e as regras de revalidação e privacidade que o
backend precisa aplicar estão em [`docs/paxmed-evaluation.md`](docs/paxmed-evaluation.md).

## Stack

- TanStack Start v1 (React 19, Vite 8) com rotas em `src/routes`
- Tailwind CSS v4 configurado em `src/styles.css`, com tokens de cor, relevo e sombra
- Componentes de interface em `src/components/ui` (Radix UI + shadcn)
- Formulários com react-hook-form e zod; carrosséis com embla-carousel-react
- Ícones de marca social via simple-icons

## Desenvolvimento

```sh
npm install
npm run dev
```

| Comando          | Ação                                                        |
| ---------------- | ----------------------------------------------------------- |
| `npm run dev`     | Servidor local de desenvolvimento                           |
| `npm run build`   | Build de produção                                           |
| `npm run lint`    | ESLint e Oxlint com o conjunto de regras estrito do projeto |
| `npm run test`    | Testes com Vitest                                           |
| `npm run format`  | Prettier em todo o projeto                                  |

Os testes em `src/test` cobrem roteamento, dados de contato, localização da avaliação, catálogo de
materiais e as regras da avaliação.

## Observações

- O mapa do Google Maps usa uma chave publicável apenas em origens sem credenciais; em ambiente
  local e em prévias com credenciais, o bloco mostra um link de rota em vez do mapa embutido.
- As ilustrações de bancada e equipamentos são geradas para o projeto e não contêm livros, textos,
  marcas ou pessoas, para manter o aspecto de ambiente real.
- A sincronização com o Lovable mantém o `main` deste repositório alinhado ao editor.
