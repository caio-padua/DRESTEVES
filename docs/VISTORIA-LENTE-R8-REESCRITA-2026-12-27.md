# Lente R8 reescrita no motor Lovable · 27/12/2026

Motor medido: `840902c`. Registro executado às 02:09 UTC (26/12 às 23:09 em Brasília); repetido às 02:10 UTC, com medidas e STL idênticos.
Tela: `/clinica/vistorias`. Medidas completas e arquivos STL ficam no espaço privado de exames; nenhum escaneamento nem peça de paciente entra no GitHub.

## Resultado

| Etapa | Resultado medido |
|---|---|
| Tentativas | Todos os 20 dentes: 15 a 25 e 35 a 45 |
| Peças construídas | 20 de 20, com volume positivo e sem arestas abertas |
| Folga central independente | 19 dentes a 0,050 mm; 35 a 0,020 mm |
| P95 independente | 0,052 a 0,056 mm; piores pontos até 0,308 mm |
| Prova de bancada | 19 ENCAIXA; 35 AJUSTA (desliza 1 mm) |
| Retenção no eixo de entrada | Zero em todos os 20 dentes |
| Borda fora do próprio dente | Zero nos 20 dentes |
| Cobertura de toda a margem cervical estimada | 0 de 20; pior ponto entre 0,41 e 4,84 mm |
| Folga entre lentes vizinhas | Mínimo 0,437 mm (18 pares; distância vértice–superfície) |

O R8 original construía 13 peças e aprovava 12 pela prova dele. A reescrita constrói 20 e passa 19 nos quatro medidores. Isso não significa 19 peças finais: a cobertura cervical ainda está incompleta em todas.

## Como a ferramenta é ligada

`compileScan` conserva a separação atual → `toothSurfaces` reúne os triângulos originais do dente e a superfície próxima → `seatProven` tenta três eixos → `seatLens` desce uma esfera com a folga e forma a face interna → esfera maior forma o envelope externo → `proveFit` mede FOLGA, ENTRADA, BORDA e BERÇO → a vistoria compara também a face interna contra os triângulos originais por uma régua independente.

Arquivos:
- `src/lib/mesh-query.ts`: árvore de faces, raio e ponto mais próximo com sinal.
- `src/lib/seated-lens.ts`: recorte pelo eixo de entrada, espaço para cimento, envelope externo e peça fechada.
- `src/lib/lens-fit.ts`: prova em quatro medidores e escolha do melhor de três eixos.
- `src/test/seated-lens.test.ts`: testes determinísticos com dente inventado, sem dados de paciente.
- `src/test/vistoria-lente-assentada-real.test.ts`: execução nos 20 dentes reais, com STL e registro JSON privados.
- `src/test/support/real-scan.ts`: régua independente compartilhada com a vistoria anterior.
- `src/data/engine-comparisons/2026-12-27-lente-assentada.json`: comparação de medidas sem nome de paciente, visível no sistema.

## Melhorias sobre a receita R8

- A lente nasce do STL original, não da coroa preenchida.
- Grade regular no eixo de entrada; as faces interna e externa têm a mesma malha de base.
- Testa o eixo radial, o eixo médio da face e a direção intermediária e guarda o melhor medido.
- Para diante de degraus que fecham o caminho de entrada.
- A borda recua para onde existe superfície capturada; um furo interno pode receber uma ponte de até 1 mm, contada no registro.
- Eleva facetas que perderam folga, com teto de 0,3 mm; a prova acusa o que restar fora do perfil.

## Limitações — parte essencial do resultado

1. A separação existente foi preservada. Ao fotografar, o limite superior de alguns incisivos aparece dentro da face vestibular, marcado como gengiva. A lente segue essa divisão e não cobre a cervical inteira. **Não foi corrigida a separação nesta rodada.**
2. BORDA mede abertura e se a borda está sobre o próprio dente. A margem cervical completa é medida separadamente e continua reprovada. Não confundir as duas.
3. O 35 tem região facial curta, folga central menor e desliza 1 mm. Precisa de guia de posição; não foi dado como aprovado.
4. Perfil de bancada: cimento 0,05/0,01 mm, faixa de 0,6 mm, espessura 0,3/0,5/0,6 mm. Limites são os do exemplo R8, não um perfil clínico confirmado.
5. A face externa é envelope geométrico, não o desenho final aprovado pelo dentista. Espessura, forma e acabamento precisam de revisão.
6. Pontes sobre furos são geometria derivada, não anatomia capturada. Existem pontos extremos até 0,308 mm mesmo com P95 pequeno.
7. As 18 distâncias entre lentes são vértice–superfície, não teste exato de interseção entre triângulos. Não foram feitas prova de mordida, impressão ou prova em boca.
8. O Estúdio de Lentes conserva o caminho anterior. Nesta rodada a nova ferramenta foi ligada à execução do motor e à vistoria, não substituiu a tela de desenho nem sua exportação.
9. Nenhuma peça desta vistoria está liberada para fabricação ou uso clínico.

## Repetir

```text
PAXMIND_SCAN_DIR=<pasta privada com upper.stl e lower.stl>
PAXMIND_LENTE_OUT=<pasta privada de resultados>
PAXMIND_REVISION=<commit medido>
bunx vitest run src/test/vistoria-lente-assentada-real.test.ts --maxWorkers=2
```

## Próxima correção necessária

Preservar o ganho de assentamento e corrigir a delimitação cervical da própria arcada antes de transformar estas peças em lentes finais. Não basta aumentar a lente por fora: a face interna precisa seguir a superfície que foi capturada e a margem aprovada.
