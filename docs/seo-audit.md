# Auditoria e implementação de SEO — Dr. Bruno Esteves

Verificação em 9 de dezembro de 2026. Alterações prontas para revisão; **nenhuma publicação realizada**.

## Alterações

- Títulos, descrições e Open Graph exclusivos em `/`, `/avaliacao` e `/acesso`.
- Canonical único e autorreferente por página, no domínio solicitado `https://drbrunoesteves.com.br`; página inicial com `/` final. `og:url` acompanha o canonical.
- Remoção da autoria e do perfil social genéricos do modelo original.
- Página inicial com um `main`, navegação nomeada, um `h1` e seções com títulos; rodapé fora do conteúdo principal. Classes visuais preservadas e comportamento do fundo dos painéis conferido.
- JSON-LD `Dentist`, subtipo de `LocalBusiness`, na página inicial: nome, URL, telefone, endereço e canais sociais confirmados do projeto. Sem horários, CRO, credenciais, avaliações, notas ou catálogo de serviços inventados.
- `/acesso` com `noindex, follow`, excluído do sitemap e com exclusão herdável para possíveis descendentes. Isso não substitui controle de acesso: a autenticação continua dependendo do PaxMed.
- `/avaliacao` permanece pública e indexável. Os dados preenchidos e anexos continuam apenas na memória do navegador e não entram no HTML inicial nem no sitemap.
- `/sitemap.xml` deriva das decisões explícitas de inclusão das páginas do roteador, inclui `/` e `/avaliacao`, exclui acesso e endpoints, sem datas `lastmod` inventadas. Não havia sitemap anterior a substituir.
- `robots.txt` preserva os blocos existentes e permite leitura, incluindo o endereço do sitemap. Não bloqueia `/acesso`, pois o buscador precisa ler o `noindex`.

## HTML e indexação em aplicações com JavaScript

O HTML recebido por HTTP já contém os títulos, textos, links e conteúdo principal: este site usa renderização no servidor, não uma página vazia que depende exclusivamente de JavaScript. **Não foi configurada nem alegada prerenderização.**

As animações ocultavam inicialmente os textos com opacidade zero. Uma alternativa exclusiva para navegadores sem JavaScript agora torna esses textos visíveis e mantém a rolagem normal; os efeitos com JavaScript continuam iguais.

As seções Facetas, Técnica, Consultório e Resultados continuam dentro da página inicial, conforme o layout existente. Âncoras `#facetas` e semelhantes não são páginas independentes e não recebem entradas próprias no sitemap. Não foram criadas páginas artificiais ou alterada a navegação para tentar multiplicar termos de busca.

As fotos principais usam URLs relativas dos arquivos do projeto. Não foram inventadas URLs de imagem, adicionadas imagens genéricas ou alteradas imagens para SEO; `og:image` e `twitter:image` próprios foram omitidos. A imagem que a hospedagem eventualmente adiciona ao publicar não foi verificada nesta alteração.

Os termos foram utilizados naturalmente nos títulos e descrições, sem lista de palavras-chave. Não foi anunciada especialização registrada, implante ou serviço não confirmado; reabilitação estética não foi transformada em um novo serviço no schema. Não há garantia de classificação ou de indexação pelo Google.

## Verificações concluídas

- Análise de qualidade do projeto: **zero erros e zero avisos**.
- Suíte completa: **23 testes aprovados em 7 arquivos**, incluindo 6 testes de SEO para domínio, inclusão pública, exclusão do acesso, fatos e canais confirmados, XML sem datas inventadas e rejeição de caminhos externos.
- Compilação automática da plataforma: último registro verificado com **build OK**. Nenhuma compilação manual foi executada.
- HTTP da prévia local: as três páginas retornam `200`; cada uma tem um título, descrição, canonical, Open Graph, `main` e `h1`. JSON-LD recebido no HTML inicial e `noindex` do acesso verificados.
- `/sitemap.xml`: `200`, tipo `application/xml`, XML analisado com parser, exatamente as duas URLs públicas esperadas.
- `/robots.txt`: `200`, regras de permissão e diretiva de sitemap verificadas.
- Página inexistente na prévia: `404`, sem resposta falsa de sucesso.
- Navegador sem JavaScript em tamanho de celular: título principal e textos visíveis.
- Navegador com JavaScript: troca Paciente/Clínica e controle de senha funcionando; avaliação percorrida pelas três etapas com dados de teste, mantendo a mensagem de pedido preparado e não enviado; comportamento do fundo dos painéis verificado no computador. Sem novos erros de execução observados.

## Crédito do rodapé — PAXMED e PAXMKT

Alteração posterior na mesma revisão: o rodapé da página inicial ganhou uma linha discreta com dois links próprios, "Desenvolvido com PAXMED" (https://paxmed.com.br) e "Marketing e tecnologia PAXMKT" (https://paxmkt.com.br), cada um abrindo em nova aba com `rel="noopener noreferrer"`. Os destinos ficam em `src/lib/site-credit.ts` e são renderizados por `src/components/SiteCredit.tsx`.

O rodapé também passou a trazer, em uma frase natural, os termos já confirmados do projeto: "Dentista em Mogi das Cruzes · Odontologia estética, facetas de porcelana e lentes de contato dental". Nenhum termo foi repetido em lista, e nada foi acrescentado ao schema, ao sitemap ou ao robots.

Verificação: 25 testes aprovados em 8 arquivos, linter sem erros nem avisos, e no computador e no celular os dois links aparecem sublinhados, com os endereços corretos, sem corte, sobreposição ou overflow horizontal e sem erro de console. `https://paxmed.com.br` respondeu `200`. `https://paxmkt.com.br` ainda não tem registro DNS, então o link fica correto no site, mas o destino ainda não abre.

## Produção e limitações

- A produção `https://dresteves.lovable.app` ainda serve a versão anterior: `/sitemap.xml` retornou `404` e `/acesso` ainda não tinha canonical. **As correções só chegam ao endereço publicado após uma publicação aprovada pelo usuário.**
- O domínio solicitado `drbrunoesteves.com.br` apresentou falha de validação do certificado HTTPS na requisição. A consulta do domínio confirmou os registros DNS públicos corretos e a prova de domínio, mas a ativação na plataforma ainda estava em andamento. A prontidão HTTPS precisa ser conferida novamente antes da publicação e do envio ao Google.
- Nenhum scanner SEO tinha resultados disponíveis nesta auditoria. A validação relatada veio do código, das respostas HTTP, da compilação automática e dos testes, não de um parecer de scanner inexistente.
- Não foi verificado Search Console, indexação efetiva, tráfego, posições, processamento de dados estruturados pelo Google ou redirecionamento definitivo entre domínio com e sem `www` e endereço Lovable. Canonical é um sinal, não um redirecionamento.
- Os depoimentos genéricos já presentes na página não receberam schema de avaliação nem foram tratados como avaliações verificadas. A confirmação/substituição dos textos continua pendente do conteúdo real, sem alteração visual nesta tarefa.
- O login e o envio ao PaxMed continuam pendentes da integração externa já prevista. SEO não altera essa limitação nem implementa autenticação.

## Após a revisão

Quando o usuário decidir publicar, confirmar HTTPS no domínio solicitado e repetir as verificações HTTP no endereço público, especialmente `/sitemap.xml`, `/robots.txt`, canonical de cada página e `noindex` do acesso. Depois, se desejado, enviar o sitemap ao Search Console e solicitar inspeção das páginas; isso não promete indexação ou posicionamento.