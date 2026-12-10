# Prontuário clínico

- Criar a rota privada `/clinica/prontuario`, fora do sitemap e com `noindex`.
- Montar busca por CPF, resumo do paciente, lista cronológica de consultas e detalhes com foto original, recorte gengival, gengiva corrigida e lentes.
- Usar tópicos curtos, cartões alinhados, visual premium e funcionamento no celular.
- Preparar um contrato de dados PaxMed validado, sem criar banco, login próprio ou registros de pacientes inventados.
- Manter a consulta ao PaxMed claramente indisponível até receber endpoint e autenticação; não expor prontuários apenas pelo CPF.
- Ligar a nova tela às telas de consulta e avaliação clínica.
- Adicionar testes do contrato e da rota, verificar lint, fluxo no navegador e registrar a pendência da integração real.
