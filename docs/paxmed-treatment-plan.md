# Avaliação clínica e plano de tratamento — integração PaxMed

## Tela

- Caminho de demonstração: `/clinica/avaliacao`.
- Acesso pelo perfil **Clínica** em `/acesso`, no link **Ver demonstração clínica**.
- A página usa somente um caso ilustrativo, sem dados reais, persistência ou autenticação própria.
- O plano contém orientação clínica, sem preços ou condições de pagamento.
- A página usa `noindex, nofollow` e não aparece no sitemap.

## Fluxo implementado

1. O doutor compara quatro simulações: BL1, BL2, BL3 e BL4.
2. A opção escolhida define a cor do plano.
3. O doutor informa material, quantidade de dentes, observações clínicas opcionais e mensagem obrigatória ao paciente.
4. A revisão apresenta todos os dados antes da preparação.
5. **Preparar envio** cria apenas um rascunho em memória. A interface informa expressamente que nada foi enviado.

## Contrato sugerido para o endpoint PaxMed

A função `createTreatmentPlanDraft` em `src/lib/treatment-plan.ts` produz:

```json
{
  "caseReference": "demonstracao",
  "selectedSimulation": "BL3",
  "shade": "BL3",
  "material": "Dissilicato de lítio",
  "toothCount": 8,
  "clinicalNotes": "Avaliar mordida.",
  "patientMessage": "Proposta para conversarmos.",
  "status": "draft"
}
```

O backend definitivo deve substituir o caso demonstrativo pelo identificador real do paciente, validar a sessão da clínica, persistir o plano e realizar a entrega. O front não deve exibir “enviado” até receber uma confirmação explícita do PaxMed.

## Pendência

Endpoint autenticado do PaxMed e contrato de resposta para confirmação da entrega.
