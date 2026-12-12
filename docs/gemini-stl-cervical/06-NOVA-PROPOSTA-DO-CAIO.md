# Nova proposta do Caio · 12/12 20:13–20:17 (palavras dele + entendimento)

## Pedido 6 · 20:08 (palavras do Caio, trecho)
> "cervical é raiz a raiz ela está dentro da gengiva […] quando ela vai diminuindo ali […] quando fica uma ranhura estranha com não ficar homogêneo é heterogêneo heterogêneo é sinal de que ali é cervical então inclusive na imagem renderizada ele tem que deixar um pouco mais acastanhado ali pra mostrar que é cervical e o dente mais perolizado […] o padrão hoje da odontologia cobrir a cervical Então já vai dar em décimos de milímetro o dente só que ele tem que ser preenchido a lente aliás vai ter que ser preenchida"

## Pedido 7 · 20:13
> "Se você quer dar um dente preenchido a partir de um STL, você tem que andar pra trás. […] Pra ter o conceito de um foguete, você tem que ter a ideia básica, conceitual, até que uma criança aprenda."

## Pedido 8 · 20:14
> "Qual a espessura entre o côncavo e o convexo? […] Você calcula o preenchimento. E já tira a diferença do revestimento entre o côncavo e o convexo. A partir do preenchimento, você faz o corte entre um dente e o outro. Aí você vai ter o dente real, o corte simulado […] se você corta sem estar preenchido antes o dente, na hora de colocar no painelzinho […] você perde parâmetros."

## Pedido 9 · 20:17
> "Toda vez que você vai cortar, você tem que olhar o lado esquerdo e o lado direito. Se for o dente final, não tem um dos lados. Você já tem que calcular isso. Então a IA vai simular. Se o protético simula, como é que a IA que tem mais precisão não sabe simular?"

## Regras novas (consolidadas)

| # | Regra |
| --- | --- |
| R1 | Cervical = raiz exposta; sinal no STL: dente afina + superfície **heterogênea/ranhurada**. |
| R2 | Render: cervical **levemente acastanhada**; coroa/lente **perolizado padrão**. |
| R3 | Lente **cobre a cervical**, é **sólido preenchido**, medida em **décimos de mm**. |
| R4 | **Preencher primeiro, cortar depois.** Nunca cortar casca vazia. |
| R5 | Corte entre dentes olha **vizinho esquerdo e direito**. **Dente terminal** (último da arcada ou ao lado de ausência) tem **um lado livre**: a face distal é inteira simulada. |
| R6 | Resultado: **dente real (superfície vista) + corte simulado (contato/interior)**. |
| R7 | Lente: **côncavo** = face que encosta no dente; **convexo** = face externa; distância = 0,2 / 0,4 / 0,6 mm. |
| R8 | IA deve simular como um protético simula, com precisão maior. |

## O que o Lovable respondeu (honesto)
- Concorda com R1–R7.
- Ressalva: o dente natural escaneado **não tem parede côncava interna**; o STL é uma superfície só. O volume interno vem do **dente modelo do mesmo FDI** ajustado.
- Ressalva: modelo de imagem não produz milímetros; **IA enxerga e decide, cálculo mede**. Pergunta aberta aos revisores: existe IA que gere/ajuste geometria 3D com precisão de 0,1 mm?

## Pipeline atualizado (pedido: criar de uma vez)

```text
1 Aprimorar STL
2 Classificar: esmalte · cervical · gengiva · base   (IA multivista + heterogeneidade da superfície)
3 Preencher TODOS os dentes na arcada inteira        (dente modelo FDI ajustado ao visto)
4 Cortar entre vizinhos                              (olha esquerda e direita; terminal = 1 lado livre)
5 Dente isolado = real + corte simulado  → painel 2
6 Lente = côncavo (cópia do dente+cervical) / convexo (+0,2|0,4|0,6 mm), afinando na margem
7 Render: cervical acastanhada, coroa perolizada     → painel da direita
8 Exportar STL de cada dente e de cada lente; GLB colorido da arcada
```

### Regra de corte com vizinhos (proposta de código)

```ts
type Side = "mesial" | "distal";
type Neighbour = { tooth: number | null; contact: "touching" | "gap" | "none" };
// none = dente terminal ou vizinho ausente → face inteira vem do dente modelo
function cutPlan(tooth: number, present: Set<number>): Record<Side, Neighbour>;
// touching: plano/superfície de corte = mínimo de área na região fundida, entre os dois dentes CHEIOS
// gap: sem corte, faces já separadas
// cada lado recebe a forma do dente modelo do mesmo FDI onde o scan não viu
```
