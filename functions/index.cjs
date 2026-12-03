const { timingSafeEqual } = require('node:crypto');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const { defineSecret } = require('firebase-functions/params');
const { HttpsError, onCall } = require('firebase-functions/v2/https');

initializeApp();
const segredo = defineSecret('INTERDICOES_PIN');
const janela = 15 * 60 * 1000;
const duracaoSessao = 8 * 60 * 60 * 1000;
const limiteDeFalhas = 5;
const quatroDigitos = /^[0-9]{4}$/;

exports.abrirPainelInterdicoes = onCall({
  region: 'southamerica-east1',
  secrets: [segredo],
  maxInstances: 3,
  timeoutSeconds: 15
}, async requisicao => {
  const pin = requisicao.data?.pin;
  if (typeof pin !== 'string' || !quatroDigitos.test(pin)) {
    throw new HttpsError('invalid-argument', 'Digite os quatro dígitos.');
  }
  const correto = segredo.value();
  if (!quatroDigitos.test(correto)) {
    throw new HttpsError('failed-precondition', 'A senha do painel precisa ser configurada.');
  }

  const confere = timingSafeEqual(Buffer.from(pin), Buffer.from(correto));
  const banco = getFirestore();
  // O contador existe só no servidor e vale para toda a função, inclusive entre instâncias.
  const controle = banco.doc('interdicoes_acesso/pin');
  const resultado = await banco.runTransaction(async transacao => {
    const anterior = (await transacao.get(controle)).data();
    const agora = Date.now();
    const ativa = anterior?.liberarEm > agora;
    const falhas = ativa ? anterior.falhas : 0;
    if (falhas >= limiteDeFalhas) return 'limite';
    if (confere) return 'autorizado';
    transacao.set(controle, { falhas: falhas + 1, liberarEm: ativa ? anterior.liberarEm : agora + janela });
    return 'errado';
  });

  if (resultado === 'limite') {
    throw new HttpsError('resource-exhausted', 'Limite de tentativas atingido.');
  }
  if (resultado !== 'autorizado') {
    throw new HttpsError('permission-denied', 'Senha incorreta.');
  }
  return {
    token: await getAuth().createCustomToken('interdicoes-painel', {
      interdicoes: true,
      pinAte: Date.now() + duracaoSessao
    })
  };
});
