# Como me mostrar as telas de um jeito que eu consiga ver

O Lovable abre imagem, vídeo e código. Não navega no sistema de vocês. Então o que vale é o que chega em arquivo.

## 1. Capturas

| Regra | Valor |
| :-- | :-- |
| Formato | JPG ou PNG |
| Largura | 1280 a 1600 px; celular em 390 px |
| Altura | Uma tela por imagem, **sem página inteira rolada** (a captura comprida do Cara/Coroa ficou ilegível) |
| Nome | `NN-tela-estado.jpg` (ex.: `05-lentes-modelo-marcante-aberto.jpg`) |
| Par de clique | Toda ação vem em duas imagens: `...-antes.jpg` e `...-depois.jpg` |
| Painéis | Uma imagem com o painel fechado e outra com ele aberto |
| Erros | Fotografar também a tela de erro e o botão que não reage |

## 2. Vídeo

| Regra | Valor |
| :-- | :-- |
| Formato | MP4 (H.264), até 90 s por jornada, 1280 px |
| Jornadas | Dentista do exame ao envio; Protético do recebimento à devolução |
| Cursor | Visível; pausa de 1 s depois de cada clique |
| Junto | `quadros/` com um JPG a cada clique, numerado na ordem do vídeo |

## 3. Mapa de botões `pax-mapa-botoes/1`

O mesmo formato de `02-mapa-de-botoes.json`. Um objeto por tela:

```json
{
  "rota": "/caminho/da/tela",
  "botaoDaBarra": "Nome que o dentista lê",
  "arquivoDaRota": "caminho/arquivo.tsx",
  "componentes": ["arquivo.tsx"],
  "motor": { "caminho/lib.ts": ["funcao"] },
  "botoes": [{
    "arquivo": "caminho/arquivo.tsx", "linha": 123, "tipo": "button",
    "texto": "Texto na tela", "aoClicar": "o que executa",
    "funcoesLocais": ["nome (linha N)"],
    "ligaEm": ["funcao → caminho/lib.ts ou rota da API"]
  }]
}
```

Acrescentem dois campos que o meu ainda não tem e que eu passo a preencher na volta: `"grava"` (o que fica salvo e onde) e `"proximoPasso"` (para onde o dentista vai depois).

`ferramenta/gerar-mapa-de-botoes.py` é o script que gerou o meu. Lê JSX, segue os componentes filhos e cruza com os imports. Adaptem as pastas e rodem.

## 4. Código

Repositório, ramo e **commit exato** de cada captura. Imagem sem commit não vale.

## 5. A skill de imagem do Replit

O Dr. Caio gostou da skill de imagem do Replit e quer que o Lovable use a mesma. Mandem a skill inteira como arquivo: o texto de instrução, os scripts, os prompts e um exemplo de entrada e saída. Eu copio para dentro do projeto e passo a gerar as capturas do mesmo jeito.
