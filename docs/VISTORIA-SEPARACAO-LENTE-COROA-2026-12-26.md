# Vistoria de separação, lente e coroa no escaneamento real · 26/12/2026

Executada em 26/12/2026 às 15:01 (horário de Brasília), sobre o código da revisão `8041a96`.
Registro completo: `src/data/engine-runs/2026-12-26-separacao-lente-coroa.json`. Tela: `/clinica/vistorias`.

## Como repetir

```
PAXMIND_SCAN_DIR=<pasta com upper.stl e lower.stl> \
PAXMIND_VISTORIA_OUT=src/data/engine-runs/<data>-separacao-lente-coroa.json \
PAXMIND_REVISION=$(git rev-parse --short HEAD) \
bunx vitest run src/test/vistoria-lente-coroa-real.test.ts
```

Cada execução gravada nessa pasta aparece na tela, a mais nova primeiro. O escaneamento não entra no repositório.

## Resultado

| Etapa | Medido | Resultado |
|---|---|---|
| Separação | 32 dentes, 32 sólidos fechados | Superior nota 78, não aprovada (espaço sem dono 16/17 e 26/27). Inferior nota 100, não aprovada (rever o 35). |
| Lente, fechamento | 20 dentes × 3 espessuras (0,6 · 0,4 · 0,2 mm) | 60 de 60 fechadas, com volume. |
| Lente, assentamento | face interna contra o esmalte escaneado | Metade dos pontos entre 0,12 e 0,50 mm; 95% dos pontos entre 0,66 e 2,62 mm. Nenhuma dentro de 0,25 mm. |
| Lente, margem | borda cervical contra a margem estimada | Nenhuma completa. Pior ponto entre 1,45 e 4,66 mm. |
| Coroa, fechamento | 32 coroas preenchidas | 32 de 32 fechadas. |
| Coroa, fidelidade | esmalte escaneado acima da cervical contra a coroa | Metade dos pontos entre 0,10 e 0,68 mm; 95% entre 0,53 e 2,15 mm. Nenhuma dentro de 0,25 mm. |
| Coroa, corte de implante | 32 coroas | 32 de 32 fechadas e com material removido. |

## O que a medida quer dizer

- A coroa preenchida é um molde de 48 setores por fatia de altura, guardando o raio mais externo de cada setor (`reconstructTooth` em `src/lib/tooth-reconstruction.ts`). Ela fecha sempre, mas arredonda o relevo. Por isso fica a décimos de milímetro do esmalte real, e mais de 1 mm nos piores pontos.
- A lente testada nasce dessa coroa. Ela herda o afastamento.
- Conclusão: o motor entrega peça fechada e no lugar do dente; não entrega ainda peça que encaixa no dente real.

## Limites desta vistoria

- A lente foi gerada direto da coroa preenchida (`veneerFromTriangles`). A tela escolhe o apoio entre a coroa preenchida e a superfície escaneada (`chooseVeneerSource`) e aplica o desenho do dentista; esse caminho NÃO FOI MEDIDO.
- O corte de implante usou uma peça genérica (cilindro de 2,4 mm, canal de 1,6 mm). A peça do fabricante NÃO FOI TESTADA.
- A coroa anatômica do catálogo, para dente ausente, NÃO FOI MEDIDA: a arcada não tem dente ausente.
- A margem de referência é a estimada pelo motor, não uma margem revisada pelo dentista.
- Nada foi impresso nem provado em boca.

## Próximo passo no motor

Fazer a face interna da lente e a coroa nascerem dos triângulos do escaneamento, usando o preenchimento só para fechar o que o aparelho não captou. A mesma vistoria mede o antes e o depois.
