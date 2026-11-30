# Site Educativo Trânsito Guarapuava — documentação do projeto

Ponto de partida para novos projetos. Este documento explica o que foi construído, por que cada decisão foi tomada e como adaptar o site. Ele nasceu do Site Educativo Guarapuava Mais Verde e reaproveita a estrutura "mascote guia por seção → jogos → juramento → carteirinha".

---

## 1. Visão geral

| Item | Definição |
|---|---|
| Cliente | Prefeitura de Guarapuava — Secretaria Municipal de Defesa Social e Mobilidade (SMDSM) |
| Base | Arquitetura de Informação do Portal SMDSM: Espaço Kids + Trânsito nas Escolas + Portal do Agente |
| Papel do site | Educação para o trânsito (infantil/escolar) com blocos informativos e uma área restrita para agentes |
| Público | Crianças do fundamental, professores e famílias. Agentes de trânsito na área restrita |
| Tom | Moderno, lúdico, azul com degradês. O Guarazinho (lobo-guará, uniforme de agente) é a voz do site |
| Formato | One-page com âncoras, um único `index.html` com CSS e JS inline, mais a pasta `assets/` |
| Backend | Nenhum. Sem banco, sem cadastro, nada é guardado no aparelho |
| Status | Protótipo navegável completo, testado em desktop (1366–1440 px) e celular (390 px) |

**Ideia central:** a criança aprende (semáforo, regras, placas), joga quatro missões e cada missão libera uma categoria da **CNH Mirim**, que ela baixa em PNG ou PDF.

---

## 2. Arquivos

```
index.html                                ← o site inteiro (HTML + CSS + JS)
assets/
  logo-transito.webp                      ← brasão Trânsito Guarapuava (do PDF)
  prefeitura.webp / prefeitura-branca.webp← logo da Prefeitura (cor e negativa p/ fundo escuro)
  guara-pose1.webp                        ← apontando / explicando
  guara-pose2.webp                        ← acenando / feliz
  guara-pose3.webp                        ← braços cruzados / sério
  guara-pose4.webp                        ← mãos na cintura / capitão
  cena1.webp, cena2.webp, cena3.webp      ← cenas do Guarazinho (jogo "Certo ou errado?")
  favicon.png, apple-touch-icon.png       ← carinha do Guarazinho em fundo azul
  og-imagem.jpg                           ← imagem de compartilhamento (WhatsApp, redes)
ferramentas/
  gerador-portal-agente.html              ← troca senha e links do Portal do Agente (não precisa ir pro servidor)
```

O `index.html` precisa ficar junto da pasta `assets/`.

---

## 3. Estrutura de conteúdo (ordem das seções)

Cada seção abre com o Guarazinho em pose própria, balão de fala e um selo no estilo **placa indicativa azul** (número em amarelo + nome da seção).

| # | Âncora | Seção | Fala do Guarazinho | O que tem |
|---|---|---|---|---|
| — | `#inicio` | Hero | "Oi! Eu sou o Guarazinho, agente de trânsito aqui de Guarapuava!" | Selo com mini-semáforo, headline, CTAs, brasão flutuando, rua com carros andando e faixa de pedestres |
| 01 | `#semaforo` | O semáforo | "Toque nas luzes…" | Semáforo veicular (3 luzes) e de pedestre (2 bonecos) clicáveis, botão "e quando o vermelho pisca?", painel "pra quem dirige × pra quem está a pé" |
| 02 | `#regras` | Pedestre | "Quem anda a pé também faz parte do trânsito…" | 6 regras de ouro |
| 03 | `#veiculos` | Passageiro e ciclista | "No carro, na bike ou no ônibus…" | Abas: régua da cadeirinha (Res. 819/2021), bike, ônibus e moto |
| 04 | `#placas` | Sinalização | "As placas falam sem dizer nenhuma palavra…" | Legenda dos 3 tipos + 13 placas que viram (frente/verso) |
| 05 | `#missoes` | Missão Guarazinho | "Complete as 4 missões…" | Bloco "asfalto" com faixas laterais, pista de progresso, 4 missões e palco do jogo |
| 06 | `#cnh` | CNH Mirim | "Faça o juramento…" | Nome, escola e foto opcionais, juramento, prévia ao vivo, PNG e PDF |
| 07 | `#escolas` | Trânsito nas Escolas | "Quer o Guarazinho… na sua escola?" | Como funciona (4 passos), galeria "em breve", card de agendamento por telefone |
| 08 | `#baixar` | Para baixar | — | Viatura dobra e cola, placas pra colorir, caça-palavras, cartilha (todos "em breve") |
| 09 | `#contato` | Contato | — | Agendamento (42) 3142-1942, emergências 190/192/193, canais oficiais |
| — | `#agente` | Portal do Agente | Guarazinho sério no login | Sobreposição de tela cheia: editais (público) + área com senha |

---

## 4. Design system

### Cores (variáveis em `:root`)

| Variável | Hex | Uso |
|---|---|---|
| `--noite` | `#071436` | Início dos degradês, fundo do portal |
| `--azul-escuro` | `#0F2E7A` | Degradês, juramento, rodapé |
| `--azul` | `#1F5FD1` | Cor principal, botões azuis, selos de seção |
| `--azul-logo` | `#3F74BD` | Azul do brasão |
| `--azul-claro` | `#3FA2F6` | Fim dos degradês, foco |
| `--ciano` | `#5CD6FF` | Brilho do hero |
| `--ceu` | `#EDF4FF` | Fundo geral |
| `--amarelo` | `#FFC629` | Sinalização: botão principal, destaques, faixa amarela |
| `--vermelho` | `#EF3E36` | Semáforo vermelho, erros |
| `--verde` | `#1FBF77` | Semáforo verde, acertos, CNH liberada |
| `--laranja` | `#F26A2E` | Pegadinha, carimbo "em treinamento" |
| `--asfalto` | `#1A2132` | Bloco das missões, faixas de pedestre divisórias |

**Degradês:** hero `165deg #061234 → #0B2463 → #1748B8 → #2B86F0 → #53C4FF`; botões e selos `135deg #2F7BFF → #1F5FD1 → #1440B0`; texto em destaque `90deg #1F5FD1 → #2B86F0 → #20B5E8`.

### Tipografia
- **Baloo 2** (700–800): títulos e botões, arredondada, para criança
- **Barlow Condensed** (600–800): selos, números, rótulos — conversa com o letreiro condensado do brasão "TRÂNSITO"
- **Nunito** (400–800): corpo
- Google Fonts (precisam de internet). Títulos com `text-wrap: balance` para não sobrar palavra sozinha

### Detalhes de trânsito
- Barra de navegação azul com **estradinha de progresso** embaixo: um carrinho anda conforme a rolagem
- Selo do hero com **mini-semáforo** piscando
- Hero termina numa **rua** com ônibus e carros andando nos dois sentidos e uma faixa de pedestres
- **Faixa de pedestre** como divisória (hero → conteúdo, topo do rodapé)
- Selos de seção no formato de **placa indicativa azul** com borda branca
- Avisos com **zebrado amarelo e preto** de obra
- Bloco das missões em **asfalto** com faixa dupla amarela à esquerda e tracejado branco à direita
- Missões em formato de **placa**; a missão ativa fica amarela
- Fundo vivo: blobs azuis/ciano/amarelos + cones, placas, semáforo e bike flutuando em `position: fixed`, `pointer-events: none`

### Respiro
- Selo → título 20 px, título → subtítulo 16 px, cabeçalho → conteúdo 56 px (40 px no celular)
- Títulos com entrelinha 1,14 e quebra equilibrada

### Navegação
- Desktop: links com sublinhado tracejado amarelo (marca de pista) no ativo
- Celular: marca em cima e links em **chips roláveis na horizontal**; o chip da seção atual fica amarelo e centraliza sozinho
- "Agente" com cadeado, separado dos demais

---

## 5. Mascote

- **Guarazinho, sem acento.** Versão de agente de trânsito: uniforme azul-marinho com faixas refletivas, boné branco e azul com o brasão.
- As 4 poses vieram num único PDF do Illustrator e foram separadas por recorte automático.

| Pose | Arquivo | Onde aparece |
|---|---|---|
| Apontando | `guara-pose1.webp` | Semáforo, veículos, placas, escolas, instruções da Travessia |
| Acenando | `guara-pose2.webp` | Hero, CNH, acertos, final de missão, CNH Mirim (base64) |
| Braços cruzados | `guara-pose3.webp` | Erros, login do Portal do Agente |
| Mãos na cintura | `guara-pose4.webp` | Regras de ouro, Missão Guarazinho |

Para trocar: substituir os WebP mantendo os nomes e regerar as imagens base64 da CNH (constante `CNH_B64`).

---

## 6. Interativos

### 6.1 Semáforo (seção 01)
Objeto `SEM` no JS: 6 estados (vermelho, amarelo, verde, boneco verde, boneco vermelho, vermelho piscando). Cada um tem título, recado pra quem dirige, recado pra quem anda a pé e dica.

### 6.2 Placas (seção 04 e quiz)
Objeto `PLACAS` em `icons.js` dentro do HTML: SVG desenhado à mão, nome, tipo, significado e "o que fazer". Usado nas cartas que viram e no Quiz das Placas.

Placas: R-1 Parada obrigatória, R-2 Dê a preferência, R-3 Sentido proibido, R-6a Proibido estacionar, R-19 Velocidade máxima 40, R-12 Proibido bicicletas, R-34 Circulação exclusiva de bicicletas, R-4a Proibido virar à esquerda, A-14 Semáforo à frente, A-18 Lombada, A-32b Passagem de pedestres, A-33b Passagem de escolares e uma placa de orientação (Centro / Parque do Lago).

### 6.3 Missões
Cada missão completa libera uma categoria da CNH: **A** Atitude, **S** Sinalização, **P** Pedestre, **E** Equipamentos. O progresso fica só na memória da página.

| Missão | Como funciona | Pontos |
|---|---|---|
| 1 · Certo ou errado? | 3 cenas do Guarazinho, cada uma com "certo/errado" + pergunta de "por quê" | 60 |
| 2 · Quiz das Placas | 10 placas sorteadas de 12, sempre com 4 ou 5 pegadinhas | 100 |
| 3 · Travessia Segura | Mini-game em vista de cima, 5 rodadas | 100 |
| 4 · Jogo da Memória | 8 pares transporte + equipamento | até 100 (cai com jogadas extras) |

**Cenas (missão 1):** Lara espera o boneco verde (certo); Bia atravessa a faixa pedalando e sem capacete (errado: desce e empurra, CTB art. 68 §1º); Theo corre atrás da bola com boneco vermelho (errado).

**Pegadinhas do quiz:** Dê a preferência (parece perigo, é regra), Sentido proibido (não é "rua sem saída"), Proibido estacionar (parar rapidinho pode), Velocidade máxima (é limite, não velocidade obrigatória), Circulação exclusiva de bicicletas (sem a barra vermelha não é proibição).

**Travessia Segura (missão 3):**
- Rua de mão dupla vista de cima; carros da faixa de baixo vêm da esquerda (mão de direção brasileira)
- Botões: Olhar à esquerda, Olhar à direita, (Esticar o braço), Atravessar. O "olhar" vale por 7 segundos
- Semáforo com fases: verde dos carros → amarelo → todos vermelhos → boneco verde → **vermelho piscando** → todos vermelhos
- Rodadas: 1) primeira travessia; 2) ambulância com sirene durante o boneco verde; 3) faixa sem semáforo (olhar + esticar o braço + esperar os carros pararem); 4) bola rola pra rua (escolha: correr ou pedir ajuda a um adulto); 5) à noite (escolha da roupa, faróis acesos)
- 20 pontos por rodada, −5 por erro (mínimo 5). Erros explicados pelo Guarazinho sério
- No celular a "câmera" aproxima na faixa (viewBox recortado) e o jogo pausa quando sai da tela

**Memória (missão 4):** Carro+Cinto, Bicicleta+Capacete, Moto+Capacete de moto, Criança pequena+Cadeirinha, Pedestre+Faixa, Ônibus+Ponto, Noite+Roupa refletiva, Agente de trânsito+Apito. Cada par mostra uma dica.

### 6.4 CNH Mirim
- Liberada pelo juramento (3 promessas) e pelo nome; as missões preenchem as categorias. Com 4 de 4, carimbo **HABILITAÇÃO COMPLETA**; antes disso, **EM TREINAMENTO**
- Canvas 1000×630 (proporção da CNH real): guilhoché, cabeçalho em degradê, foto ou iniciais, nº de registro aleatório (`GPV-0000-0000`), emissão, validade "Enquanto cumprir o juramento", categorias, assinatura e Guarazinho
- **Baixar imagem:** PNG. No celular abre o compartilhar nativo ("Salvar imagem" → galeria)
- **PDF pra imprimir:** A4 com uma CNH grande e outra no tamanho de carteira (8,6 × 5,4 cm), com linha de recorte. O PDF é montado à mão no navegador, sem biblioteca
- A foto nunca sai do aparelho

### 6.5 Agendamento (Trânsito nas Escolas)
Por telefone: **(42) 3142-1942** (o número não tem WhatsApp). O card lista o que a escola precisa ter em mãos na ligação. Se a SMDSM ganhar WhatsApp ou e-mail para agendamento, dá pra voltar o formulário que monta a mensagem pronta.

---

## 7. Portal do Agente (área restrita)

- Abre por **Agente** na barra, pelo rodapé ou direto em `site/#agente` (dá pra salvar nos favoritos)
- Parte pública: botão "Consultar editais" para o site da Prefeitura
- Parte restrita: senha → lista de links por categoria (Formação continuada, Cursos EAD e presenciais, Biblioteca técnica e normativa, Mural de avisos). Link sem endereço aparece como "LINK A DEFINIR"
- **Segurança:** a lista de links fica **criptografada** no HTML (AES-GCM 256, chave derivada da senha com PBKDF2-SHA256, 250 mil iterações). Sem a senha, os links não aparecem nem no código-fonte. A proteção é tão forte quanto a senha: use 10+ caracteres e troque quando alguém sair da equipe
- **Sem armazenamento:** recarregou ou clicou em Sair, pede a senha de novo
- Precisa de **HTTPS** (a criptografia do navegador não funciona em `http://` comum)

### Trocar senha ou links
1. Abrir `ferramentas/gerador-portal-agente.html` no navegador (pode ser direto do computador)
2. Opcional: colar a linha `portal-dados` atual + senha atual para carregar os links existentes
3. Editar a lista, digitar a senha nova duas vezes, **Gerar bloco**
4. No `index.html`, trocar a linha que começa com `<script type="application/json" id="portal-dados">` pelo bloco gerado

---

## 8. Decisões técnicas e problemas resolvidos

| Problema | Causa | Solução adotada |
|---|---|---|
| As 4 poses vinham num PDF só | Arte do Illustrator numa prancheta | Recorte automático por componentes; o rabo da pose 3 invadia a pose 4, então cada pixel foi atribuído à pose mais próxima |
| SVG do mascote com 8 MB | Illustrator exporta sombras e efeitos como 187 imagens embutidas | Poses e cenas em WebP com transparência (~50–80 KB cada) |
| Senha em site sem servidor | Senha comparada em JS é visível no código | Conteúdo criptografado com a senha (WebCrypto) |
| Agendamento por WhatsApp | O número da SMDSM só recebe ligação | Card de telefone com checklist |
| Download da CNH falhava em `file://` | Canvas "contaminado" (herdado do Mais Verde) | Imagens da CNH em base64 (`CNH_B64`) |
| Texto descentralizado no iPhone | `textAlign = 'center'` não confiável no Safari iOS (herdado) | Centralização manual com `measureText` |
| PDF sem biblioteca externa | Evitar dependência e peso | PDF escrito byte a byte com a imagem JPEG (DCTDecode) e fontes padrão |
| Cantos pretos no PDF | JPEG não tem transparência | CNH desenhada sobre fundo branco antes de exportar |
| Página "larga demais" no celular | Grade `1fr` respeitando o tamanho mínimo do conteúdo | `minmax(0,1fr)` e `min-width: 0` nos filhos das grades |
| Jogo pequeno no celular | Cena 800×460 encolhida | Câmera aproxima na faixa quando a tela tem menos de 560 px |
| Emoji diferente em cada aparelho | Herdado do Mais Verde | Todos os ícones, placas, carros e bonecos do semáforo em SVG próprio |
| Feedback sumia rápido | No Mais Verde o quiz avançava sozinho | Botão "Próxima" em todos os jogos: a criança lê no tempo dela |

Outras escolhas:
- **Arquivo único** + `assets/`: hospeda em qualquer servidor estático
- **Acessibilidade:** link "pular para o conteúdo", foco visível amarelo, botões de verdade nos jogos, `aria-live` nos retornos, abas com setas do teclado, respeito a "reduzir movimento"
- **Compartilhamento:** `og:image` e descrição para prévia bonita no WhatsApp

---

## 9. Fontes de conteúdo

- **Arquitetura de Informação e Estrutura Geral — Portal SMDSM** (seções, Espaço Kids, CNH Mirim, Trânsito nas Escolas, Portal do Agente)
- **Código de Trânsito Brasileiro:** art. 64 (crianças no banco traseiro), art. 68 §1º (ciclista desmontado = pedestre), art. 89 (ordem do agente prevalece), art. 244 (garupa de moto só a partir dos 10 anos), Anexo II (vermelho intermitente do pedestre)
- **Resolução Contran nº 819/2021:** bebê conforto, cadeirinha, assento de elevação e cinto por idade e peso
- **Manual Brasileiro de Sinalização de Trânsito, vol. I e II:** nomes e códigos das placas
- **Links do portal:** CTB no Planalto, MBFT vol. I (Res. Contran 925/2022), lista de Resoluções do Contran no gov.br
- **Contato:** agendamento (42) 3142-1942, informado pela equipe; canais guarapuava.pr.gov.br e @guarapuava_pref

---

## 10. Como usar como ponto de partida

1. **Identidade:** variáveis de `:root` e fontes do Google Fonts
2. **Marca e mascote:** substituir os arquivos de `assets/` mantendo os nomes; regerar `CNH_B64`
3. **Textos:** headline, balões (`.guia .balao`), cards, `<title>` e metas de compartilhamento
4. **Dados editáveis no JS:** `SEM` (semáforo), `PLACAS` (placas), `CENAS`, `ITENS` (quiz), `RODADAS` e `FASES` (travessia), `PARES` (memória), `MISSOES` (categorias da CNH)
5. **Portal do Agente:** sempre pelo gerador, nunca à mão
6. **Teste antes de entregar:** iPhone e Android, jogar as 4 missões, gerar a CNH, baixar PNG e PDF, entrar no portal com a senha

O que dá pra manter em qualquer projeto educativo: mascote guia por seção, fundo vivo, quiz com pegadinhas e botão "Próxima", missões que liberam categorias, juramento → documento em PNG/PDF, e área restrita criptografada sem servidor.

---

## 11. Pendências antes de publicar

- [ ] **Trocar a senha provisória** do Portal do Agente (informada na entrega) pelo gerador
- [ ] Preencher os links internos: plataforma de formação continuada, cursos EAD, agenda de cursos presenciais, escalas, comunicados, saúde do servidor
- [ ] Validar com a SMDSM o conteúdo educativo (cadeirinha, moto, placas, semáforo) e as falas do Guarazinho
- [ ] Endereço, horário de atendimento e e-mail da SMDSM (hoje o contato mostra só o telefone de agendamento)
- [ ] Fotos das visitas do Trânsito nas Escolas (galeria está "em breve")
- [ ] Arquivos de "Para baixar": viatura dobra e cola, placas pra colorir, caça-palavras, cartilha
- [ ] Hospedagem **com HTTPS** e domínio; depois, trocar `og:image` por endereço completo (`https://…/assets/og-imagem.jpg`)
- [ ] QR code nos impressos apontando pro site
- [ ] Se a SMDSM tiver WhatsApp ou e-mail para agendamento, reativar o formulário com mensagem pronta
