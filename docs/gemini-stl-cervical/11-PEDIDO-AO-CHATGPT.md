# 11 · Pedido do Caio ao ChatGPT (modo Work)

**Repositório:** https://github.com/caio-padua/DRESTEVES (ler `docs/gemini-stl-cervical/` 00 a 11 e `docs/DOCUMENTO-MESTRE.md`)
**Site publicado:** https://drbrunoesteves.com.br/clinica/odontograma (o link privado com o STL do Caio é entregue fora do GitHub)

## Primeiro, confirme
1. Você está no **modo Work**? Se sim, abra o GitHub, leia o código e abra a tela.
2. Liste os arquivos que recebeu (ZIP e/ou GitHub).
3. Explique com suas palavras a dor abaixo.

## A dor (palavras do Caio)
> "Levar uma solução para o doutor Esteves em que, através do STL, eu vejo que é dente, [...] mostrar para o paciente o dente dele com a gengiva pintada [...] 'Nossa, esse doutor tem um aparelho que ele me mostrou meu dente, como vai ficar'. Tem que ter uma ferramenta que mostra como o dente vai ficar depois da lente [...] que já dê a lente pronta, pensando no limite entre os dentes, no encaixe do dente encobrindo a cervical. [...] pegar o STL, criar outro STL com as cores, com tudo, ele já girando [...] Preencher ele."

## O que o Caio quer
- Clicar no dente → ele aparece **inteiro, preenchido, girando** no painel 2, rápido.
- Criar a **lente encaixada exatamente naquele dente** (0,6 / 0,4 / 0,2 mm), respeitando os vizinhos e **cobrindo a cervical**.
- **Antes e depois** para o paciente: dente com gengiva pintada e com a lente.
- **STL derivado**: colorido, preenchido, girável; o original nunca muda.
- Lente pronta para o protético imprimir em 3D.

## Ferramentas que já existem na tela
| Painel | Ferramentas |
| --- | --- |
| Topo | Voltar · Marcar dentes · Fotos e exames · filtros 1 a 6 (Urgência … Manutenção) |
| 1 · Arcadas | Arcada básica / Minha arcada / Arcada premium · Ambas/Superior/Inferior · Boca fechada · Estruturas · Acidentes · Implante · Gengiva (Só gengiva, recorte em mm) · Lentes (Resina/Porcelana/Ultrafina, baixar STL) · Colocar implante (duplo clique) · Paciente/Clínica · Pintar 7 fotos (IA) · Modo apresentação · Centralizar |
| 2 · Dente isolado | Coroa do scan + raiz do atlas · 5°/15° · Giro/Inclinação · Frente · Polpa e canais · Manter fora · Pôr implante · Canal · Renderizar 10 vistas (IA) |
| 3 · Ficha | Avaliação por data · Face · Achados (Dor, Cárie, Lente de contato…) · Anotação · Marcações |
| Rodapé | Orçamento por prioridade |
Movimento: botão direito arrasta, rodinha aproxima, setas giram; sem inércia.

## O que está errado hoje (confirmado no código)
- Dente isolado = **casca aberta** do scan (fita fina) sobre raiz do atlas. Não há preenchimento.
- Só 2 classes (dente/gengiva); **não existe cervical**.
- Clique lento: a cada clique extrai os triângulos do dente entre 100 mil+ e refaz o acabamento, sem cache.
- Lente: já cobre toda a face vestibular com bisel de 0,05 mm (corrigido hoje), mas parte da casca, não do dente preenchido.

## Pergunta para você, ChatGPT
Proponha, etapa por etapa e com teste de aceite:
1. Como preencher cada dente (dente-modelo FDI ajustado ao scan — não "encher a casca", que achatou molar e canino).
2. Como marcar esmalte · cervical · gengiva · base.
3. Como cortar entre vizinhos (mesial/distal, dente terminal).
4. Como gerar a lente encaixada e o antes/depois para o paciente.
5. Como deixar o clique instantâneo (cache, worker, pré-processamento).
6. O que fica no navegador (Lovable) e o que vai para o backend (Replit).
