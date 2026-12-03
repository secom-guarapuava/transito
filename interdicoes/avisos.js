export const HORA = 60 * 60 * 1000;
export const HISTORICO = 30 * 24 * HORA;
export const fuso = 'America/Sao_Paulo';

const componentes = new Intl.DateTimeFormat('sv-SE', {
  timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
});
const dataHora = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, dateStyle: 'short', timeStyle: 'short' });
const somenteData = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, day: '2-digit', month: '2-digit', year: 'numeric' });
const somenteHora = new Intl.DateTimeFormat('pt-BR', { timeZone: fuso, hour: '2-digit', minute: '2-digit' });

export function campoData(millis) {
  return Number.isFinite(millis) && millis > 0 ? componentes.format(millis).replace(' ', 'T') : '';
}

export function lerData(valor) {
  if (!valor) return 0;
  const alvo = Date.parse(valor + 'Z');
  let instante = alvo + 3 * HORA;
  for (let passo = 0; passo < 2; passo++) {
    instante += alvo - Date.parse(campoData(instante) + 'Z');
  }
  return campoData(instante) === valor ? instante : 0;
}

export const formatarDataHora = instante => instante ? dataHora.format(instante) : 'A definir';

export function periodo(inicio, fim) {
  if (!inicio || !fim) return 'Horário a definir';
  if (somenteData.format(inicio) === somenteData.format(fim)) {
    return somenteData.format(inicio) + ' · ' + somenteHora.format(inicio) + ' às ' + somenteHora.format(fim);
  }
  return formatarDataHora(inicio) + ' a ' + formatarDataHora(fim);
}

export function local(avis) {
  const referencia = avis.modo === 'endereco' ? (avis.numero && 'nº ' + avis.numero) :
    (avis.de && avis.ate && 'Entre ' + avis.de + ' e ' + avis.ate);
  return [referencia, avis.bairro].filter(Boolean).join(' · ');
}

export function status(avis, agora = Date.now()) {
  if (avis.estado === 'cancelado') return ['cancelado', 'Cancelada'];
  if (avis.estado === 'rascunho') return ['rascunho', 'Rascunho'];
  if (agora >= avis.fim) return ['encerrado', 'Encerrada'];
  if (agora >= avis.inicio) return ['andamento', 'Em andamento'];
  return ['programado', 'Programada'];
}

export function linkAviso(id, url = location.href) {
  const endereco = new URL('./', url);
  if (id) endereco.searchParams.set('aviso', id);
  return endereco.href;
}

export function exigirAntecedencia(antigo, dados) {
  return antigo?.estado !== 'publicado' || antigo.natureza !== dados.natureza ||
    dados.inicio !== antigo.inicio ||
    ['modo', 'via', 'numero', 'de', 'ate', 'tipo'].some(campo => dados[campo] !== antigo[campo]);
}

export function validarPublicacao(dados, antigo, agora = Date.now()) {
  if (!dados.inicio || !dados.fim || dados.fim <= dados.inicio) {
    return 'Informe um término posterior ao início da interdição.';
  }
  if (dados.natureza === 'programada') {
    if (!dados.desvio) return 'Informe as rotas alternativas para publicar o aviso programado.';
    if (exigirAntecedencia(antigo, dados) && dados.inicio - agora < 48 * HORA) {
      return 'O início de uma interdição programada deve estar a pelo menos 48 horas da publicação.';
    }
  }
  if (antigo?.estado !== 'publicado' && dados.fim <= agora) return 'O término precisa estar no futuro para publicar.';
  if (dados.mapa && !dados.revisado) return 'Confira o mapa e marque a confirmação antes de publicar.';
  return '';
}
