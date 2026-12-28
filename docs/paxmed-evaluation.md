# Integração da avaliação estética com PaxMed / Replit

## Estado atual

Somente frontend. Não há upload remoto, persistência, autenticação própria ou endpoint fictício. Selecionar arquivos cria prévias locais; fechar ou recarregar descarta o pedido. “Preparar pedido” não simula sucesso de envio.

## Contrato de envio

Ao conectar o endpoint, enviar `new FormData(form)` como `multipart/form-data`. Não definir manualmente Content-Type: o navegador gera o boundary. Cada ângulo de foto aceita até 3 arquivos, enviados como `<campo>_1`, `<campo>_2` e `<campo>_3` (ex.: `photo_smile_close_1`); o vídeo `video_smile` tem um arquivo. Os nomes são estáveis, independentes do nome original. Não converter para base64, não inferir ângulos pelo nome do arquivo e não usar um único campo genérico de anexos.

| Campo               | Tipo / valor                                                            |
| ------------------- | ----------------------------------------------------------------------- |
| name                | Nome completo                                                           |
| phone               | Telefone informado pelo paciente                                        |
| email               | E-mail                                                                  |
| state               | UF brasileira, ex. SP                                                   |
| city_id             | Código do município IBGE, ex. 3530607                                   |
| city_name           | Nome do município, ex. Mogi das Cruzes                                  |
| contactPeriod       | morning / afternoon / evening                                           |
| goal                | porcelain-veneers / dental-contact-lenses / smile-aesthetics / guidance |
| message             | Texto opcional                                                          |
| mediaConsent        | on quando consentimento marcado; obrigatório na revisão                 |
| photo_face_front    | Foto do rosto frontal neutro                                            |
| photo_smile_front   | Foto do rosto frontal sorrindo                                          |
| photo_smile_close   | Foto aproximada do sorriso                                              |
| photo_profile_right | Foto do perfil direito do paciente                                      |
| photo_profile_left  | Foto do perfil esquerdo do paciente                                     |
| photo_teeth_upper   | Foto dos dentes superiores, opcional                                    |
| photo_teeth_lower   | Foto dos dentes inferiores, opcional                                    |
| video_smile         | Vídeo do sorriso frontal e dos dois perfis                              |

Não enviar campos de arquivo vazios; os anexos são opcionais. Nenhuma foto de costas é solicitada para a avaliação do sorriso. As orientações são para análise preliminar, não um protocolo de diagnóstico; a clínica pode ajustar os ângulos antes de ativar o envio.

## Validação e privacidade

- Fotos: JPEG, PNG ou WebP, até 15 MiB cada; vídeo: MP4, QuickTime/MOV ou WebM, até 100 MiB.
- A duração sugerida do vídeo é de 10 a 20 segundos; não é limite imposto pelo frontend.
- IBGE: dados oficiais de estados/municípios obtidos em 03/12/2026 e incorporados ao frontend. Trocar estado limpa a cidade.
- O backend deve revalidar tipo real, tamanho, localização, campos obrigatórios e consentimento; validação do navegador não é segurança.
- Guardar mídia em acesso privado. Consentimento para avaliação não permite divulgação pública.
- Ao conectar: lidar com progresso, erro e repetição; apresentar sucesso apenas após confirmação real e ID do pedido. Definir com o responsável pelo PaxMed a autenticação, retenção e proteção contra abuso.

## Referência de experiência

Revisados o cadastro e os estilos de paciente do projeto PAXMED: campos em duas colunas, controles amplos, títulos com serifa, acabamento grafite/champagne, consentimento e estados claros. Nenhum código de login, token ou backend foi copiado.

Orientações de fotos também consultadas em https://www.eliteorthodonticsstudio.com/virtual-assessment/ e https://bidmybrace.ai/patient-video-guides/; adaptadas para um pedido preliminar de estética do sorriso.

## Mapa do caso · 28/12/2026

`existingDentalWork` é um campo JSON com lista `{ fdi, estado }`; estado é lente, coroa, implante ou ausente. Sem marcação envia lista vazia. O dentista recebe como informado pelo paciente, confirmar. Nesta rodada a resposta passa apenas na mesma aba. O Manager deve transportar a declaração ao atendimento correto e revalidar FDI e estados; não constitui diagnóstico nem autorização de tratamento.
