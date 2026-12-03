import { abrirDemonstracao, config } from './config.js';
import { HISTORICO } from './avisos.js';

export async function abrirBanco() {
  if (abrirDemonstracao) return abrirDemonstracao();
  if (!config.firebase?.projectId) return null;

  const versao = 'https://www.gstatic.com/firebasejs/12.5.0/';
  const [appApi, db] = await Promise.all([
    import(versao + 'firebase-app.js'), import(versao + 'firebase-firestore.js')
  ]);
  const app = appApi.initializeApp(config.firebase);
  const firestore = db.getFirestore(app);
  const avisos = db.collection(firestore, 'interdicoes');
  const aviso = id => db.doc(avisos, id);
  const extrair = doc => {
    if (!doc.exists()) return null;
    const valor = doc.data();
    return { ...valor, id: doc.id, publicadoEm: valor.publicadoEm?.toMillis() ?? null };
  };

  let authApi, auth, validarPin;
  return {
    async listarPublicados() {
      const resultados = await db.getDocs(db.query(avisos,
        db.where('estado', 'in', ['publicado', 'cancelado']),
        db.where('fim', '>=', Date.now() - HISTORICO),
        db.orderBy('fim', 'asc')));
      return resultados.docs.map(extrair);
    },
    async buscarPublicado(id) {
      const valor = extrair(await db.getDoc(aviso(id)));
      return valor && ['publicado', 'cancelado'].includes(valor.estado) ? valor : null;
    },
    async observarAcesso(callback) {
      const [api, funcoes] = await Promise.all([
        import(versao + 'firebase-auth.js'), import(versao + 'firebase-functions.js')
      ]);
      authApi = api;
      auth = authApi.getAuth(app);
      validarPin = funcoes.httpsCallable(
        funcoes.getFunctions(app, 'southamerica-east1'), 'abrirPainelInterdicoes');
      await authApi.setPersistence(auth, authApi.browserSessionPersistence);
      let expirar, observado;
      return authApi.onIdTokenChanged(auth, async usuario => {
        clearTimeout(expirar);
        if (!usuario) {
          observado = undefined;
          return callback(false);
        }
        try {
          const { claims } = await authApi.getIdTokenResult(usuario);
          if (auth.currentUser !== usuario) return;
          const restante = Number(claims.pinAte) - Date.now();
          if (usuario.uid !== 'interdicoes-painel' || claims.interdicoes !== true || !(restante > 0)) {
            return callback(false, 'Digite a senha para acessar o painel.');
          }
          expirar = setTimeout(
            () => callback(false, 'A sessão expirou. Digite a senha para entrar de novo.'),
            restante
          );
          // A renovação automática do token não recarrega um formulário aberto.
          if (usuario !== observado) {
            observado = usuario;
            callback(true);
          }
        } catch {
          if (auth.currentUser === usuario) callback(false, 'Não foi possível validar a sessão. Digite a senha novamente.');
        }
      });
    },
    async entrar(pin) {
      const { data } = await validarPin({ pin });
      if (auth.currentUser) await authApi.signOut(auth);
      await authApi.signInWithCustomToken(auth, data.token);
    },
    sair() {
      return authApi.signOut(auth);
    },
    async listarPrivados() {
      const resultados = await db.getDocs(db.query(avisos, db.orderBy('atualizadoEm', 'desc')));
      return resultados.docs.map(extrair);
    },
    async salvar(dados, anterior, estado) {
      const ref = anterior ? aviso(anterior.id) : db.doc(avisos);
      await db.runTransaction(firestore, async transacao => {
        const documento = await transacao.get(ref);
        const registro = documento.data();
        if ((registro?.revisao ?? 0) !== (anterior?.revisao ?? 0) || (anterior && !registro)) {
          throw new Error('Outra pessoa atualizou este aviso. Recarregue o painel antes de salvar.');
        }
        transacao.set(ref, {
          ...dados, estado, atualizadoEm: db.serverTimestamp(),
          publicadoEm: registro?.publicadoEm ?? (estado === 'publicado' ? db.serverTimestamp() : null),
          revisao: (registro?.revisao ?? 0) + 1
        });
      });
      return extrair(await db.getDocFromServer(ref));
    }
  };
}
