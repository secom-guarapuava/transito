const bloqueio = '#b42a27';
const desvio = '#1858b8';
let baseCarregada;

export function carregarBase() {
  baseCarregada ??= fetch(new URL('./vias-guarapuava.json', import.meta.url))
    .then(resposta => {
      if (!resposta.ok) throw new Error('Base de ruas indisponível. Tente novamente.');
      return resposta.json();
    })
    .then(indexar)
    .catch(erro => {
      baseCarregada = undefined;
      throw erro;
    });
  return baseCarregada;
}

function normalizar(valor) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim()
    .replace(/^(?:r(?:ua)?|av(?:enida)?|trav(?:essa)?|al(?:ameda)?|estrada|rodovia|praca)\s+/, '')
    .replace(/^15 de novembro$/, 'xv de novembro');
}

function juntar(indice, chave, valor) {
  if (!indice.has(chave)) indice.set(chave, []);
  indice.get(chave).push(valor);
}

function metros(a, b) {
  return Math.hypot((a[0] - b[0]) * 100600, (a[1] - b[1]) * 111200);
}

export function indexar(dados) {
  const nomes = new Map();
  const vizinhos = new Map();
  const restricoes = new Map();
  const vias = dados.vias.map(([nome, aliases, mao, nos], id) => {
    new Set([nome, ...aliases.flatMap(alias => alias.split(';'))].filter(Boolean).map(normalizar))
      .forEach(chave => juntar(nomes, chave, id));
    for (let i = 1; i < nos.length; i++) {
      const a = nos[i - 1], b = nos[i], tamanho = metros(dados.nos[a], dados.nos[b]);
      const chave = a < b ? a + '/' + b : b + '/' + a;
      juntar(vizinhos, a, { no: b, via: id, tamanho, chave, permitido: mao >= 0 });
      juntar(vizinhos, b, { no: a, via: id, tamanho, chave, permitido: mao <= 0 });
    }
    return { nome, nos, mao };
  });
  for (const [no, via, destinos, regra] of dados.restricoes) {
    juntar(restricoes, no + '/' + via, { destinos, regra });
  }
  return {
    ...dados, vias, nomes, vizinhos, restricoes, barreiras: new Set(dados.barreiras),
    nomesDeVias: [...new Set(vias.map(via => via.nome).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  };
}

class Fila {
  itens = [];

  inserir(item) {
    const itens = this.itens;
    let i = itens.length;
    while (i > 0) {
      const pai = (i - 1) >> 1;
      if (itens[pai].custo <= item.custo) break;
      itens[i] = itens[pai];
      i = pai;
    }
    itens[i] = item;
  }

  retirar() {
    const itens = this.itens;
    const menor = itens[0];
    const ultimo = itens.pop();
    if (itens.length) {
      let i = 0;
      let filho = 1;
      while (filho < itens.length) {
        if (filho + 1 < itens.length && itens[filho + 1].custo < itens[filho].custo) filho++;
        if (itens[filho].custo >= ultimo.custo) break;
        itens[i] = itens[filho];
        i = filho;
        filho = i * 2 + 1;
      }
      itens[i] = ultimo;
    }
    return menor;
  }
}

function menorCaminho(base, inicio, fim, podeUsar, maximo, respeitaSentidos = false) {
  const fila = new Fila();
  const visitados = new Map();
  const primeiro = { no: inicio, custo: 0, passo: null, anterior: null };
  fila.inserir(primeiro);
  while (fila.itens.length) {
    const atual = fila.retirar();
    const chave = respeitaSentidos ? atual.no + '/' + (atual.passo?.via ?? '') + '/' + (atual.anterior?.no ?? '') : atual.no;
    if (visitados.has(chave)) continue;
    visitados.set(chave, true);
    if (atual.no === fim) {
      const passos = [];
      for (let item = atual; item.passo; item = item.anterior) passos.push(item.passo);
      return { passos: passos.reverse(), custo: atual.custo };
    }
    if (respeitaSentidos && atual.no !== inicio && base.barreiras.has(atual.no)) continue;
    for (const passo of base.vizinhos.get(atual.no) ?? []) {
      const custo = atual.custo + passo.tamanho;
      if (custo > maximo || !podeUsar(passo)) continue;
      if (respeitaSentidos && (!passo.permitido || !conversaoPermitida(base, atual, passo))) continue;
      fila.inserir({ no: passo.no, custo, passo, anterior: atual });
    }
  }
  return null;
}

function conversaoPermitida(base, atual, passo) {
  const regras = base.restricoes.get(atual.no + '/' + atual.passo?.via) ?? [];
  return regras.every(({ destinos, regra }) => {
    const destino = destinos.includes(passo.via);
    if (regra === 'only_u_turn') return destino && passo.no === atual.anterior?.no;
    if (regra === 'no_u_turn' && passo.via === atual.passo?.via) return passo.no !== atual.anterior?.no;
    return regra.startsWith('only_') ? destino : !destino;
  });
}

function identificarVias(base, nome) {
  const vias = base.nomes.get(normalizar(nome));
  if (!vias?.length) throw new Error('Via ausente na base de Guarapuava: ' + nome + '. Confira o nome ou publique com a descrição do local.');
  return new Set(vias);
}

function cruzamentos(base, via, lateral) {
  const nos = new Set([...lateral].flatMap(id => base.vias[id].nos));
  return [...new Set([...via].flatMap(id => base.vias[id].nos.filter(no => nos.has(no))))];
}

function localizarTrecho(base, via, de, ate) {
  const comeco = cruzamentos(base, via, identificarVias(base, de));
  const final = cruzamentos(base, via, identificarVias(base, ate));
  const opcoes = [];
  for (const a of comeco) {
    for (const b of final) {
      if (a === b) continue;
      const percurso = menorCaminho(base, a, b, passo => via.has(passo.via), 6500);
      if (percurso) opcoes.push({ a, b, percurso });
    }
  }
  opcoes.sort((a, b) => a.percurso.custo - b.percurso.custo);
  if (!opcoes.length) throw new Error('Os cruzamentos não formam um trecho contínuo nessa via. Confira as ruas informadas.');
  const [escolha, outra] = opcoes;
  if (outra && metros(base.nos[escolha.a], base.nos[outra.a]) + metros(base.nos[escolha.b], base.nos[outra.b]) > 50) {
    throw new Error('A base encontrou mais de um trecho possível. Indique cruzamentos mais específicos.');
  }
  return escolha;
}

function projetar(alvo, a, b) {
  const dx = (b[0] - a[0]) * 100600, dy = (b[1] - a[1]) * 111200;
  const produto = dx * (alvo[0] - a[0]) * 100600 + dy * (alvo[1] - a[1]) * 111200;
  const t = Math.max(0, Math.min(1, produto / (dx * dx + dy * dy || 1)));
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
}

function localizarEndereco(base, via, texto, numero) {
  const endereco = base.enderecos.filter(([rua, n]) => normalizar(rua) === normalizar(texto) &&
    n.toLowerCase() === numero.toLowerCase());
  if (!endereco.length) throw new Error('Esse número não está na base de endereços. Informe o trecho entre duas ruas para gerar o mapa.');
  const local = endereco[0][2];
  if (endereco.some(([, , coord]) => metros(coord, local) > 70)) {
    throw new Error('O número aparece em locais diferentes. Informe o trecho entre duas ruas para gerar o mapa.');
  }
  let distancia = 85;
  let ponto;
  for (const id of via) {
    const { nos } = base.vias[id];
    for (let i = 1; i < nos.length; i++) {
      const projecao = projetar(local, base.nos[nos[i - 1]], base.nos[nos[i]]);
      const medida = metros(projecao, local);
      if (medida < distancia) {
        distancia = medida;
        ponto = projecao;
      }
    }
  }
  if (!ponto) throw new Error('O endereço fica longe da via informada. Cadastre o trecho entre duas ruas.');
  return { bloqueio: [ponto], ida: [], volta: [], textos: [] };
}

function linha(base, inicio, percurso) {
  return percurso ? [base.nos[inicio], ...percurso.passos.map(({ no }) => base.nos[no])] : [];
}

function instrucao(base, caminho) {
  if (!caminho) return '';
  const vias = caminho.passos.map(({ via }) => base.vias[via].nome);
  if (vias.some(nome => !nome)) return '';
  return vias.filter((nome, i) => nome !== vias[i - 1]).join(' → ');
}

export function sugerirMapa(base, dados) {
  const via = identificarVias(base, dados.via);
  if (dados.modo === 'endereco') return localizarEndereco(base, via, dados.via, dados.numero);
  const { a, b, percurso } = localizarTrecho(base, via, dados.de, dados.ate);
  const bloqueados = new Set(percurso.passos.map(({ chave }) => chave));
  const maximo = Math.min(8000, Math.max(1000, percurso.custo * 4 + 300));
  const liberado = passo => !bloqueados.has(passo.chave);
  const ida = menorCaminho(base, a, b, liberado, maximo, true);
  const volta = menorCaminho(base, b, a, liberado, maximo, true);
  return {
    bloqueio: linha(base, a, percurso), ida: linha(base, a, ida), volta: linha(base, b, volta),
    textos: [instrucao(base, ida), instrucao(base, volta)]
  };
}

export function lerMapa(valor) {
  try {
    const mapa = JSON.parse(valor);
    const valido = ['bloqueio', 'ida', 'volta'].every(campo => Array.isArray(mapa?.[campo]) &&
      mapa[campo].length <= 1500 && mapa[campo].every(p => Array.isArray(p) && p.length === 2 &&
        p[0] >= -51.54 && p[0] <= -51.39 && p[1] >= -25.45 && p[1] <= -25.32 &&
        p.every(Number.isFinite)));
    return valido && mapa.bloqueio.length ? mapa : null;
  } catch {
    return null;
  }
}

function tracar(ctx, linha, projetarPonto) {
  ctx.beginPath();
  linha.forEach((p, i) => {
    const [x, y] = projetarPonto(p);
    if (i) ctx.lineTo(x, y);
    else ctx.moveTo(x, y);
  });
}

export function desenharMapa(canvas, mapa, base, largura = 900, altura = 460) {
  canvas.width = largura;
  canvas.height = altura;
  const ctx = canvas.getContext('2d');
  const pontos = [...mapa.bloqueio, ...mapa.ida, ...mapa.volta];
  const min = [Math.min(...pontos.map(p => p[0])), Math.min(...pontos.map(p => p[1]))];
  const max = [Math.max(...pontos.map(p => p[0])), Math.max(...pontos.map(p => p[1]))];
  const centro = min.map((m, i) => (m + max[i]) / 2);
  const sx = 100600, sy = 111200;
  const escala = Math.min(largura / Math.max((max[0] - min[0]) * sx + 190, 355),
    altura / Math.max((max[1] - min[1]) * sy + 156, 260));
  const projetarPonto = ([lon, lat]) => [(lon - centro[0]) * sx * escala + largura / 2,
    (centro[1] - lat) * sy * escala + altura / 2];
  ctx.fillStyle = '#e9eef4';
  ctx.fillRect(0, 0, largura, altura);
  ctx.lineJoin = ctx.lineCap = 'round';
  const u = largura / 900;
  const exibido = canvas.getBoundingClientRect().width;
  const escalaRotulo = exibido ? Math.max(u, (largura / exibido) * .61) : u;
  const labels = [];
  for (const via of base?.vias ?? []) {
    const linha = via.nos.map(i => base.nos[i]);
    if (!linha.some(p => {
      const [x, y] = projetarPonto(p);
      return x >= -70 && x <= largura + 70 && y >= -70 && y <= altura + 70;
    })) continue;
    tracar(ctx, linha, projetarPonto);
    ctx.strokeStyle = '#bac7d9';
    ctx.lineWidth = 9 * u;
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 6 * u;
    ctx.stroke();
    if (via.nome) {
      for (let i = 1; i < linha.length; i++) {
        const a = projetarPonto(linha[i - 1]), b = projetarPonto(linha[i]);
        const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
        if (x < .10 * largura || x > .90 * largura || y < .08 * altura || y > .90 * altura) continue;
        const distancia = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (distancia >= 60 * u) labels.push({ x, y, nome: via.nome, distancia });
      }
    }
  }
  ctx.font = '600 ' + 17 * escalaRotulo + 'px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const colocados = [];
  for (const item of labels.sort((a, b) => b.distancia - a.distancia)) {
    const w = ctx.measureText(item.nome).width / 2;
    if (item.x < w + 8 * u || item.x > largura - w - 8 * u ||
        colocados.some(outro => outro.nome === item.nome || Math.abs(outro.x - item.x) < outro.w + w + 10 * u &&
          Math.abs(outro.y - item.y) < 25 * escalaRotulo)) continue;
    ctx.strokeStyle = '#f7f9fc';
    ctx.fillStyle = '#42536d';
    ctx.lineWidth = 4 * u;
    ctx.strokeText(item.nome, item.x, item.y);
    ctx.fillText(item.nome, item.x, item.y);
    colocados.push({ ...item, w });
    if (colocados.length === 12) break;
  }
  for (const rota of [mapa.ida, mapa.volta]) {
    if (!rota.length) continue;
    tracar(ctx, rota, projetarPonto);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 10 * u;
    ctx.stroke();
    ctx.strokeStyle = desvio;
    ctx.lineWidth = 6 * u;
    ctx.setLineDash([10 * u, 8 * u]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  const via = mapa.bloqueio;
  if (via.length > 1) {
    tracar(ctx, via, projetarPonto);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 15 * u;
    ctx.stroke();
    ctx.strokeStyle = bloqueio;
    ctx.lineWidth = 9 * u;
    ctx.stroke();
  }
  for (const ponto of new Set([via[0], via.at(-1)])) {
    const [x, y] = projetarPonto(ponto);
    ctx.beginPath();
    ctx.arc(x, y, (via.length === 1 ? 10 : 7) * u, 0, 2 * Math.PI);
    ctx.fillStyle = bloqueio;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2.5 * u;
    ctx.stroke();
  }
}

export function legendaDaFigura(figura, mapa) {
  figura.querySelector('.chave-bloqueio').textContent = mapa.bloqueio.length === 1 ?
    'Local informado' : 'Trecho interditado';
  figura.querySelector('.chave-desvio').hidden = !mapa.ida.length && !mapa.volta.length;
}
