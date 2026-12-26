# Consolidação da base — DRESTEVES → Manager

26/12/2026. Comando único antes dos 5 STL + 5 GLB. Substitui os comandos anteriores desta rodada; não substitui a documentação técnica do motor.

## 1. Ordem ao Replit

Você tem liberdade para propor e construir soluções próprias. Traga pelo menos uma melhoria fora da caixa construída ou verificada, sem criar outro separador paralelo. Execute a integração que recomenda; não termine perguntando A/B/C. Custos e diferenças numéricas são informações a explicar, não desculpas para interromper todo o trabalho. Não faça gasto adicional, publicação, exclusão ou ampliação de acesso sem autorização. Uma incerteza clínica bloqueia apenas a operação que depende dela, não as tarefas independentes.

O objetivo desta rodada é ligar e comprovar a base existente. Não começar a geração dos 5 STL + 5 GLB. Não reconstruir o sistema inteiro nem trocar o layout aprovado. Trabalhe na homologação, preservando dados, marcações, fotos e arquivos originais.

## 2. Evidência desta conferência

Consultado pela conexão GitHub autorizada `caiolovable`, com leitura do protocolo e do mapa oficial:

- Fonte do motor: `caio-padua/DRESTEVES`, ramo `main`, referência local `b396066eff4b0dcb09c311b414b405ff52fa5414`.
- Destino observado: `caio-padua/Protocolo-Manager`, ramo `homologacao/paxmed-modelo-2b`.
- Último commit do destino consultado: `c5ef8b26edfe585dd7bcc92e6e40bc3bdeb9d0b8`, de 05:13:54 UTC. Modificou somente `.agents/memory/espelho-esteves.md`; não comprova nova integração.
- `artifacts/padcom/src/pages/cockpit-cliente/odonto/matrix/MatrixPainel.tsx`: importa `useArchCompilation` do motor DRESTEVES e o chama para superior e inferior. Isto confirma o caminho no código, não uma sessão da tela funcionando.
- `artifacts/api-server/src/lib/odonto-ia/pintura-arcada.ts`: `executarPintura` chama `lerArcadaReal(mal)`.
- `artifacts/api-server/src/routes/odonto-pinturas.ts`: a saída de lente automática também busca o dente por `lerArcadaReal(mal).dentes`. Portanto, não basta mudar somente o início da pintura.

Correção importante: diferenças de hash bruto podem vir de prefixos de importação. A entrega mais recente do Replit relata igualdade dos cinco arquivos após normalização e execução idêntica dente a dente. Esta rodada não refez a comparação integral desses cinco arquivos nem executou o motor no Replit. Não afirmar que a cópia está antiga com base apenas no hash bruto.

## 3. Arquitetura a consolidar

```text
DRESTEVES: núcleo geométrico de referência e interface
                       ↓ versão identificada
Manager: mesmo núcleo + adaptação ao serviço existente
                       ↓
Estúdio Matrix / pintura / consulta da lente
mesmo STL, mesma arcada, mesma identidade de dente
```

O Manager/PaxMed mantém sessão, autorização por empresa, pacientes, armazenamento definitivo e fluxo com o protético. O espaço privado de exames no DRESTEVES permanece temporário: não migrar nem apagar dados nesta rodada. Código viaja pelo GitHub; fotos, STL, registros e credenciais não viajam automaticamente.

## 4. Leitura e prova de transferência

Leia no DRESTEVES:

1. `docs/DOCUMENTO-MESTRE.md`.
2. Este documento.
3. `docs/TRANSFERENCIA-MOTOR.md` — inventário e funções; suas contagens e referências antigas são históricas.
4. `docs/VISTORIA-BASE-2026-12-26.md` e `src/test/vistoria-arcada-real.test.ts`.

Registre a revisão efetivamente usada. Compare os cinco módulos centrais listados na transferência, guardando duas comparações: código bruto e código com apenas os prefixos de importação normalizados. Liste qualquer outra alteração, sua razão e efeito. Não esconda diferenças com normalização ampla.

A sequência de `compileScan` é limpar → classificar → identificar → preencher → repartir → assentar. O preenchimento reconstrói cada coroa identificada; não é uma ordem para preencher globalmente toda a arcada antes de identificar dentes. Preserve os índices dos triângulos originais.

## 5. Vistoria local, sem chamada paga

Execute o teste existente sobre as duas arcadas autorizadas, no seu ambiente:

```bash
PAXMIND_SCAN_DIR=<pasta-com-upper.stl-e-lower.stl> \
PAXMIND_VISTORIA_OUT=<relatorio-local.json> \
bunx vitest run src/test/vistoria-arcada-real.test.ts
```

Não use dentes de avatar como objeto da execução. Atlas pode auxiliar a reconstrução, mas deve continuar identificado como referência; raiz inferida não é raiz medida do paciente.

Referência da execução anterior daqui, não reexecutada nesta rodada:

| Conferência | Superior | Inferior |
|---|---:|---:|
| Triângulos originais | 235.075 | 170.106 |
| Gengiva | 107.055 | 79.577 |
| Sem identificação | 10.729 | 2.427 |
| Em dentes | 117.291 | 88.102 |
| Descartados | 0 | 0 |
| Dentes reconstruídos | 15 | 16 |
| Sólidos fechados | 15 | 16 |

Conferir: soma das partes = entrada; nenhum triângulo duplicado; rótulos compatíveis com o arquivo original; cada sólido reconstruído com volume positivo e zero bordas abertas. Entregar tabela por dente em ambiente privado. O JSON clínico de referência fornecido pelo Caio não deve ir para GitHub nem ser confundido com log novo.

Diferença exige diagnóstico de entrada, revisão, configuração e algoritmo; não significa automaticamente que outro motor foi usado. Se corrigir uma pendência, documente por que o resultado deixou de coincidir com a referência.

## 6. Integração efetiva, não apenas adaptador isolado

Faça o serviço da pintura consumir o mesmo núcleo. Preserve seu separador antigo como comparação explícita, nunca como substituição silenciosa em caso de erro.

Inspecione e ajuste todos os consumidores do mesmo pressuposto, incluindo a consulta/saída da lente automática observada em `odonto-pinturas.ts`. Criar arquivo novo sem ligar os consumidores não conclui a tarefa.

O adaptador deve registrar: identidade do STL e arcada, revisão do motor, índices originais, FDI e origem/certeza da identificação. Não transformar os IDs antigos A/B em FDI por contagem. Preserve a leitura das revisões antigas com vínculo explícito à versão que as gerou; não reatribua fotos, votos ou marcações antigas a dentes novos automaticamente.

Preserve o contrato existente das rotas. Se precisar mudá-lo, documente a compatibilidade e seus consumidores. A empresa vem da sessão validada no servidor; nenhuma identificação fornecida pelo navegador concede acesso. Confira acesso permitido e negado entre empresas, sem dados reais de outros pacientes.

Mostre a tela executando uma ação real e recebendo o resultado do caminho integrado. Use os rótulos que existem, sem inventar botão. A conferência geométrica pode ser sem gasto; não acione uma pintura paga só para provar a ligação sem autorização específica.

## 7. Pendências e fotos

Conferir divisa 11/21, separação do 35, posição 28, triângulos sem identificação e direita/esquerda. Use as fotos e exames autorizados antes de pedir intervenção humana; imagem insuficiente não autoriza inventar anatomia ou medida. Registre quais fotos participaram e em que decisão, distinguindo cor, identificação e geometria. Render STL não é foto clínica.

Preserve a opção já pedida para escolher a vista no PaxCare e receber a foto no campo correto. Identifique o que está conectado, o que foi apenas investigado e o que não foi exercitado. Não abrir outra frente de implementação se isso não for necessário à consolidação.

Sólido fechado não prova anatomia correta, encaixe clínico ou peça fabricável. Aprovação para exportação de fabricação continua dependendo das conferências específicas de margem, folga, entrada, borda e berço; elas não são substituídas por esta vistoria.

## 8. Entrega e passagem para a próxima etapa

Entregue uma revisão com a integração, referências dos arquivos alterados, comparação dos cinco módulos, logs reais PASS/FAIL, tabela privada por dente e evidência da ação da tela. Não publicar arquivos clínicos, tokens, caminhos privados ou dados pessoais nos logs versionados.

Use estados precisos: CONFERIDO NO CÓDIGO / EXECUTADO / VISTO NA TELA / NÃO EXECUTADO. Não chamar um teste isolado de prova da tela.

Justifique em cinco linhas: como entendeu a sequência; o que ligou; qual ideia própria verificou; o que comprovou; o que continua pendente.

A próxima etapa só começa depois de conferir a integração nos caminhos envolvidos. Pendências clínicas permanecem visíveis e bloqueiam apenas as peças afetadas. Não é necessário esperar perfeição de toda a arcada para continuar tarefas independentes; não liberar fabricação sem sua prova específica.

## 9. Limite desta entrega da Lovable

Documento produzido por leitura de código e das entregas. Nenhuma chamada de IA paga, execução da arcada ou sessão de navegador do Replit ocorreu nesta rodada. Nenhuma escrita no repositório do Manager foi feita. O registro no DRESTEVES não significa que o Replit leu ou executou a ordem.
