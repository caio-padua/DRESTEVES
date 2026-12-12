# Conceitos-base · do zero ("voltar para trás até a definição")

## 1. O arquivo

| Termo | Definição |
| --- | --- |
| **STL** | Lista de triângulos (3 pontos x,y,z em mm cada). **Sem cor, sem nome, sem "dente" ou "gengiva".** |
| **Malha** | O conjunto desses triângulos formando uma superfície. |
| **Normal** | Seta perpendicular a cada triângulo; diz para onde a superfície "olha". |
| **Casca aberta** | O escaneamento só vê a superfície externa. Não há interior, nem raiz, nem lado de baixo. |
| **Escaneamento ruim** | Buracos, triângulos duplicados, ruído (superfície "enrugada"), pontas soltas, regiões borradas onde o aparelho não alcançou (entre dentes e na cervical). |
| **STL aprimorado** | Novo arquivo derivado: buracos fechados, ruído reduzido, triângulos regulares. O original fica intacto. |
| **GLB / 3MF** | Formatos 3D que **guardam cor**. Usados para o modelo colorido girável. |
| **FDI** | Numeração dos dentes: 11–18, 21–28 (superior), 31–38, 41–48 (inferior). |

## 2. O dente

| Parte | Definição | Como aparece no STL |
| --- | --- | --- |
| **Coroa (esmalte)** | Parte branca e brilhante, fora da gengiva. | Superfície convexa, lisa, mais larga. |
| **JAC · junção amelocementária** | Linha onde o esmalte termina e começa a raiz (cemento). | Leve "pescoço": o dente afina. |
| **Raiz** | Parte que fica dentro do osso e da gengiva. Todo dente tem. | Não aparece no STL saudável. |
| **Colo / região cervical** | O "pescoço" do dente, perto da JAC. | Faixa estreita, côncava, onde o scan costuma borrar. |
| **Faces** | Vestibular (frente), lingual/palatina (trás), mesial e distal (lados), incisal/oclusal (borda/topo). | Cada face com uma direção de normal. |
| **Contato** | Onde um dente encosta no vizinho. | Região fundida no STL: o scan não separa os dois. |

## 3. CERVICAL · definição do Caio (com o Dr. Esteves) — **a mais importante**

> "É a raiz exposta, a raiz todo dente tem. Só que a cervical […] é a raiz que está inserida dentro da gengiva internamente, porém a gengiva subiu por fatores mecânicos, álcool, estresse, ela fica exposta. Então a lente tem a função de cobrir a cervical […]. Então a lente não vai recobrir o dente somente. Vai recobrir a cervical."

Em tópicos, para a IA e para o código:

- **Normal (saudável):** a gengiva cobre a raiz. A margem gengival fica perto da JAC.
- **Recessão gengival:** a gengiva "sobe" (retrai) por escovação forte, trauma mecânico, álcool, fumo, estresse/bruxismo.
- **Cervical exposta:** a parte da **raiz** que deveria estar dentro da gengiva e agora aparece.
- **Onde fica:** entre o **fim do esmalte (JAC)** e o **início da gengiva (margem gengival atual)**.
- **Como reconhecer:**
  - mais **estreita** que a coroa (o dente "afina");
  - superfície **côncava** ou com degrau/entalhe (às vezes uma lesão em cunha);
  - **sem brilho de esmalte**, cor mais **amarelada/opaca** na foto;
  - no STL, textura diferente e mais **ruído/borrão**;
  - altura variável por dente: de 0 mm (sem recessão) a vários mm.
- **Por que importa:** a **lente deve cobrir coroa + cervical exposta**, terminando na margem gengival, não no meio do dente.
- **Regra lógica:** se a IA sabe delimitar a gengiva e sabe delimitar o esmalte, **o que sobra entre os dois é cervical**.

## 4. A gengiva

| Termo | Definição |
| --- | --- |
| **Margem gengival** | A borda da gengiva que abraça o dente. Curva, nunca reta. |
| **Zênite** | Ponto mais alto (superior) / mais baixo (inferior) da curva da margem em cada dente. |
| **Papila** | Gengiva em "triângulo" entre dois dentes. |
| **Sulco** | Pequena fenda entre gengiva e dente (sondagem mede). Não aparece no STL. |
| **Gengivoplastia** | Recortar a margem para nova forma. Segue a curva do zênite, nunca um corte reto horizontal. |
| **Gengiva sem dentes** | Gengiva com o "buraco" (alvéolo simulado) onde cada dente estava. O contorno do buraco = margem gengival + cervical. |

## 5. A lente (laminado)

| Perfil no sistema | Espessura nominal | Observação |
| --- | --- | --- |
| Resina | 0,6 mm | Mais grossa, reparável |
| Porcelana | 0,4 mm | Intermediária |
| Ultrafina | 0,2 mm | Mínima estudada (feldspática 0,2 mm) |

- Cobre a **face vestibular** do dente, **da borda incisal até a margem gengival**, incluindo a **cervical exposta**.
- **Afina** até quase zero na margem (não termina em degrau).
- Lateralmente vai até perto do **contato**, sem invadir o vizinho.
- Cada lente é uma peça **fechada** (sólido imprimível), uma ao lado da outra.

## 6. O implante

- Substitui a **raiz** dentro do osso. A coroa fica por cima, na altura da gengiva.
- Para posicionar, o sistema precisa saber **onde a raiz começa** = cervical/JAC daquele dente.

## 7. Por que isso parece "tomografia" mas não é

- Tomografia mede o interior (osso, raiz real).
- Nosso modelo: **superfície real do STL + interior e raiz simulados** a partir do atlas anatômico do mesmo número FDI.
- No teste: tratado como simulação, sem bloqueios.
