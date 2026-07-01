# Diagnóstico Técnico do Painel

## Escopo

A auditoria considerou o protótipo `Farol_Negocio_Fazenda_Sao_Domingos_v3.zip` e os módulos finais de produção, serviços e observações. Nenhuma planilha operacional foi modificada.

## Protótipo v3

O protótipo possui sete seções, identidade visual consistente, navegação funcional, impressão, responsividade e uma assistente lateral. Esses componentes podem ser reaproveitados.

A camada de dados, entretanto, era inteiramente demonstrativa:

- os números estavam fixos no arquivo `app.js`;
- a data de referência estava congelada em maio de 2026;
- não havia leitura de Excel, JSON, CSV, banco de dados ou API;
- o botão de atualização alterava caixa e estoque de modo aleatório;
- caixa, receitas, margem, contas a pagar, clientes e estoque vendável não possuíam fonte nas planilhas entregues;
- a Clara respondia por palavras-chave e textos previamente escritos;
- o score de saúde da operação, 78 de 100, não possuía metodologia auditável.

A versão 4.0 removeu esses indicadores sem fonte e preservou a direção visual aprovada.

## Auditoria das Bases

### Produção

- 136 registros de cacau mole;
- 8 registros de cacau seco;
- 132 registros de cacau mole marcados como `simulado`;
- 53 registros de cacau mole posteriores a 1º de julho de 2026;
- 128 lotes pendentes na base completa, equivalentes a 2.019 caixas;
- 2.132 caixas de cacau mole na base completa;
- 156 kg de cacau seco na base completa;
- 16 roças no cadastro;
- a base de cacau seco contém uma décima coluna sem cabeçalho;
- o cadastro de produção não possui código estável da roça.

Com a exclusão inicial de simulados e datas futuras, restam 4 lotes de cacau mole, 84 caixas, 3 baixas de cacau seco e 30 kg secos. Esses números servem apenas para validar a integração, não para afirmar a situação real da fazenda.

### Serviços e Diárias

- 61 registros;
- 51 lançamentos com valor monetário;
- 10 lançamentos com valor `N/A`;
- custo calculado diretamente da base: R$ 4.900,00;
- 10 roças no cadastro local, contra 16 no cadastro mestre;
- 6 registros exigem correção de chave por divergência de grafia ou numeração;
- exemplos: `1-Bondade` versus `2-Bondade`, `Estêvão` versus `Estevão`;
- o valor cacheado no resumo anual, R$ 6.100,00, não coincide com a soma dos registros da base, R$ 4.900,00. O painel utiliza a base transacional, não o valor cacheado do resumo.

### Observações, Visitas e Ações

- 16 roças com códigos estáveis de `ROC-001` a `ROC-016`;
- 16 parceiros com códigos estáveis;
- 2 visitas registradas;
- nenhuma ação registrada;
- a base é a melhor fonte para o cadastro mestre de roças e parceiros;
- os indicadores de prazo, cumprimento, recorrência e tempo de resolução permanecem indisponíveis enquanto a base de ações estiver vazia.

## Modelo de Relacionamento

A versão 4.0 adota o cadastro de observações como dimensão mestre.

```text
Dim_Roca
  roca_id 1:N Fact_Producao_Mole
  roca_id 1:N Fact_Producao_Seco
  roca_id 1:N Fact_Servicos
  roca_id 1:N Fact_Visitas
  roca_id 1:N Fact_Acoes

Fact_Producao_Mole
  lot_id 1:0..1 Fact_Producao_Seco

Fact_Visitas
  visit_id 1:N Fact_Acoes
```

A correspondência do módulo de serviços é realizada pelo nome normalizado da roça. Trata-se de solução transitória. A correção definitiva requer a inclusão do código da roça nas bases de produção e serviços.

## Indicadores Disponíveis

Podem ser calculados imediatamente:

- caixas de cacau mole;
- quilogramas de cacau seco;
- lotes pendentes e caixas pendentes;
- rendimento ponderado em kg por caixa;
- dias médios de secagem;
- produção por mês, roça e parceiro;
- custo registrado com serviços e diárias;
- custo por serviço, roça e parceiro;
- quantidade de lançamentos, trabalhadores e registros sem valor;
- visitas, cobertura e dias desde a última visita;
- custo de serviços por kg seco, quando roça e período forem comparáveis.

Permanecem indisponíveis:

- receita, vendas e preço efetivo;
- caixa e fluxo financeiro;
- margem e lucratividade;
- estoque vendável após saídas;
- custo operacional completo;
- depreciação e patrimônio;
- cumprimento de ações e recorrência de problemas;
- score geral da operação.

## Arquitetura Adotada

A solução inicial utiliza:

1. planilhas XLSM como fontes operacionais;
2. script Python sem dependências externas para leitura e validação;
3. geração de `data/fazenda_data.js`;
4. painel estático em HTML, CSS e JavaScript;
5. abertura direta no navegador, sem servidor e sem instalação de biblioteca web.

Essa arquitetura reduz a exigência sobre o computador da fazenda e evita que o navegador precise interpretar macros ou arquivos Excel. Também permite substituir futuramente a camada de dados por SQLite, Supabase ou PostgreSQL sem redesenhar a interface.

## Produto Mínimo Operacional

A versão 4.0 contém:

- visão geral;
- produção;
- serviços e diárias;
- visitas e ações;
- eficiência operacional;
- qualidade dos dados;
- relatório imprimível;
- Clara com perguntas estruturadas;
- filtros de período, roça e parceiro;
- exclusão inicial de simulados e datas futuras;
- funcionamento responsivo;
- ausência de formulários de lançamento.

## Backlog Priorizado

1. limpar ou separar definitivamente a massa simulada de produção;
2. corrigir o cadastro de roças no módulo de serviços;
3. incluir `roca_id` nas bases de produção e serviços;
4. esclarecer a décima coluna sem cabeçalho da base de cacau seco;
5. recalcular e validar os resumos das planilhas;
6. iniciar uso real da base de ações;
7. validar custo por kg e produção por diária com períodos reais;
8. incorporar estoque, patrimônio, vendas e receitas quando houver bases próprias;
9. migrar a entrada móvel para PWA ou formulário web com base central;
10. desenvolver score somente após série histórica suficiente.
