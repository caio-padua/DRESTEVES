# OS 5 STL E OS 5 GLB

STL carrega medida. GLB carrega apresentacao. Nunca medir num GLB nem fabricar a partir dele.
Sao dez ETAPAS, nao dez arquivos: por dente, uma etapa gera varios. No gabarito sairam 43 STL e 5 GLB.
Codigo: `lib/esteira/dez-arquivos.ts`. A ordem e a mesma do seu `src/lib/arch-pipeline.ts`.

```
stl1 -> glb1
stl1 -> stl2 -> glb2 (precisa tambem de glb1)
        stl2 -> glb3
        stl2 -> stl3 -> stl4 -> glb4 -> glb5
        stl2 -> stl5
```

| Etapa | O que tem dentro | De onde vem a forma | Aprova quando |
| :-- | :-- | :-- | :-- |
| stl1 Arcada original | Superior e inferior | Escaneado | Hash igual ao arquivo recebido. Borda aberta aqui e normal |
| glb1 Arcada para girar | As duas arcadas em gesso | Escaneado | Mesmo numero de triangulos do stl1 |
| stl2 Dentes separados | Um solido por dente | Escaneado e completado | Zero aresta aberta, volume positivo, parte completada informada |
| glb2 Arcada colorida | Gengiva e dentes com cor | Escaneado | Um objeto por dente. Cor de foto so com foto do paciente |
| glb3 Dentes clicaveis | Gengiva e um objeto `dente-11`, `dente-12`... | Escaneado e completado | Cada dente sai pelo nome; dente que falta nao aparece |
| stl3 Margem por dente | Tubo fino em volta do dente | Escaneado | Linha continua. Mais de 25% de duvida = CONFERIR |
| stl4 Lente e coroa | Uma peca por dente | Projetado | Solido fechado e prova no arquivo reaberto |
| stl5 Raiz e implante | Dente com raiz e parafuso | ESTIMADO e catalogo | Sempre ILUSTRATIVO. Raiz real so com tomografia |
| glb4 Projeto na arcada | Arcada, pecas, implante e pilar | Projetado | Implante, pilar e coroa como objetos separados |
| glb5 Antes e depois | Grupos `antes/` e `depois/` | Projetado | So mostra o que foi planejado |

## Dente com implante girando fora da arcada

- Dente natural: tirar `dente-NN` do glb3. Ele ja e um solido fechado; nao aparece oco por tras.
- Implante: no glb4, mover juntos `coroa-15`, `pilar-15` e `implante-15`. O nome amarra os tres.
- No glb4 os dentes naturais sao a superficie original aberta, para a lente assentar no lugar certo. Para girar dente natural, usar o glb3.
- Imagem do resultado: `gabarito/previa.png`.

## Numeros do gabarito (boca inventada)

| Medida | Resultado |
| :-- | :-- |
| Dentes separados e fechados | 11 de 11 |
| Lentes 13 a 23 | 6 de 6 ENCAIXA, espaco de 0,05 mm no meio |
| Coroa 26 sobre preparo | REVER: parede de 0,70 mm para 0,80 pedidos |
| Coroa 15 sobre implante | REVER: contato com o 16 a 0,05 mm, conferir se fecha |
| Etapas retidas | Nenhuma |

As duas coroas saem REVER de proposito no gabarito: o seu codigo precisa mostrar o mesmo problema, nao esconder.

## Manifesto

Todo caso leva `manifesto.json`: hash do STL e da separacao, revisao, origem de cada forma, situacao, notas e `liberado: false`.
Se uma etapa nao puder sair, ela vai em `retidos` com o motivo. Arquivo vazio ou de enfeite nunca substitui uma etapa.
