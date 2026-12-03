import { abrirBanco } from './banco.js';
import { config } from './config.js';
import { campoData, lerData, status, validarPublicacao } from './avisos.js';
import { carregarBase, desenharMapa, legendaDaFigura, lerMapa, sugerirMapa } from './mapa.js';
import { carregarMarcas, criarLegenda, pintarArte } from './arte.js';

const buscar = seletor => document.querySelector(seletor);
const login = buscar('#login');
const cadastro = buscar('#cadastro');
const campos = cadastro.elements;
const painelMensagem = buscar('#painel-mensagem');
const salvarMensagem = buscar('#salvar-mensagem');
const mapaMensagem = buscar('#status-mapa');
const arteMensagem = buscar('#arte-mensagem');
const selectAvisos = buscar('#cadastros');
const legenda = buscar('#legenda');
const figura = buscar('#mapa-painel');
const canvasArte = buscar('#arte');
const formatos = [...document.querySelectorAll('[data-formato]')];
const endereco = buscar('#dados-endereco');
const trecho = buscar('#dados-trecho');
const acoes = ['#rascunho', '#publicar', '#cancelar'].map(buscar);
const camposLocal = new Set(['via', 'modo', 'de', 'ate', 'numero']);

let banco, base, marcas, aberto, mapa;
let registros = [];
let formato = 'post';
let legendaEditada = false;
let desvioSugerido = '';
let mapaPedido = 0;
let salvando = false;
let sessao = 0;

function informar(alvo, texto, erro = false, focar = false) {
  alvo.textContent = texto;
  alvo.classList.toggle('erro', erro);
  if (focar) alvo.focus();
}

function estadoAtual() {
  return aberto?.estado ?? 'rascunho';
}

function coletar() {
  const ler = nome => campos[nome].value.trim();
  const modo = ler('modo');
  return {
    via: ler('via'), modo, bairro: ler('bairro'),
    de: modo === 'trecho' ? ler('de') : '', ate: modo === 'trecho' ? ler('ate') : '',
    numero: modo === 'endereco' ? ler('numero') : '',
    inicio: lerData(ler('inicio')), fim: lerData(ler('fim')),
    tipo: ler('tipo'), natureza: ler('natureza'), motivo: ler('motivo'), desvio: ler('desvio'),
    mapa: mapa ? JSON.stringify({ bloqueio: mapa.bloqueio, ida: mapa.ida, volta: mapa.volta }) : '',
    revisado: Boolean(mapa && campos.revisado.checked)
  };
}

function desenhar() {
  const dados = coletar();
  // Alterações feitas no formulário só ganham uma arte oficial depois de salvas.
  const alterado = aberto && Object.keys(dados).some(chave => dados[chave] !== aberto[chave]);
  const estado = alterado ? 'rascunho' : estadoAtual();
  const aviso = { ...dados, id: estado === 'rascunho' ? null : aberto?.id, estado };
  pintarArte(canvasArte, formato, aviso, mapa, base, marcas, config.demonstracao);
  if (!legendaEditada) legenda.value = criarLegenda(aviso, config.demonstracao);
}

function atualizarMapa() {
  const cancelado = estadoAtual() === 'cancelado';
  figura.hidden = !mapa || cancelado;
  buscar('#revisao-mapa').hidden = !mapa || cancelado;
  buscar('#tirar-desvios').hidden = cancelado || !(mapa?.ida.length || mapa?.volta.length);
  if (mapa && !cancelado) {
    desenharMapa(figura.querySelector('canvas'), mapa, base);
    legendaDaFigura(figura, mapa);
  }
  desenhar();
}

function ajustarLocal() {
  const porEndereco = campos.modo.value === 'endereco';
  trecho.hidden = porEndereco;
  endereco.hidden = !porEndereco;
  campos.de.disabled = porEndereco;
  campos.ate.disabled = porEndereco;
  campos.numero.disabled = !porEndereco;
}

function opcoes() {
  selectAvisos.replaceChildren(new Option('Novo aviso', ''));
  for (const aviso of registros) {
    const [, situacao] = status(aviso);
    selectAvisos.add(new Option((aviso.via || 'Aviso sem local') + ' · ' + situacao, aviso.id));
  }
  selectAvisos.value = aberto?.id ?? '';
}

function abrirAviso(aviso) {
  mapaPedido++;
  aberto = aviso;
  cadastro.reset();
  desvioSugerido = '';
  if (aviso) {
    for (const nome of ['via', 'modo', 'bairro', 'de', 'ate', 'numero', 'tipo', 'natureza', 'motivo', 'desvio']) {
      campos[nome].value = aviso[nome];
    }
    campos.inicio.value = campoData(aviso.inicio);
    campos.fim.value = campoData(aviso.fim);
    campos.revisado.checked = aviso.revisado;
  }
  mapa = lerMapa(aviso?.mapa);
  const estado = estadoAtual();
  const cancelado = estado === 'cancelado';
  for (const campo of cadastro.querySelectorAll('input, select, textarea')) campo.disabled = cancelado;
  if (!cancelado) ajustarLocal();
  buscar('#form-titulo').textContent = cancelado ? 'Aviso cancelado' : aviso ? 'Editar aviso' : 'Novo aviso';
  buscar('#rascunho').hidden = estado !== 'rascunho';
  buscar('#publicar').hidden = cancelado;
  buscar('#publicar').textContent = estado === 'publicado' ? 'Salvar atualização' : 'Publicar aviso';
  buscar('#cancelar').hidden = estado !== 'publicado';
  buscar('#gerar-mapa').hidden = cancelado;
  mapaMensagem.textContent = '';
  salvarMensagem.textContent = '';
  arteMensagem.textContent = '';
  legendaEditada = false;
  atualizarMapa();
  opcoes();
}

async function gerarMapa() {
  const dados = coletar();
  if (!dados.via || (dados.modo === 'trecho' ? !dados.de || !dados.ate || dados.de === dados.ate : !dados.numero)) {
    informar(mapaMensagem, 'Preencha a localização do bloqueio para gerar o mapa.', true);
    return;
  }
  const pedido = ++mapaPedido;
  const botao = buscar('#gerar-mapa');
  botao.disabled = true;
  informar(mapaMensagem, 'Localizando a interdição…');
  try {
    base ??= await carregarBase();
    if (pedido !== mapaPedido) return;
    const gerado = sugerirMapa(base, dados);
    mapa = gerado;
    campos.revisado.checked = false;
    const [ida, volta] = gerado.textos;
    const caminhos = [];
    if (ida) caminhos.push('Sentido ' + dados.de + ' → ' + dados.ate + ': ' + ida + '.');
    if (volta) caminhos.push('Sentido ' + dados.ate + ' → ' + dados.de + ': ' + volta + '.');
    const texto = caminhos.join('\n');
    if (!campos.desvio.value.trim() || campos.desvio.value === desvioSugerido) campos.desvio.value = texto.slice(0, 900);
    desvioSugerido = texto.slice(0, 900);
    if (dados.modo === 'endereco') {
      informar(mapaMensagem, 'Endereço localizado. Informe cruzamentos para sugerir rotas ou escreva o desvio.');
    } else if (gerado.ida.length || gerado.volta.length) {
      informar(mapaMensagem, 'Trecho localizado. Revise os desvios sugeridos antes de publicar.');
    } else {
      informar(mapaMensagem, 'Trecho localizado. Descreva o desvio definido pela equipe.');
    }
    atualizarMapa();
  } catch (erro) {
    if (pedido !== mapaPedido) return;
    informar(mapaMensagem, erro.message, true);
  } finally {
    botao.disabled = false;
  }
}

async function salvar(estado) {
  if (salvando || estadoAtual() === 'cancelado') return;
  const dados = estado === 'cancelado' ?
    Object.fromEntries(Object.keys(coletar()).map(chave => [chave, aberto[chave]])) : coletar();
  if (estado === 'publicado') {
    const problema = dados.modo === 'trecho' && dados.de.localeCompare(dados.ate, 'pt-BR', { sensitivity: 'base' }) === 0 ?
      'Informe ruas diferentes para o início e o fim do trecho.' :
      !dados.via || !dados.motivo || (dados.modo === 'trecho' ? !dados.de || !dados.ate : !dados.numero) ?
      'Preencha o local e o motivo da interdição.' : validarPublicacao(dados, aberto);
    if (problema) {
      informar(salvarMensagem, problema, true, true);
      return;
    }
    if (!dados.mapa && !confirm('Publicar só com a descrição do local e dos desvios?')) return;
  }
  salvando = true;
  const atual = sessao;
  mapaPedido++;
  for (const campo of cadastro.querySelectorAll('input, select, textarea, button')) campo.disabled = true;
  buscar('#novo').disabled = selectAvisos.disabled = true;
  informar(salvarMensagem, 'Salvando…');
  try {
    const aviso = await banco.salvar(dados, aberto, estado);
    if (!aviso) throw new Error('Não foi possível consultar o aviso salvo. Recarregue o painel.');
    if (atual !== sessao) return;
    registros = [aviso, ...registros.filter(item => item.id !== aviso.id)];
    abrirAviso(aviso);
    const mensagem = { rascunho: 'Rascunho salvo.', cancelado: 'Cancelamento publicado no mural.', publicado: 'Aviso atualizado no mural.' };
    informar(salvarMensagem, mensagem[estado], false, true);
  } catch (erro) {
    if (atual === sessao) {
      informar(salvarMensagem, erro.code === 'permission-denied' ?
        'A publicação foi recusada. Confira a permissão da conta, os dados e o prazo de 48 horas.' : erro.message, true, true);
    }
  } finally {
    salvando = false;
    for (const campo of cadastro.querySelectorAll('button')) campo.disabled = false;
    if (estadoAtual() !== 'cancelado') {
      for (const campo of cadastro.querySelectorAll('input, select, textarea')) campo.disabled = false;
      ajustarLocal();
    }
    buscar('#novo').disabled = selectAvisos.disabled = false;
  }
}

async function observar(autorizado, erro = '') {
  const atual = ++sessao;
  buscar('#operacao').hidden = true;
  login.hidden = autorizado;
  buscar('#sair').hidden = !autorizado;
  informar(painelMensagem, erro || (autorizado ? 'Carregando os avisos cadastrados…' : ''), Boolean(erro));
  if (!autorizado) {
    registros = [];
    abrirAviso(undefined);
    return;
  }
  try {
    const itens = await banco.listarPrivados();
    if (atual !== sessao) return;
    registros = itens;
    abrirAviso(registros[0]);
    buscar('#operacao').hidden = false;
    informar(painelMensagem, '');
  } catch {
    if (atual === sessao) informar(painelMensagem, 'Não foi possível carregar os avisos cadastrados.', true);
  }
}

function eventos() {
  login.addEventListener('submit', async evento => {
    evento.preventDefault();
    const botao = login.querySelector('button');
    botao.disabled = true;
    informar(painelMensagem, 'Verificando a senha…');
    try {
      await banco.entrar(login.elements.pin.value);
      login.reset();
    } catch (erro) {
      const mensagens = {
        'auth/invalid-credential': 'Senha incorreta.',
        'auth/wrong-password': 'Senha incorreta.',
        'auth/too-many-requests': 'Limite de tentativas atingido. Tente novamente em alguns minutos.'
      };
      informar(painelMensagem, mensagens[erro.code] ?? (config.demonstracao ? erro.message : 'Não foi possível verificar a senha. Tente novamente.'), true);
      login.elements.pin.select();
    } finally {
      botao.disabled = false;
    }
  });
  buscar('#sair').addEventListener('click', async () => {
    try { await banco.sair(); }
    catch { informar(painelMensagem, 'Não foi possível encerrar a sessão. Tente de novo.', true); }
  });
  selectAvisos.addEventListener('change', () => abrirAviso(registros.find(item => item.id === selectAvisos.value)));
  buscar('#novo').addEventListener('click', () => {
    abrirAviso(undefined);
    campos.via.focus();
  });
  cadastro.addEventListener('input', evento => {
    if (camposLocal.has(evento.target.name)) {
      mapaPedido++;
      if (campos.desvio.value === desvioSugerido) campos.desvio.value = '';
      desvioSugerido = '';
      mapa = null;
      campos.revisado.checked = false;
      ajustarLocal();
      atualizarMapa();
      informar(mapaMensagem, campos.desvio.value ? 'Confira as orientações de desvio para o novo local.' : '');
    } else {
      desenhar();
    }
  });
  cadastro.addEventListener('submit', evento => {
    evento.preventDefault();
    void salvar('publicado');
  });
  buscar('#gerar-mapa').addEventListener('click', () => void gerarMapa());
  buscar('#tirar-desvios').addEventListener('click', () => {
    mapa.ida = [];
    mapa.volta = [];
    campos.revisado.checked = false;
    if (campos.desvio.value === desvioSugerido) campos.desvio.value = '';
    desvioSugerido = '';
    informar(mapaMensagem, 'Os desvios sugeridos foram retirados do mapa. Inclua a orientação de desvio no texto do aviso.');
    atualizarMapa();
  });
  acoes[0].addEventListener('click', () => void salvar('rascunho'));
  acoes[2].addEventListener('click', () => {
    if (confirm('Publicar o cancelamento desta interdição no mural?')) void salvar('cancelado');
  });
  for (const botao of formatos) {
    botao.addEventListener('click', () => {
      formato = botao.dataset.formato;
      formatos.forEach(item => item.setAttribute('aria-pressed', String(item === botao)));
      desenhar();
    });
  }
  legenda.addEventListener('input', () => { legendaEditada = true; });
  buscar('#refazer-legenda').addEventListener('click', () => {
    legendaEditada = false;
    desenhar();
  });
  buscar('#copiar').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(legenda.value);
      informar(arteMensagem, 'Legenda copiada.');
    } catch {
      legenda.focus();
      legenda.select();
      informar(arteMensagem, 'Legenda selecionada. Use o comando de copiar.');
    }
  });
  buscar('#baixar').addEventListener('click', () => {
    if (!marcas) {
      informar(arteMensagem, 'As marcas oficiais não carregaram. Recarregue a página para exportar.', true);
      return;
    }
    canvasArte.toBlob(arquivo => {
      if (!arquivo) return informar(arteMensagem, 'Não foi possível gerar o PNG.', true);
      const url = URL.createObjectURL(arquivo);
      const link = document.createElement('a');
      link.href = url;
      const rotulo = config.demonstracao ? 'demonstracao' : 'interdicao';
      link.download = rotulo + '-' + formato + '.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      informar(arteMensagem, 'Arte preparada para download.');
    }, 'image/png');
  });
}

async function iniciar() {
  buscar('#demo').hidden = !config.demonstracao;
  try {
    banco = await abrirBanco();
    if (!banco) {
      informar(painelMensagem, 'O acesso operacional está aguardando a configuração do banco municipal.');
      return;
    }
    eventos();
    await banco.observarAcesso((autorizado, erro) => void observar(autorizado, erro));
    carregarBase().then(dados => {
      base = dados;
      const lista = buscar('#lista-vias');
      lista.replaceChildren(...dados.nomesDeVias.map(nome => new Option(nome, nome)));
      atualizarMapa();
    }).catch(() => {});
    carregarMarcas().then(imagens => {
      marcas = imagens;
      desenhar();
    }).catch(() => informar(arteMensagem, 'Não foi possível carregar as marcas oficiais.', true));
  } catch {
    informar(painelMensagem, 'O painel não pôde ser carregado. Atualize a página para tentar de novo.', true);
  }
}

void iniciar();
