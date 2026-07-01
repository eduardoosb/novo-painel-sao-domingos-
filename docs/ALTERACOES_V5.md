# Farol Negócio v5.0

## Escopo

A versão 5.0 recompõe a identidade do protótipo v3 e preserva a integração operacional construída na v4.

## Alterações principais

- Dados simulados e datas futuras passaram a ser incluídos por padrão no ambiente de testes.
- Foram removidos os controles “Incluir registros marcados como simulados” e “Incluir datas futuras”.
- O antigo painel geral foi restaurado como “Painel Geral do Negócio”.
- A síntese integrada das planilhas passou a se chamar “Visão da Fazenda”.
- O índice gerencial 78/100 foi reinserido como componente demonstrativo, com ressalva metodológica.
- Foram restaurados os módulos conceituais de estoque, matriz SWOT, mercado do cacau, notícias e projeção financeira.
- A seleção de período foi substituída por um seletor visual organizado por histórico, ano, trimestre e mês.
- A navegação foi reorganizada em Negócio, Operação, Inteligência e Governança.
- O painel foi revisado para desktop e celular, com menu lateral recolhível e cards em coluna única em telas estreitas.
- Os filtros operacionais permanecem aplicados apenas às páginas baseadas nas planilhas.
- Mercado, SWOT e componentes financeiros são identificados explicitamente como demonstrativos.

## Testes executados

- validação de sintaxe JavaScript;
- abertura de todas as doze seções;
- verificação dos filtros de período, roça e parceiro;
- sincronização automática entre roça e parceiro;
- teste da navegação em desktop e celular;
- verificação de largura e ausência de overflow horizontal no celular;
- auditoria de erros e exceções do navegador durante as interações;
- validação dos componentes de mercado, SWOT, relatório e Clara.

Não foram identificadas exceções JavaScript nos testes automatizados.
