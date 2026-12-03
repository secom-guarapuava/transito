# Trânsito Guarapuava

Site educativo da Prefeitura de Guarapuava. A documentação do espaço educativo está no [guia do site](README-site-educativo-transito-guarapuava.md).

## Interdições de trânsito

A rota `interdicoes/` é o mural público. A rota `interdicoes/painel.html` é o cadastro com acesso operacional, sugestão de desvios, prévia da arte e legenda editável. O endereço de cada aviso pode ser compartilhado após a publicação.

### Ativar no GitHub Pages

1. Ative Firebase Authentication e Cloud Firestore no projeto municipal e crie o app Web no Firebase. A função de acesso usa Cloud Functions no plano Blaze.
2. Preencha a configuração pública do app Web em `interdicoes/config.js` e inclua o domínio do site nos domínios autorizados do Firebase Auth.
3. Defina a senha de quatro dígitos com `firebase functions:secrets:set INTERDICOES_PIN --project ID_DO_PROJETO`. Digite o valor somente no prompt. O painel tem um campo de senha, sem conta individual.
4. Publique as regras, o índice e a função com `firebase deploy --only firestore,functions:interdicoes --project ID_DO_PROJETO`. A conta de serviço que executa a função precisa ler e escrever no Firestore e assinar os tokens de acesso. Se necessário, atribua a ela `Service Account Token Creator` na própria conta de serviço. Se usar um projeto compartilhado, incorpore os blocos de interdições às regras, aos índices e às funções já existentes antes de publicar.
5. Confira o painel com a senha e o mural em janela anônima. O GitHub Pages continua servindo os arquivos estáticos.

A função valida o PIN no servidor e bloqueia novas tentativas após cinco erros em uma janela compartilhada de 15 minutos. A sessão de operação expira após oito horas. Para trocar a senha, atualize o segredo e publique novamente a função.

### Cadastro e divulgação

- Para localizar o trecho, informe a via e as duas ruas que delimitam o bloqueio. A base local traça o percurso na malha viária e testa desvios que contornam o trecho. O painel mostra um ponto quando o endereço com número está cadastrado. Para calcular desvios, informe os cruzamentos.
- Confira as vias sugeridas, os sentidos, as conversões, as condições locais e outras interdições antes de publicar. É possível retirar o desvio do desenho e fornecer a rota definida pela equipe em texto. Se a rua estiver fora da base, informe o local e a rota em texto.
- Avisos programados exigem o texto das rotas alternativas e pelo menos 48 horas entre a publicação e o início. A exceção emergencial fica identificada no aviso. O Firestore grava a primeira publicação pelo horário do servidor. O mural é um dos canais para divulgar o aviso. O [art. 95, § 2º do CTB](https://www.planalto.gov.br/ccivil_03/leis/l9503compilado.htm#art95) prevê comunicação à comunidade pelos meios de comunicação social, com indicação dos caminhos alternativos, salvo em emergência.
- A arte e a legenda usam os dados do cadastro. São três tamanhos de PNG, com 1080 × 1350 para feed, 1080 × 1920 para story e 1200 × 630 para banner. As prévias e exportações com alterações pendentes têm indicação de rascunho. A legenda de um aviso publicado inclui o link público.

### Base cartográfica

`interdicoes/vias-guarapuava.json` contém uma extração do [OpenStreetMap](https://www.openstreetmap.org/copyright) sob a licença ODbL 1.0, com cobertura de `-51.515,-25.425,-51.410,-25.345` (oeste, sul, leste, norte). Para atualizar, exporte o mesmo recorte em XML pelo [OpenStreetMap API](https://api.openstreetmap.org/api/0.6/map?bbox=-51.515,-25.425,-51.410,-25.345) e use `python3 ferramentas/atualizar-mapa-interdicoes.py extrato.osm`. Uma extensão da cobertura também requer conferir os limites aceitos pela função `lerMapa`. A geração usa a base local e considera sentidos únicos e restrições registradas. A equipe valida cada desvio antes da publicação.
