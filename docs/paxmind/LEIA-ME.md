# Pacote PaxMind de auditoria

## Para quem

- ChatGPT: auditoria de lógica, geometria, estados e testes.
- Gemini: auditoria técnica e pesquisa de anatomia premium.
- Replit: integração com PaxMed, persistência e fluxo clínico.

## Ordem de leitura

1. `CARTA-CHATGPT-GEMINI-REPLIT.md`
2. `RELATORIO-TECNICO.md`
3. `VALIDACAO.md`
4. `codigo/src/lib/implant-placement.ts`
5. Demais fontes e testes relacionados no pacote.

## No repositório

- https://github.com/caio-padua/DRESTEVES
- Ramo: `main`
- Entrada principal do Replit: `docs/DOCUMENTO-MESTRE.md`
- Esta pasta: `docs/paxmind/`

## Escopo do ZIP

- Carta, relatório, validação e este guia.
- Fontes selecionadas de anatomia, implantes, STL e lentes.
- Testes correspondentes.
- Documentos de créditos e regras do projeto.
- Evidências visuais somente da anatomia básica pública, quando incluídas.

## Privacidade

Não contém:

- STL ou DICOM do paciente.
- Fotografias do paciente.
- Links privados de exame.
- Tokens, senhas, cookies ou segredos.
- Dependências, saída de compilação ou metadados Git.

## Execução

O ZIP é um pacote de leitura e auditoria, não uma distribuição executável completa. Para executar, clone o repositório e rode:

```sh
bun install
bun run lint
bun run test
```

## Resposta solicitada

Para cada problema, informar evidência, severidade, reprodução, consequência, correção, teste e risco. Não apresentar revisão de IA como aprovação clínica e não propor substituição completa sem demonstrar a causa.
