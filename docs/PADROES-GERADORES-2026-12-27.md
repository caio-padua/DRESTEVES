# Padrões de folga e contato nos geradores

## Uso na tela

Configuração → Folga e contato por clínica → Aplicar ao rascunho da clínica.
O perfil aplicado permanece durante a navegação; editar outro perfil não o ativa.
O resumo Planejado aparece no Estúdio de Lentes, na exportação da coroa e em Prova na boca.
Recarregar a página descarta os perfis. Referências digitadas não autenticam clínicas.
Persistência e seleção automática pela identidade da clínica continuam com o PaxMed.

## Lentes

- `loadScanVeneer` recebe a folga do perfil. Seleção da superfície, geração direta e worker usam o mesmo valor.
- A folga do miolo cresce suavemente desde zero na borda; não é uma medição nem uma margem clínica aprovada.
- O desenho externo é preservado; depois dele, o limite proximal remove interferências com envolventes convexas das coroas vizinhas reconstruídas.
- O contato é separação mínima, não pressão. Não se acrescenta volume para encostar em um vizinho distante.
- Um recorte muda a topologia. A margem calculada anteriormente é descartada, impedindo liberação até nova conferência; não se aproveita a antiga aprovação.
- O gerador R8 de bancada `seatLens` continua com seu perfil explícito de cimento/borda e sua própria vistoria; esta rodada liga os padrões ao caminho do Estúdio, sem substituir esse motor nem repetir a vistoria real.

## Coroas sobre implante

- O operador precisa escolher o tratamento do volume fornecido.
- Encaixe do fabricante ou já espaçado: preservar o volume, sem somar folga de cimento.
- Apoio bruto para cimentação: dilatar o volume pelo alvo de folga antes da subtração.
- Canal, eixo, rotação, escala em milímetros e revisão da proposta permanecem obrigatórios.
- Depois do canal, aplicar o limite proximal contra vizinhos reconstruídos. Nenhum STL de origem é alterado.
- A geração emite sua classificação e seus alvos, não um laudo clínico de encaixe.

## Origem e limites

`FitPlan` guarda referência e `FitDefaults` (cimento, contato, origem exemplo/informado).
Não aceita a origem "medido". O plano acompanha o resultado da lente, a chave de revisão
e o manifesto do pacote; a coroa conserva o plano e a classificação do apoio no resultado.
Chaves dos caches incluem o plano completo; a prévia fotográfica também não reutiliza um plano diferente.
O estado React da raiz é local ao pedido/sessão, sem armazenamento compartilhado no servidor.

A geometria de afastamento usa uma esfera facetada circunscrita: garante um limite mínimo
no modelo, mas pode produzir espaço ligeiramente maior. O vizinho é uma envolvente convexa
de uma coroa reconstruída, não a superfície clínica integral. Essas aproximações são apresentadas
na tela; contatos reais, espessura remanescente, cervical e mordida ainda exigem conferência.
Peças e medidas históricas em arquivos privados e vistorias não foram alteradas.

## Evidência desta rodada

Em formas geométricas controladas, não em paciente:

- Folga do miolo da lente de 0,04 para 0,08 mm: face interna de y=2,04 para y=2,08 mm, mantendo 0,4 mm de espessura.
- Separação proximal de 0,1 mm: recorte de lente e coroa próximo de x=3,9 mm diante do vizinho em x=4 mm.
- Apoio bruto: material em x=1,04 mm removido com a folga; interface de fabricante conserva esse material.
- Rotação/translação preservam o afastamento em milímetros; originais permanecem inalterados.
- Navegador: aplicação A, navegação até Prova, retorno à configuração, edição B sem ativação, aplicação B e resumo a 540px sem transbordamento.

413 testes aprovados e 9 pulados na suíte; as vistorias reais estão entre os pulados.
Nenhuma nova peça foi gravada no prontuário nem liberada para fabricação nesta rodada.
Nenhuma publicação ou alteração no Manager.