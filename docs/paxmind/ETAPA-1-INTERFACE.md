# PaxMind · Etapa 1 · Interface clínica reutilizável

## Escopo autorizado

Melhorar os painéis e a ergonomia sem mudar as malhas, a extração dos dentes, o encaixe dos implantes ou a geração de lentes. Manter o site público separado da área clínica.

## Resultado da interface

- Cabeçalho fixo com identidade genérica/configurável e acessos existentes.
- Arcadas e dente isolado em proporção 62/38 no computador; empilhados em telas menores.
- Expansão horizontal reversível de cada painel, sem descartar o plano.
- Moldura dourada para foco nas arcadas e azul para foco no dente; apenas um painel ativo.
- Arraste com botão direito: 1,25° por pixel, sem inércia.
- Setas: 10° por padrão; opções anteriores de 5°/15° preservadas no painel isolado.
- Rodinha para zoom e clique central para reiniciar giro e aproximação; enquadramento por proporção do painel compartilhado entre arcada básica e escaneamento.
- Indicadores derivados do mesmo estado que renderiza o implante, a lente, a polpa, o recorte e o dente retirado. Uma lente planejada não é indicada como renderizada quando um implante ocupa a mesma posição.
- Ferramentas de implantes e estética abaixo das vistas; ficha/patologias recolhível, com anotação e todos os achados existentes.

## Preparação Multi-Tenant

`ClinicalWorkspace`, em `src/lib/clinical-workspace.ts`, recebe identificador da clínica, identificador do atendimento e rótulos de clínica, especialidade e licença. `Odontogram` usa uma chave composta sem colisões para remontar os estados transitórios quando a clínica ou atendimento mudar. Mudar somente o nome de exibição não apaga o plano.

O contexto atual é genérico e não conectado. Nenhum identificador de clínica foi inventado e nenhum seletor permite acessar outra clínica. O contrato de apresentação **não é uma credencial**: seus rótulos de licença não habilitam serviços nem autorizam operações.

O PaxMed deverá fornecer identidade autenticada, escopo dos arquivos/exames, permissões e licenças verificadas no servidor. A capacidade privada atual da central de exames continua independente; o host não pode reaproveitar o acesso de um paciente ao trocar de clínica/atendimento. Não foram alterados login, tabelas, armazenamento, cobrança ou a central privada.

Venda de protocolos e HOF com DICOM permanecem extensões futuras, identificadas e desativadas na interface. A tela de tomografia já existente continua acessível; isso não constitui um módulo HOF ou diagnóstico automático.

## Ciclos de revisão

1. Conferir preservação dos controles, foco, estados e a separação entre apresentação e autorização. Refinamento: manter os controles de passo existentes, usar indicadores coerentes com a modalidade efetivamente desenhada e retirar a marca exclusiva do título do odontograma.
2. Conferir expansão, gavetas, teclado, botões e tamanhos de tela no navegador. Refinamento: molduras distintas, identificação inequívoca dos controles e preservação dos painéis montados durante expansão/apresentação. Navegador aprovado: proporção 62/38, foco único, setas, arraste 1,25°/pixel, zoom e reset, expansão/restauração, implantes com/sem coroa e coroa vazada, polpa, gavetas, apresentação e larguras 390/768 sem excesso. Nenhum erro de execução.

- Refinamento de desempenho: os quatro visualizadores desenham sob demanda, sem redesenho contínuo parados. As animações de abertura e extração continuam até terminar; mudança de câmera e captura solicitam novo desenho. Não foram reduzidos polígonos ou modificados materiais.

## Verificação

- 192 testes aprovados em 36 arquivos, incluindo giro e escopo de clínica/atendimento.
- Análise de código final sem erros; aviso do arquivo gerado vazio mantido sem alteração.
- Compilação da plataforma aprovada após os refinamentos.
- Capturas públicas da arcada básica revisadas; desempenho e sensação do giro em equipamento real não podem ser confirmados pelo navegador com renderização por software.
- Nenhuma nova validação de STL real ou DICOM nesta etapa; geometria e arquivos do paciente não foram modificados.

As Etapas 2 e 3 do protocolo não foram iniciadas. Diagnóstico de tecidos em STL e selamento clínico não são garantidos pela preparação desta interface.