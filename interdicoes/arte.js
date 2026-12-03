import { linkAviso, local, periodo } from './avisos.js';
import { desenharMapa } from './mapa.js';

const formatos = { post: [1080, 1350], story: [1080, 1920], banner: [1200, 630] };

function carregarMarca(nome) {
  const imagem = new Image();
  imagem.src = new URL(nome, import.meta.url).href;
  return imagem.decode().then(() => imagem);
}

export const carregarMarcas = () => Promise.all([
  carregarMarca('./marca-transito.png'), carregarMarca('./marca-prefeitura.png')
]);

function bloco(ctx, x, y, w, h, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function fonte(ctx, tamanho, peso) {
  ctx.font = peso + ' ' + tamanho + 'px system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
}

function texto(ctx, valor, x, y, tamanho, peso = 500, cor = '#10234b') {
  fonte(ctx, tamanho, peso);
  ctx.fillStyle = cor;
  ctx.fillText(valor, x, y);
}

function linhas(ctx, valor, largura) {
  const resultado = [];
  for (const frase of String(valor).split('\n')) {
    let linha = '';
    for (const palavra of frase.split(/\s+/)) {
      const pedacos = [];
      let pedaco = '';
      for (const letra of palavra) {
        if (pedaco && ctx.measureText(pedaco + letra).width > largura) {
          pedacos.push(pedaco);
          pedaco = '';
        }
        pedaco += letra;
      }
      if (pedaco) pedacos.push(pedaco);
      for (const trecho of pedacos) {
        const composicao = linha ? linha + ' ' + trecho : trecho;
        if (linha && ctx.measureText(composicao).width > largura) {
          resultado.push(linha);
          linha = trecho;
        } else {
          linha = composicao;
        }
      }
    }
    resultado.push(linha);
  }
  return resultado;
}

function paragrafo(ctx, valor, x, y, largura, maximo, tamanho, minimo, peso, cor) {
  let quebrado;
  for (;;) {
    fonte(ctx, tamanho, peso);
    quebrado = linhas(ctx, valor, largura);
    if (quebrado.length <= maximo || tamanho <= minimo) break;
    tamanho -= 2;
  }
  if (quebrado.length > maximo) {
    quebrado = quebrado.slice(0, maximo);
    let ultima = quebrado.at(-1);
    while (ultima && ctx.measureText(ultima + '…').width > largura) ultima = ultima.slice(0, -1);
    quebrado[maximo - 1] = ultima.trimEnd() + '…';
  }
  quebrado.forEach((linha, indice) => texto(ctx, linha, x, y + indice * tamanho * 1.14, tamanho, peso, cor));
  return y + quebrado.length * tamanho * 1.14;
}

function pintarMapa(ctx, mapa, base, x, y, w, h) {
  const cartografia = document.createElement('canvas');
  desenharMapa(cartografia, mapa, base, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 22);
  ctx.clip();
  ctx.drawImage(cartografia, x, y);
  ctx.restore();
  const u = w > 600 ? 1 : .72;
  bloco(ctx, x + 12, y + h - 35 * u, 205 * u, 28 * u, 8, '#ffffff');
  texto(ctx, '© OpenStreetMap', x + 20, y + h - 31 * u, 18 * u, 600, '#334565');
  const linha = mapa.bloqueio.length === 1 ? 'Local informado' : 'Trecho interditado';
  const legenda = mapa.ida.length || mapa.volta.length ? linha + ' · Azul: desvio' : linha;
  bloco(ctx, x + 12, y + 10, 363 * u, 30 * u, 8, '#ffffff');
  texto(ctx, 'Vermelho: ' + legenda, x + 20, y + 13, 17 * u, 700, '#10234b');
}

export function pintarArte(canvas, formato, aviso, mapa, base, marcas, demonstracao) {
  const [w, h] = formatos[formato];
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const banner = formato === 'banner';
  const story = formato === 'story';
  const cancelado = aviso.estado === 'cancelado';
  const exibirMapa = mapa && !cancelado;
  const m = banner ? 50 : 72;
  const topo = story ? 218 : banner ? 29 : 58;
  const rodape = story ? 1640 : banner ? 536 : 1180;
  const corpo = topo + (banner ? 86 : 120);
  const tip = cancelado ? 'INTERDIÇÃO CANCELADA' : aviso.tipo === 'parcial' ? 'INTERDIÇÃO PARCIAL' : 'INTERDIÇÃO TOTAL';
  const destaque = aviso.natureza === 'emergencia' && !cancelado ? '#a82326' : '#ffc629';
  const tinta = destaque === '#ffc629' ? '#10234b' : '#ffffff';
  ctx.fillStyle = '#0b2463';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#163775';
  for (let y = story ? 152 : 14; y < h; y += 32) {
    for (let x = w * .73; x < w; x += 32) ctx.fillRect(x, y, 3, 3);
  }
  ctx.fillStyle = '#ffc629';
  ctx.fillRect(0, 0, w, story ? 16 : 10);

  const marcaW = banner ? 55 : 77;
  if (marcas) ctx.drawImage(marcas[0], m, topo, marcaW, marcaW * marcas[0].height / marcas[0].width);
  texto(ctx, 'TRÂNSITO GUARAPUAVA', m + marcaW + 18, topo + (banner ? 9 : 11), banner ? 23 : 35, 850, '#ffffff');
  texto(ctx, 'Aviso de mobilidade urbana', m + marcaW + 18, topo + (banner ? 38 : 57), banner ? 17 : 25, 550, '#d9e7ff');

  const largura = w - m * 2;
  const artW = banner && exibirMapa ? 514 : largura;
  bloco(ctx, m, corpo, artW, rodape - corpo - (banner ? 16 : 38), 24, '#f5f8ff');
  const padding = banner ? 25 : 36;
  const x = m + padding;
  const textW = artW - padding * 2;
  const rotulo = aviso.natureza === 'emergencia' && !cancelado ? 'EMERGENCIAL · ' + tip : tip;
  fonte(ctx, banner ? 17 : 26, 850);
  bloco(ctx, x, corpo + padding, ctx.measureText(rotulo).width + (banner ? 22 : 32), banner ? 33 : 48, 8, destaque);
  texto(ctx, rotulo, x + (banner ? 11 : 16), corpo + padding + (banner ? 6 : 8), banner ? 17 : 26, 850, tinta);
  let y = paragrafo(ctx, aviso.via || 'Via a informar', x, corpo + padding + (banner ? 43 : 66),
    textW, 2, banner ? 45 : 68, banner ? 30 : 52, 850, '#10234b');
  y = paragrafo(ctx, local(aviso) || 'Guarapuava · Paraná', x, y + (banner ? 3 : 9),
    textW, 2, banner ? 21 : 33, banner ? 18 : 28, 600, '#3b4d66') + (banner ? 12 : 24);
  const data = periodo(aviso.inicio, aviso.fim);
  const alturaData = banner ? 59 : 82;
  bloco(ctx, x, y, textW, alturaData, 12, '#e3ecfb');
  paragrafo(ctx, data, x + (banner ? 10 : 16), y + (banner ? 9 : 18),
    textW - (banner ? 20 : 32), 2, banner ? 22 : 35, banner ? 18 : 27, 780, '#10234b');
  y += alturaData + (banner ? 12 : 23);
  if (cancelado) {
    paragrafo(ctx, 'A interdição foi cancelada.', x, y, textW, 2, banner ? 23 : 36, 20, 700, '#10234b');
  } else if (banner && exibirMapa) {
    const mapaX = m + artW + 20;
    pintarMapa(ctx, mapa, base, mapaX, corpo, w - m - mapaX, rodape - corpo - 16);
    const orientacao = aviso.motivo || 'Confira o trecho e os desvios no mural.';
    if (y + 35 < rodape - 16) {
      paragrafo(ctx, orientacao, x, y, textW, 1, 19, 17, 600, '#3b4d66');
    }
  } else if (exibirMapa) {
    const alturaMapa = Math.min(story ? 565 : 412, rodape - y - (aviso.motivo ? 130 : 65));
    pintarMapa(ctx, mapa, base, x, y, textW, alturaMapa);
    if (aviso.motivo) {
      paragrafo(ctx, aviso.motivo, x, y + alturaMapa + 17, textW, 2, 30, 24, 650, '#3b4d66');
    }
  } else {
    if (aviso.motivo) y = paragrafo(ctx, aviso.motivo, x, y, textW, banner ? 1 : 3,
      banner ? 20 : 38, banner ? 17 : 30, 600, '#3b4d66') + (banner ? 6 : 25);
    if (aviso.desvio && y < rodape - (banner ? 52 : 132)) {
      texto(ctx, 'Rotas alternativas', x, y, banner ? 19 : 30, 850);
      paragrafo(ctx, aviso.desvio, x, y + (banner ? 25 : 44), textW, banner ? 1 : 4,
        banner ? 18 : 32, banner ? 16 : 27, 550, '#3b4d66');
    }
  }

  const footerH = banner ? 65 : 100;
  bloco(ctx, m, rodape, largura, footerH, 14, '#ffffff');
  const logoW = banner ? 192 : 280;
  if (marcas) {
    const logoH = logoW * marcas[1].height / marcas[1].width;
    ctx.drawImage(marcas[1], m + 16, rodape + (footerH - logoH) / 2, logoW, logoH);
  }
  const site = new URL('./', location.href);
  const endereco = demonstracao ? 'Ambiente de demonstração' : site.host + site.pathname;
  const footerX = m + logoW + 42;
  texto(ctx, 'Consulte o mural de interdições', footerX, rodape + (banner ? 10 : 20), banner ? 20 : 28, 850);
  paragrafo(ctx, endereco, footerX, rodape + (banner ? 36 : 56), w - footerX - m - 10, 1,
    banner ? 18 : 23, banner ? 14 : 18, 600, '#3b4d66');

  if (demonstracao || !['publicado', 'cancelado'].includes(aviso.estado)) {
    const rotulo = demonstracao ? 'DEMONSTRAÇÃO · AVISO FICTÍCIO' : 'RASCUNHO · AGUARDANDO PUBLICAÇÃO';
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-.22);
    ctx.globalAlpha = .96;
    bloco(ctx, -w * .34, -31, w * .68, 62, 10, '#ffc629');
    fonte(ctx, banner ? 28 : 30, 850);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#10234b';
    ctx.fillText(rotulo, 0, -19);
    ctx.restore();
  }
}

export function criarLegenda(aviso, demonstracao) {
  const cancelado = aviso.estado === 'cancelado';
  const partes = [
    demonstracao ? 'DEMONSTRAÇÃO · AVISO FICTÍCIO' : aviso.id ? '' : 'RASCUNHO · AGUARDANDO PUBLICAÇÃO',
    (cancelado ? 'Interdição cancelada' : 'Interdição ' + aviso.tipo + (aviso.natureza === 'emergencia' ? ' emergencial' : '')) +
      (aviso.via ? ' em ' + aviso.via : ''),
    [local(aviso), periodo(aviso.inicio, aviso.fim)].filter(Boolean).join('\n'),
    cancelado ? 'A interdição prevista para este trecho foi cancelada.' : aviso.motivo,
    !cancelado && aviso.desvio ? 'Rotas alternativas\n' + aviso.desvio : '',
    aviso.id ? 'Consulte o aviso completo, com as atualizações do trecho.\n' + linkAviso(aviso.id) : '',
    'Prefeitura de Guarapuava · Secretaria Municipal de Defesa Social e Mobilidade'
  ];
  return partes.filter(Boolean).join('\n\n');
}
