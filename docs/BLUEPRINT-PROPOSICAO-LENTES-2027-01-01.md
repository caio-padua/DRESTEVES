# Blueprint — lente como projeto do sorriso, não tampão do dente

01/01/2027 · DRESTEVES · PAX Odonto / PAX Dentalworks

## Resultado desta rodada

A tela `/clinica/proposta-de-lentes` está construída na prévia. Ela usa **SharedArch**, a mesma arcada privada do Odontograma; não desenha uma segunda boca. Lê as coroas que o motor já separou e preencheu, compara três propostas, calcula frente e face, lê âncoras numa foto e grava uma decisão datada no espaço privado existente. Nada publicado.

**Esta é a etapa de proposição, não a entrega de uma lente fabricável.** Os desenhos de frente e de cima são diagramas das medidas; a arcada 3D permanece a do exame, sem a nova peça montada. O programa não modificou o STL original, não fez cirurgia nem liberou STL para fabricação.

O protocolo e o mapa vivo PADUA foram relidos pelo acesso GitHub autorizado. Manager: ramo `homologacao/paxmed-modelo-2b`, revisão consultada `862e592ad0bda843e0465b071daa5cb685ad38e4`, 01/01/2027 15:22 UTC. A mensagem fala em lentes na foto e arcada inferior; **essa revisão não foi auditada geometricamente nem importada nesta rodada**.

## 1. A dor e a solução

Copiar o volume do dente e engrossá-lo uniformemente mantém o defeito: dente recuado continua recuado, curto continua curto, linha média desviada continua desviada. A solução é separar dois problemas:

1. **Encaixe interno:** superfície do dente preenchido + folga prescrita; preservar a interface, o eixo de inserção e o preparo aprovado.
2. **Projeto externo:** envelope do sorriso, com alturas, larguras, linha média e continuidade vestibular próprias.

A lente é o volume entre essas superfícies. A parte interna obedece ao dente; a parte externa obedece ao projeto estético, dentro dos limites clínicos. Não corrigir posição com uma espessura ilimitada: calcular o que precisa de adição e o que pede preparo, e mostrar o conflito.

```text
EXAME ORIGINAL (imutável) → separação + preenchimento do motor
                              ↓
MAPA DO CASO → manter / lente / coroa / fora
                              ↓
FOTO FRONTAL → pontos propostos → escala do MESMO exame
                              ↓
ÂNCORAS CONCORDANTES → linha média e referência de sorriso
                              ↓
3 PROPOSTAS → borda / largura / face / gengiva / preparo
                              ↓
ESCOLHA DO DENTISTA → proposta datada e reaberta
                              ↓
ETAPA CAD POSTERIOR → superfície externa + interface interna
                              ↓
RÉGUAS → margem / folga / contato / inserção / mordida
                              ↓
REVISÃO CLÍNICA + autorização de entrega → laboratório
```

## 2. O que o desenho à mão exige

- **Frente:** duas linhas diferentes, uma por arcada. Alinhar bordas e alturas, sem transformar todos em retângulos iguais. Laterais mantêm degrau natural, caninos mantêm ponta.
- **Vista de cima:** a continuidade da face vestibular é o objetivo. Dente recuado recebe material; dente à frente pede preparo. O contorno não segue todos os defeitos do original.
- **Linha média:** deslocar o encontro dos centrais dentro do bloco de peças, repartindo o espaço. Não mover virtualmente a raiz nem prometer alinhamento ortodôntico.
- **Espelhamento:** pares homólogos, não todos os dentes do mesmo tamanho. A largura frontal aparente depende da rotação e da perspectiva; não é igual à largura real mesiodistal.
- **Termos:** o bordo anterior do incisivo é a borda incisal; ápice é a ponta da raiz. O “ganchinho” solicitado é recobrimento incisal/palatino, condicionado à mordida e ao eixo de inserção, não gancho no ápice radicular.

## 3. Leituras e origem dos números

`arch-measure.ts` recebe apenas as superfícies e os referenciais que a arcada compartilhada entregou. Lê largura robusta (percentis 2–98), borda (98), margem vestibular aparente (3 no lado vestibular), espaço mesial e face na faixa média/alta da coroa. Não mede a junção esmalte-cemento oculta nem o osso.

A curva facial é um ajuste por mínimos quadrados no próprio plano da arcada. Com oito ou mais dentes de sorriso usa base `[x⁴,x²,x,1]`; com menos usa `[x²,x,1]`. O resíduo normal indica avanço/recuo vestibular. Esse ajuste é **referência de planejamento**, não evidência de que a superfície clínica esteja naquela posição.

| Classe | O que significa |
|---|---|
| Lido no exame | Coordenada/triângulo do escaneamento, condicionado à calibração e à separação |
| ESTIMADO | Margem pelo recorte, escala fotográfica, alvo de lente, gengiva e preparo |
| Informado | Estado das lentes/coroas e decisão do dentista/paciente |
| Confirmado em boca | Ato clínico separado; não nasce de clicar Gravar proposta |
| Não medido | Osso, junção oculta, espessura biológica, contato de mordida sem exame adequado |

## 4. Três propostas, uma regra por caso

### Só lente

Mantém altura, largura e gengiva atuais. Espessura mínima. Não muda linha média nem nivelamento. É a comparação de referência: mostra por que apenas copiar o dente não resolve o sorriso.

### Lente com nivelamento

Reequilibra largura, borda e face. Para a gengiva, tenta igualar a altura do par dentro de metade do limite configurado. Não aplica regra de proporção estética à gengiva nesta opção.

### Lente com gengivoplastia

Mantém nivelamento e propõe aumento de coroa aparente nos dentes anteriores, usando largura/altura inicial 0,80. O programa trata o resultado como alternativa a avaliar, não indicação de cirurgia. Não alonga automaticamente gengiva de pré-molar pela mesma razão estética dos incisivos; posteriores seguem o par e a continuidade clínica.

O limite inicial de 2 mm pode ser ajustado até 3 mm na tela. **É limite do estudo, não limite de segurança cirúrgica.** Expor mais tecido ou passar a cervical aparente não prova possibilidade biológica. Se o objetivo não cabe, mostra a diferença que ficou, não reduz a régua de aprovação.

A cor BL2 entra como escolha do design e do arquivo; nesta rodada não recolore a arcada 3D nem substitui a pintura salva.

## 5. Linha média: média robusta, não média cega

Âncoras: comissuras, caninos superiores, caninos inferiores, base do nariz, filtro e ângulos do queixo. A leitura automática usa o modelo de texto/visão do Gateway somente depois do clique **Sugerir os pontos pela foto** e da autorização do exame. O usuário pode mover os pontos por toque.

1. Marcar direita/esquerda do **paciente**, que aparece invertida no enquadramento frontal.
2. Usar distância intercanina do mesmo exame ou valor informado. Sem escala, não produzir milímetros.
3. Corrigir inclinação no plano da foto pela direção entre caninos. Isso não corrige rotação 3D do rosto nem distorção de perspectiva.
4. Converter cada centro para milímetros em relação ao encontro dos incisivos.
5. Com três ou mais âncoras, retirar da média as que ficam mais de 3 mm da mediana; mostrar as retiradas.
6. Média ponderada: comissuras/caninos superiores/filtro com peso 2; demais com peso 1.
7. Conter no limite ajustável (inicial 2 mm). Mostrar alvo bruto, usado, âncoras e dispersão.
8. Se um central é mantido ou está fora, prender a linha média da prótese: não mover o encontro à força.

“Confiança alta” na tela significa **concordância das âncoras**, não acurácia clínica validada. Caninos desalinhados não devem ser calibrador obrigatório: na próxima etapa, deixar descartar âncoras por qualidade, comparar régua intraoral/foto calibrada e associar frontal, três quartos e perfil. Uma IA não vê a estrutura oculta e pode errar o ponto.

## 6. Altura, cervical e raiz exposta

Altura segue peça mantida do par; sem ela, o maior dente não em toco, dentro do limite de alongamento. Laterais têm degrau inicial de 0,5 mm; caninos não perdem a própria ponta só porque o central é mais curto.

A gengiva usa o par mais apical, mas um piso baseado na mediana impede que uma raiz muito exposta obrigue todos a perder gengiva. A porção que ultrapassa o alvo aparece como **cervical a cobrir**, não como necessidade automática de enxerto.

No ato, o dentista verifica junção esmalte-cemento, crista óssea, inserção supracrestal, tecido queratinizado, necessidade de cirurgia óssea e material de adesão. Planejar além da cervical aparente é possível como cenário; executá-lo depende dessas avaliações. A margem não deve simplesmente seguir a linha vermelha da foto.

## 7. Face, largura e contatos

- Face alvo: maior resíduo do bloco, limitado por mediana + limite vestibular. Peças mantidas podem ser referência.
- Dente atrás: `espessura = mínima + alvo − face`.
- Dente à frente: `preparo = face − alvo`; não fingir que houve desgaste.
- Espessura acima do máximo gera aviso, não corte silencioso da peça e não falso resultado bonito.
- Larguras do bloco contíguo que parte dos centrais usam pesos de pares e o espaço disponível. Espaço final fica fixo; linha média desloca a divisão. Bloco termina em peça mantida, falta de dente ou grande vão.
- Adição/desgaste mesial e distal são separados no objeto da proposta. Na etapa CAD devem ser limitados por contatos reais e inserção; os diagramas não comprovam contatos.
- Contato de ponto, sem abraçar com curva retentiva. Espaço de fio dental inicial 0,05 mm é **parâmetro de exemplo do diagrama**, não prescrição nem medida; pode não representar o espaço cervical necessário ao fio.
- Microserrilhado, lóbulos, chanfros e translucidez são parâmetros de desenho. Não liberar recobrimento palatino sem leitura de mordida. Na tela a mordida fica explicitamente não medida e a borda sem gancho.

## 8. Dente em toco e peças mantidas

Uma coroa curta em comparação com o par pode sugerir toco; **não diagnostica** preparo, perda de estrutura ou coroa existente. A tela aceita a declaração **Coroa** mesmo quando a heurística não reconhece o toco. A altura vem do par ou de vizinhos; se faltar apoio, sinalizar insuficiência em vez de inventar suporte.

Manter = nenhuma peça nova, nenhum preparo, nenhuma gengivoplastia automática e nenhum custo por substituição. A peça permanece como referência. **Manter todas as peças** aplica-se ao bloco da proposta, não inclui posteriores que estavam fora.

Nesta rodada o estado informado do caso foi gravado no exame privado, nunca inserido no código: dez peças superiores mantidas, nove inferiores mantidas e coroa no 35. A altura isolada não identificou o 35 automaticamente; a decisão informada foi usada e preservada ao reabrir.

## 9. Contrato e arquivos

Código principal:
- `src/lib/lens-proposal.ts`: regras, tipos, contrato `pax-proposta-lentes/1`, schema.
- `src/lib/arch-measure.ts`: leitura da coroa em posição de arcada.
- `src/lib/smile-anchors.ts` e `.functions.ts`: validação e leitura da foto no servidor.
- `src/components/lens-proposal/`: tela, diagramas, foto e histórico.
- `src/routes/clinica.proposta-de-lentes.tsx`: página.
- `src/components/odontogram/SharedArch.tsx`: publica o callback das arcadas; não altera motor, separação ou preenchimento.

Arquivo: `proposta-lentes-{superior|inferior}-{data}.json`. Contém versão, data, estilo, cor, origem dos números, linha média, âncoras numéricas, padrões e dentes (peça, largura/altura hoje e alvo, borda, gengiva, espessura, preparo, adições laterais, acabamento e avisos). Foto não entra no JSON.

Gravação usa `prepareExamUpload` / `finishExamUpload`, categoria `report`, espaço privado existente. O exame é autorizado no servidor; nenhuma tabela nova. A foto é enviada ao Gateway somente por ação explícita e descartada após a leitura. Trocar exame remonta o espaço de edição, limpando foto, proposta e medidas em memória.

**Gravar proposta** significa “o dentista escolheu a proposta”, não cirurgia ou peça aprovada. O histórico **Abrir proposta** repõe escolhas/limites e recalcula na arcada de hoje; o JSON original mantém os números históricos. Ainda não há comparação visual congelada por SHA do escaneamento. Configuração permanente por clínica precisa do contrato/identidade PaxMed; limites nesta rodada são de sessão e ficam copiados no registro, não globalmente persistidos por tenant.

## 10. Provas desta rodada

- Regras puras e leitura: testes por regra para lente conservadora, face recuada/avançada, gengiva curta/raiz muito exposta, diastema/linha média, pares, peça mantida, toco/coroa, mordida, âncoras e validação de resposta.
- Navegador no exame real: mesma arcada, 32 dentes separados e 32 preenchidos; três propostas nas duas arcadas, tabela de medidas de 20 dentes da zona do sorriso; desktop e exemplo no celular.
- Plano informado gravado e reaberto: 10 mantidas superiores; 9 mantidas + coroa no 35 inferiores; alterar para todas novas e reabrir devolve 9 + 1.
- Leitura automática de uma das fotos enviadas: 11 pontos retornados. A leitura não equivale a validação de posição. Não usar a escala de outro paciente: os números de linha média dessa primeira conferência não são medida clínica e não foram gravados no exame.
- Limitação relevante: nos incisivos superiores a borda da separação atual ainda produz altura aparente curta; o código agora avisa “Dente largo e curto na leitura”. Não transformar erro de separação em prescrição de gengivoplastia. Não declarar margem completa ou peça fabricável.
- Nada publicado, nenhuma peça liberada, nenhuma mudança no STL. Custos de uma leitura automática da foto; nenhuma nova pintura/edição de imagem.

## 11. Próxima construção real — Replit e Claude

Vocês têm liberdade para propor e **construir** soluções próprias. Não copiem apenas a casca do dente; entreguem o melhor envelope externo e uma ideia fora da caixa construída/testada. Não parem por orçamento ou número fora da meta: relatem e continuem o que for reversível. A trava clínica de entrega, o limite cervical de 0,25 mm e a privacidade não são metas dispensáveis. Nada de perguntas A/B/C nem publicação/cobrança sem autorização.

1. **Baseline:** abram a arcada privada preenchida. Identifiquem arquivos pelo SHA e comparem margem do incisivo completo; não usem o plano de gengiva para mascarar corte errado da separação.
2. **Envelope do sorriso:** usem a proposta do JSON para superfície externa suave, variando por família, chanfros e borda natural. Resolvam alinhamento no bloco, respeitando mantidas e contatos.
3. **Interface interna imutável:** copiar superfície/preparo aprovado + folga configurada, sem deslocar dente original. Separar superfície externa de espessura necessária e publicar mapa de conflitos.
4. **Coroa:** apoio real, espessura e espaço oclusal; referência contralateral só para forma externa. Sem apoio não inventar dente.
5. **Preparo e gengiva:** mostrar três versões em camadas reversíveis, nunca apagar aquisição. Reconciliação no ato clínico gera nova revisão, sem sobrescrever a escolha anterior.
6. **Prova em laço:** geometria fechada, margem, folga, contatos, retenção, inserção e mordida nas duas arcadas reais. Reusar as réguas atuais; não afrouxá-las.
7. **Resultado:** três propostas 3D sobre a mesma boca, orçamento só das novas peças, JSON + STL/GLB somente após validação, comparação congelada por arquivo/data e justificativa em cinco linhas.

Após cada comando respondam: **como entenderam; o que fizeram; em qual revisão; qual prova real passou/falhou; qual melhoria própria foi construída**. Não chamar o dono para substituir uma prova que os arquivos já permitem.

Ideia fora da caixa sugerida: **mapa de orçamento geométrico**, com o milímetro que cada dente tem disponível para frente, borda, gengiva e proximal. O solver tenta distribuir adições no bloco e mostra o custo geométrico/biológico de cada alternativa antes de gerar a peça. Não converter custo biológico em diagnóstico; é painel de conflitos para decisão do dentista.
