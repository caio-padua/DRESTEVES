# Prompts prontos

## Para o Gemini
> Você já revisou este projeto. Leia 00 a 08. Agora: (1) aponte erros na nova proposta (06), especialmente a regra de corte com vizinhos esquerdo/direito e dente terminal; (2) diga se "preencher toda a arcada antes de cortar" é viável e com qual técnica; (3) responda o arquivo 05; (4) entregue a sua sugestão de implementação etapa por etapa, com critérios de teste em décimos de mm.

## Para o ChatGPT
> Você não conhece este projeto. É um sistema web (TanStack Start + React + Three.js) de odontologia do Dr. Bruno Esteves. O arquivo 07 descreve a tela nos mínimos detalhes: arcada **básica** (atlas), **real** (STL do paciente) e **simulada** (o que geramos). Leia 00 a 08 e o código em `codigo-atual/`. Queremos: a partir de um STL de má qualidade, gerar dentes **preenchidos** (sólidos), cortados entre vizinhos só depois do preenchimento, com cervical identificada (raiz exposta, superfície heterogênea), e lentes sólidas que cobrem a cervical, em 0,2/0,4/0,6 mm, prontas para impressão 3D. Diga: qual IA/técnica usar em cada etapa, onde o plano está errado, e proponha a arquitetura e o código. Seja específico em milímetros e formatos (STL/GLB/3MF).

## Para o Replit (depois)
> Puxe https://github.com/caio-padua/DRESTEVES e siga `docs/DOCUMENTO-MESTRE.md` e `docs/gemini-stl-cervical/`. Consolide no banco do PaxMed: exames, arcadas, classes por triângulo, dentes preenchidos, lentes, implantes, achados por data e fotos pintadas.
