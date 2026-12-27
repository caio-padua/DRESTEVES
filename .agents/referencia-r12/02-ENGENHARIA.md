# COMO A MAQUINA FUNCIONA, PASSO A PASSO

Nada deste arquivo usa IA. E geometria: a mesma entrada da sempre a mesma saida.
Unidade: milimetro. Rotulo por triangulo, na ORDEM do STL original: 1 = gengiva, 11 a 48 = dente, 100 + dente = cervical visivel, 0 = sem dono.
Caminhos a partir de `lib/odonto/`.

```
STL -> topologia -> separacao -> revisao humana -> dente fechado
                                        |
                                        +-> margem -> apoio -> lente ou coroa -> prova -> STL relido
```

## 1. Topologia: `segmentacao-tecidos/topologia.ts`, `montarTopologia`

- Entra: 9 numeros por triangulo. Sai: vertices soldados, area, normal, vizinho por aresta e concavidade por aresta.
- Solda pontos a 0,00001 mm. As faces continuam na ordem do arquivo; por isso o rotulo da face i vale para o triangulo i.
- Concavidade positiva = vale. E onde mora o sulco da gengiva e o contato entre dentes.
- Recusa malha vazia ou coordenada invalida.

## 2. Retalhos: `segmentacao-tecidos/retalhos.ts`, `retalhosPorVinco`

- Mede a distancia de cada face ate o vale mais perto. Cada bacia longe dos vales vira um retalho numerado.
- Serve so para a IA apontar um numero em vez de desenhar uma linha. A divisa continua sendo da malha.
- Falha conhecida: retalho que pega dois donos. A IA deve responder "misto".

## 3. Separacao: `segmentacao-tecidos/segmentar.ts`, `segmentarTecidos`

- Conta: cada face tem uma probabilidade de ser dente. Vizinhas puxam uma a outra; no vale esse puxao e fraco, entao o corte cai no vale.
- Vira um sistema linear de solucao unica (gradiente conjugado). Nao ha sorteio.
- Pesos de partida: vale 0,35; pintura 1,5; separacao automatica 0,03; faixa cervical 1,2 mm; semente 1 mm.
- Marca humana entra com peso 10.000 e nunca e vencida.
- Aceita a SUA separacao em `automatico`. Para usar so as pecas, sem esta conta, use `segmentacaoDosRotulos(rotulos)`: troque o 0 de `faceTooth` por 1 e o resto do pacote funciona com o seu `compileScan`.

## 4. Revisao humana: `segmentacao-tecidos/revisao.ts`

- Cada revisao guarda o hash (impressao digital do arquivo) do STL e da separacao, e aponta para a anterior.
- Receita feita para outra revisao e recusada. Assim uma lente nunca nasce da separacao errada.

## 5. Fechar o dente, o "cimento" do dono: `coroa-proposta/proposta.ts`, `completarDente`

- Problema: o escaneamento e uma casca. Falta o lado escondido entre os dentes.
- Conta: poe o dente numa caixa com frente, mordida e largura; lanca raios de dentro para fora em 10.242 direcoes, em volta de uma esfera; onde ha escaneamento, copia; onde nao ha, completa com uma face quase plana, sem invadir o vizinho.
- Sai: solido fechado e, para cada ponto, 1 = copiado, 0 = completado.
- Uso: separar, tirar o dente, girar fora da arcada com implante, medir volume, imprimir modelo.
- PROIBIDO: usar esta forma como face interna de lente ou coroa. Ela completa e alisa. A face interna nasce dos triangulos originais.

## 6. Assentar a lente: `encaixe/assentamento.ts`, `assentar`

1. Escolhe o eixo de entrada que menos prende.
2. Olha o dente por esse eixo e desce uma esfera com raio igual a folga ate encostar.
3. O lugar onde a esfera parou e a face interna. Por isso a folga e medida na perpendicular, inclusive em parede inclinada, e a peca nao prende.
4. A folga cai de 0,05 mm no meio para 0,01 mm na borda, numa faixa de 0,6 mm. Valores de exemplo.
- Ajuste do protetico: `ajustes: [{ ponto, mm, larguraMm }]`. Refaz e mede de novo.
- Voce ja tem a sua versao. Leia esta so para comparar e para trazer o gancho.

## 7. Face externa: `camada-externa.ts`

- Fora = dentro + espessura. Em sulco estreito isso dobraria a parede; so ali uma esfera desce por fora e a peca fica mais grossa.
- O excesso e informado. Se a dobra nao sai, a lente e REPROVADA e nao ha STL.
- `autointersecao-exata.ts` procura parede atravessando parede, triangulo contra triangulo.

## 8. Prova: `encaixe/prova-de-encaixe.ts`, `provarEncaixe`

| Medidor | Pergunta |
| :-- | :-- |
| FOLGA | Sobra espaco para o cimento sem tocar no dente? |
| ENTRADA | Entra e sai sem prender? |
| BORDA | A borda caiu na linha planejada? |
| BERCO | Tem lugar certo ou desliza? |

- Mede o STL REABERTO, nunca a memoria. Sem limite no perfil, o resultado e SEM_PROVA, nunca verde.

## 9. Forma da coroa: `coroa-proposta/proposta.ts`, `proporCoroa`

Ordem: (a) o proprio dente antes do preparo, se houver; (b) o dente do outro lado, espelhado; (c) modelo anatomico.
Ajusta a largura ao espaco, mede o contato dos dois lados e diz quanto esticou. So a forma de fora.

## 10. Parte de dentro da coroa: `coroa-proposta/por-dentro.ts`, `coroaSobreApoio`

- Apoio pode ser o dente preparado (`apoioDoPreparo`) ou o pilar do implante (`apoioDoPilar`). A conta e a mesma.
- De um ponto fundo no eixo, os MESMOS raios vao ao apoio e a forma de fora. Por isso uma superficie nunca cruza a outra.
- Se a parede prenderia, abre espaco ali e informa a porcentagem.
- Se faltou espessura, a peca sai REVER, com o lugar e a medida. O programa nao engrossa escondido.
- Em pilar, `canalMm` abre o acesso do parafuso.

## 11. Mordida e ponte: `mordida.ts` e `ponte.ts`

- A arcada oposta precisa estar na posicao de mordida do proprio exame. So mordida parada; movimento e NAO TESTADO.
- Ponte: duas coroas com UM eixo, dente suspenso, base longe da gengiva e unioes. A soma dos solidos usa `manifold-3d`, que voce ja tem.
- Area minima da uniao e vao maximo vem do fabricante. Sem eles, nunca passa de REVER.

## 12. O que a boca inventada ensinou

A coroa do 26 foi feita duas vezes, antes e depois da revisao humana simulada:

| | Gengiva e dente certos | Parede mais fina da coroa |
| :-- | :-- | :-- |
| Sem revisao | 97,2% da area | 0,03 mm |
| Com revisao | 99,5% da area | 0,70 mm (o exemplo pede 0,80) |

Licao: 97% de acerto parece bom e ainda estraga a peca, porque o erro mora na margem. Meca a MARGEM em milimetro, nao so a area.
A revisao simulada mexeu em 39% da area. E muito para uma pessoa. Diminuir isso e trabalho a fazer, nao resultado a mostrar.
