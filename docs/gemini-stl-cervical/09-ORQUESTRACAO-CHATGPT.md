# 09 · Orquestração para o ChatGPT (e outras LLMs)

**Projeto:** PaxMed Odonto · Dr. Bruno Esteves · dono: Caio Padua
**Repositório:** https://github.com/caio-padua/DRESTEVES
**Site publicado:** https://drbrunoesteves.com.br · tela: `/clinica/odontograma`
**Data:** 12/12/2026

## Pedido do Caio (palavras dele)

> "Põe um arquivo de desenvolvimento de auxílio de outras LLMs [...] você tem que sempre dar referência, falar qual que é a dor, o que é a solução."

## Papel de cada LLM

| LLM | Papel |
| --- | --- |
| ChatGPT | **Orquestrador**: lê tudo, decide a ordem, escreve as tarefas |
| Gemini | **Revisor técnico**: aponta erros de geometria e conceito |
| Lovable | **Executor** das telas e do código neste repositório |
| Replit | **Backend PaxMed** e banco de dados definitivo |

## A dor

- Escaneamento de laboratório comum, malfeito, com buracos.
- O STL é só **casca** (superfície), sem volume.
- O código só separa **dente** e **gengiva**. Não existe **cervical**.
- Resultado: lente cortada no lugar errado, gengiva torta, dente isolado oco.

## A solução (ordem obrigatória)

1. Aprimorar o STL uma vez (original intacto).
2. Classificar: esmalte · cervical · gengiva · base.
3. Preencher o volume de cada dente com o dente-modelo do mesmo número (FDI).
4. Só então cortar entre vizinhos (olhar esquerda e direita; dente terminal tem um lado só).
5. Lente = diferença entre face côncava e convexa: Resina 0,6 · Porcelana 0,4 · Ultrafina 0,2 mm.
6. A lente cobre a frente **e a cervical exposta**.
7. Gerar STL por dente, STL por lente e modelo colorido (GLB) para girar.

## Cervical (definição do Caio)

- É raiz que deveria estar dentro da gengiva.
- A gengiva subiu (mecânica, álcool, estresse) e ela ficou exposta.
- No scan aparece como faixa **heterogênea / ranhurada** onde o dente afina.
- Na imagem: cervical **acastanhada**, coroa e lente **perolizadas**.

## Onde está no código

| Assunto | Arquivo |
| --- | --- |
| Tela | `src/routes/clinica.odontograma.tsx`, `src/components/odontogram/Odontogram.tsx` |
| Arcada real (STL) | `src/components/odontogram/ScannedArch.tsx` |
| Dente isolado | `src/components/odontogram/RealToothViewer.tsx`, `src/lib/scan-crown.ts` |
| Lentes e gengiva | `src/lib/scan-restorations.ts`, `src/components/odontogram/ClinicalDesignPanels.tsx` |
| Implantes | `src/lib/implant-placement.ts`, `src/components/odontogram/Implant3D.tsx` |
| Pintura por IA | `src/components/odontogram/ArchPaint.tsx`, `src/lib/clinical-views.ts` |
| Upload de exames | `src/routes/clinica.exames.tsx`, `src/lib/exam-catalog.ts` |

## Por que o link de teste era lento

- O link de preview roda em **modo de desenvolvimento** (código sem compactar).
- O site publicado (`drbrunoesteves.com.br`) roda a versão **otimizada**.
- O STL tem mais de 100 mil triângulos e é processado no navegador: a primeira abertura leva alguns segundos mesmo publicado.

## Como testar

- O Caio entrega o link privado com o STL dele **fora do GitHub** (dado de paciente).
- Abrir **Minha arcada** → **Ver 3D**. Botão direito arrasta, rodinha aproxima, setas giram.
- Testar **Gengiva**, **Lentes**, **Colocar implante** (duplo clique no dente).

## O que pedimos ao ChatGPT

- Ler `00` a `08` desta pasta e o `docs/DOCUMENTO-MESTRE.md`.
- Escrever um plano numerado, etapa por etapa, com teste de aceite em cada uma.
- Dizer qual etapa é Lovable (tela) e qual é Replit (backend).
- Apontar riscos: preencher uma casca sem modelo achata molar e canino (já aconteceu).
