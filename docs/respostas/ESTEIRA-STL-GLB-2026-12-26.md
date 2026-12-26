# Esteira dos arquivos da arcada — 26/12/2026

Regra única: **a tela mostra, o STL mede e fabrica.** Lente e coroa saem sempre do STL, nunca do GLB.
Tudo nasce do escaneamento real e das fotos reais do paciente. Atlas e dente de modelo servem só de referência de anatomia.

## O que o Manager tinha (lido em `e9d28539`, `manifesto-tipos.ts`)

| Posição | Definição do Replit |
|---|---|
| STL1 | original da arcada |
| STL2 | superfícies de estudo |
| STL3 | projeto individual do dente |
| STL4 | peça de estudo e fabricação |
| GLB1 | cockpit leve da arcada |
| GLB2 | plano em camadas (prévia) |
| GLB3 | projeto, margens, contatos e implantes |
| GLB4 | antes e depois |

Problema: a lista é fechada e conferida por manifesto, mas não diz **quem depende de quem** nem **o que o paciente precisa mandar**.

## Sequência nova — 5 STL + 5 GLB, em ordem de construção

```text
ESCANEAMENTO ──▶ STL1 arcada original ──▶ GLB1 arcada para girar
                      │
                      ▼
                 STL2 dentes separados, um por dente (só pela forma do escaneamento)
        ┌─────────────┼──────────────────┬──────────────────┐
        ▼             ▼                  ▼                  ▼
 GLB3 clicáveis   STL3 margem       STL5 raiz e implante   GLB2 arcada colorida ◀── FOTOS DE BOCA
                      ▼
                 STL4 lente ou coroa ──▶ PROTÉTICO
                      ▼
                 GLB4 projeto sobre a arcada
                      ▼
                 GLB5 antes e depois ◀── FOTOS DE ROSTO
```

Correção de 26/12/2026: no primeiro desenho o STL2 vinha depois do GLB2, e a falta de uma foto de boca travava dentes separados, margem, lente e implante. A vistoria provou que o motor separa e numera os 32 dentes só pela forma do escaneamento. Agora a foto só dá cor (GLB2) e o antes e depois (GLB5); nada de medida ou fabricação espera foto.

| Arquivo | Para quê | Quem usa |
|---|---|---|
| STL1 | superior e inferior como vieram do scanner, nunca alterada | toda medida |
| GLB1 | cópia leve para girar | dentista e paciente |
| GLB2 | cor das fotos sobre a arcada real | dentista e paciente |
| STL2 | um arquivo fechado por dente, com número | dentista e protético |
| GLB3 | tocar, girar, retirar dente, acidentes anatômicos | dentista |
| STL3 | linha da gengiva e cervical exposta por dente | protético |
| STL4 | peça por dente; face interna copia o dente | protético, fabricação |
| STL5 | raiz prolongada pela anatomia do dente e implante no eixo | dentista |
| GLB4 | lentes, coroas e implantes no lugar | dentista e protético |
| GLB5 | sorriso atual e planejado | paciente |

Diferenças para a lista do Replit: STL2 passa a ser **dentes separados** (antes "superfícies de estudo"); a margem ganha arquivo próprio (STL3); raiz e implante ganham o STL5; a arcada colorida pelas fotos ganha o GLB2; cada arquivo declara de que depende.

## Fotos

- Tela `/clinica/fotos` neste projeto: cada foto gravada numa vista. Os 12 nomes de vista do Manager foram mantidos (`fotos-clinicas.ts`).
- Vistas novas: `superior-afastado`, `inferior-afastado`, `detalhe-dente`, `fora-da-arcada`.
- Só fotos do grupo "Dentes e gengiva" alimentam a cor. Foto de rosto alimenta apenas o antes e depois.
- Código: `src/lib/photo-views.ts`, `src/lib/arch-pipeline.ts`, testes em `src/test/photo-views.test.ts`.

## Comando para o Replit

> Adote a sequência de `docs/respostas/ESTEIRA-STL-GLB-2026-12-26.md` do DRESTEVES: 5 STL + 5 GLB, na ordem do desenho. Crie um perfil novo no manifesto (não mexa em `legado` nem `exp`). Aceite as quatro vistas novas de foto. Construa primeiro GLB2 (arcada colorida com as fotos de dentes e gengiva) e STL2 (um dente por arquivo, nas duas arcadas), e mostre os dois numa tela que eu abra e gire. Entregue hash, endereço da tela e 3 linhas: o que funciona, quantas fotos entraram por vista, o que falta.

## Limites

- A tela diz se o **material** de cada arquivo está completo; não afirma que o arquivo foi gerado.
- Vistas das 27 fotos foram classificadas por leitura visual; lado direito/esquerdo pode trocar se a câmera espelhou.
- Faltam as fotos lateral direita, lateral esquerda, oclusal superior e oclusal inferior.
