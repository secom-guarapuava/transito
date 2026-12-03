import { abrirBanco } from './banco.js';
import { config } from './config.js';
import { formatarDataHora, linkAviso, local, periodo, status } from './avisos.js';
import { carregarBase, desenharMapa, legendaDaFigura, lerMapa } from './mapa.js';

const buscar = seletor => document.querySelector(seletor);
const lista = buscar('#avisos');
const detalhe = buscar('#aviso');
const mensagem = buscar('#mural-mensagem');
const filtros = [...document.querySelectorAll('[data-filtro]')];
let registros = [];
let filtro = 'todos';
let selecionado;

function elemento(tag, texto, classe) {
  const item = document.createElement(tag);
  if (texto) item.textContent = texto;
  if (classe) item.className = classe;
  return item;
}

function selo(aviso) {
  const [chave, nome] = status(aviso);
  return elemento('span', nome, 'status ' + chave);
}

function renderizarLista() {
  for (const botao of filtros) botao.setAttribute('aria-pressed', String(botao.dataset.filtro === filtro));
  const opcoes = registros.filter(aviso => {
    const [estado] = status(aviso);
    if (filtro === 'historico') return ['encerrado', 'cancelado'].includes(estado);
    return filtro === 'todos' || estado === filtro;
  }).sort((a, b) => {
    const ordem = { andamento: 0, programado: 1, encerrado: 2, cancelado: 2 };
    const grupoA = ordem[status(a)[0]], grupoB = ordem[status(b)[0]];
    return grupoA - grupoB || (grupoA === 2 ? b.inicio - a.inicio : a.inicio - b.inicio);
  });
  lista.replaceChildren();
  mensagem.textContent = opcoes.length ? '' : filtro === 'todos' ?
    'Nenhum aviso de interdição publicado.' : 'Nenhum aviso neste filtro.';
  for (const aviso of opcoes) {
    const item = elemento('li');
    const link = elemento('a', '', 'aviso-link');
    link.href = linkAviso(aviso.id);
    if (aviso.id === selecionado) link.setAttribute('aria-current', 'true');
    link.append(selo(aviso), elemento('strong', aviso.via), elemento('p', periodo(aviso.inicio, aviso.fim)));
    link.addEventListener('click', evento => {
      if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      trocarAviso(aviso, true);
    });
    item.append(link);
    lista.append(item);
  }
  return opcoes;
}

function secao(titulo, texto) {
  const secao = elemento('section');
  secao.append(elemento('h3', titulo), elemento('p', texto));
  return secao;
}

function horario(rotulo, valor) {
  const item = elemento('div', rotulo);
  const hora = elemento('time', formatarDataHora(valor), 'hora');
  hora.dateTime = new Date(valor).toISOString();
  item.append(hora);
  return item;
}

async function exibirMapa(aviso) {
  const mapa = lerMapa(aviso.mapa);
  if (!mapa) return;
  const figura = elemento('figure');
  const canvas = elemento('canvas', '', 'mapa');
  const legenda = elemento('figcaption', '', 'legenda-mapa');
  const fonte = elemento('a', '© OpenStreetMap');
  fonte.href = 'https://www.openstreetmap.org/copyright';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Mapa esquemático de ' + aviso.via + '. A descrição e os desvios estão neste aviso.');
  legenda.append(elemento('span', '', 'chave-bloqueio'), elemento('span', 'Desvio', 'chave-desvio'), fonte);
  figura.append(canvas, legenda);
  legendaDaFigura(figura, mapa);
  detalhe.append(figura);
  desenharMapa(canvas, mapa);
  try {
    const base = await carregarBase();
    if (figura.isConnected) desenharMapa(canvas, mapa, base);
  } catch {
    if (figura.isConnected) legenda.append(elemento('span', 'Ruas de referência temporariamente indisponíveis.'));
  }
}

function trocarAviso(aviso, navegar = false) {
  selecionado = aviso?.id;
  if (navegar) history.pushState(null, '', linkAviso(selecionado));
  renderizarLista();
  detalhe.replaceChildren();
  detalhe.hidden = !aviso;
  if (!aviso) return;
  const titulo = elemento('h2', aviso.via);
  const horarios = elemento('div', '', 'data');
  horarios.append(horario('Início', aviso.inicio), horario('Término previsto', aviso.fim));
  detalhe.append(selo(aviso), titulo, elemento('p', local(aviso)), horarios);
  if (aviso.estado === 'cancelado') {
    detalhe.append(elemento('p', 'A interdição deste aviso foi cancelada.'));
  } else {
    void exibirMapa(aviso);
    detalhe.append(secao('Sobre a interdição', (aviso.tipo === 'parcial' ? 'Interdição parcial' : 'Interdição total') +
      (aviso.natureza === 'emergencia' ? ' · Emergencial' : '') + '\n' + aviso.motivo));
    if (aviso.desvio) detalhe.append(secao('Rotas alternativas', aviso.desvio));
  }
  const acoes = elemento('div', '', 'form-acoes');
  const copiar = elemento('button', 'Copiar link do aviso', 'botao');
  copiar.type = 'button';
  const retorno = elemento('p', '', 'mensagem');
  retorno.setAttribute('role', 'status');
  copiar.addEventListener('click', async () => {
    const url = linkAviso(aviso.id);
    try {
      await navigator.clipboard.writeText(url);
      retorno.textContent = 'Link copiado.';
    } catch {
      retorno.textContent = 'Link para compartilhar: ' + url;
    }
  });
  acoes.append(copiar, retorno);
  detalhe.append(acoes, elemento('p', 'Publicado em ' + formatarDataHora(aviso.publicadoEm), 'mensagem data'));
  if (navegar) {
    titulo.tabIndex = -1;
    titulo.focus({ preventScroll: true });
    if (matchMedia('(max-width: 49rem)').matches) detalhe.scrollIntoView({ block: 'start' });
  }
}

async function abrirSelecionado(banco) {
  const id = new URL(location.href).searchParams.get('aviso');
  let aviso = registros.find(item => item.id === id);
  if (!aviso && id && /^[A-Za-z0-9_-]{1,60}$/.test(id)) {
    try {
      aviso = await banco.buscarPublicado(id);
      if (aviso) registros.push(aviso);
    } catch {
      // Um aviso privado ou removido não é exibido para o público.
    }
  }
  trocarAviso(aviso ?? renderizarLista()[0]);
  if (id && !aviso) mensagem.textContent = 'O aviso solicitado está indisponível.';
}

async function iniciar() {
  buscar('#demo').hidden = !config.demonstracao;
  try {
    const banco = await abrirBanco();
    if (!banco) {
      mensagem.textContent = 'O serviço de avisos ainda não está disponível.';
      filtros.forEach(botao => { botao.disabled = true; });
      return;
    }
    registros = await banco.listarPublicados();
    await abrirSelecionado(banco);
    addEventListener('popstate', () => void abrirSelecionado(banco));
    for (const botao of filtros) {
      botao.addEventListener('click', () => {
        filtro = botao.dataset.filtro;
        const opcoes = renderizarLista();
        if (!opcoes.some(aviso => aviso.id === selecionado)) {
          trocarAviso(opcoes[0]);
          history.replaceState(null, '', linkAviso(selecionado));
        }
      });
    }
  } catch {
    mensagem.textContent = 'Não foi possível consultar os avisos. Recarregue a página para tentar de novo.';
  }
}

void iniciar();
