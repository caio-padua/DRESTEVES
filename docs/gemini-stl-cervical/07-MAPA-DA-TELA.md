# Mapa da tela · para quem nunca viu (ChatGPT, Gemini, Replit)

**Site:** https://drbrunoesteves.com.br · **Tela:** `/clinica/odontograma` (Odontograma 3D)
Fundo azul-marinho, botões em relevo dourado/azul, textos em tópicos curtos.

## Três modos da arcada (botões no topo do painel 1)
- **Arcada básica**: arcada anatômica pronta (atlas), com raízes, nervos, implantes, "Boca aberta/fechada". Funciona bem.
- **Minha arcada** (a **real**): o STL do paciente. Botões **Ambas / Superior / Inferior** e **Encaixadas / Separadas**.
- **Simulada**: o que é gerado sobre a real (implante, lente, gengiva cortada, fotos pintadas). Ainda não existe como "arcada simulada 3D" completa: é este o trabalho.

## Layout (computador, da esquerda para a direita)

```text
┌──────────── Painel 1 · Arcada ─────────────┬── Painel 2 · Dente isolado ──┬── Painel 3 · Achados ──┐
│ [Arcada básica] [Minha arcada]              │ "2 · Identificação isolada   │ ANATOMIA EM VISTA       │
│ [Ambas][Superior][Inferior]                 │  do dente"                   │ FACE: Vestibular Mesial │
│ [Encaixadas/Separadas] [Estruturas▼]        │  visor 3D do dente           │  Distal Palatina Lingual│
│ [Implante▼][Gengiva▼][Lentes▼]              │  (coroa do STL + raiz atlas  │  Incisal Oclusal Apical │
│ [Colocar implante] (duplo clique no dente)  │   ou implante)               │ ACHADO: Dor, Abscesso,  │
│ ─ menu Gengiva ─                            │ GIRO [0°] INCLINAÇÃO [0°]    │  Fratura, Cárie, Gengiva│
│ [Arcada][Só Gengiva][Só Dentes]             │ VOLTADA [—]                  │  inflamada, Tártaro,    │
│ grade FDI 11…48 (dentes delimitados)        │ dicas: botão direito gira,   │  Canal, Coroa, Ponte,   │
│ [Propor contorno estético]                  │  rodinha aproxima, setas     │  Restauração, Extração, │
│ Meta L/C 80% · Sondagem define limite       │ [Frente] [Polpa e canais]    │  Implante, Enxerto,     │
│ [↓ Gengiva superior] [↓ Gengiva inferior]   │ [Manter fora] [Pôr implante] │  Gengivoplastia, Lente, │
│ ─ menu Lentes ─                             │                              │  Clareamento, Desgaste, │
│ Resina 0,6 · Porcelana 0,4 · Ultrafina 0,2  │                              │  Acompanhar             │
│ [Criar nos dentes visíveis]                 │                              │ ANOTAÇÃO (opcional)     │
│ tabela: dente · C×L mm · espessura · [↓STL] │                              │ MARCAÇÕES               │
│ ─ visor 3D da arcada ─                      │                              │ Avaliação por data      │
│ [Paciente][Clínica][Pintar 7 fotos]         │                              │                         │
│  (pintura paga, "Serviço pago · PaxMed")    │                              │                         │
│ Cores: BL1 BL2 A1 A2 · gengiva Rosa intenso │                              │                         │
│  / Rosa claro · Ver 3D / Ver renderizada    │                              │                         │
└─────────────────────────────────────────────┴──────────────────────────────┴─────────────────────────┘
```
Celular: os três painéis empilham (1 → 2 → 3), sem rolagem lateral.

## Comportamentos
- Clique simples no dente: seleciona e abre no painel 2. Passar o mouse: prévia.
- Painel ativo ganha moldura; setas giram só o painel ativo; sem inércia.
- "Colocar implante" ligado: 2 cliques põem, 2 cliques tiram. Tipo, material, coroa fechada/vazada.
- 7 fotos pintadas: Frente, Direita 45°, Esquerda 45°, Direita 90°, Esquerda 90°, Oclusal superior, Oclusal inferior. Salvas no exame privado.
- Preços só em `/clinica/configuracao`. Pagador: Paciente (PIX) ou Clínica (PIX/crédito). Recebedor: PaxMed Odonto.
- Exames: `/clinica/exames` (central privada; STL superior/inferior/mordidas via ZIP).

## O que está errado na tela hoje (prints em `prints/`)
- Painel 2: coroa oca ("fita branca dobrada"), buraco entre coroa e raiz/implante.
- Só Gengiva: bordas tortas, pedaços de dente.
- Lentes: cortadas a 52% da profundidade; não cobrem a cervical.
- Sem cor diferente para cervical.
- Implante possivelmente fora do eixo vestíbulo-palatino na vista oclusal (apontado pelo Gemini).
