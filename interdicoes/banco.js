import { abrirDemonstracao, config } from './config.js';
import { HISTORICO } from './avisos.js';

export const contaDoPainel = {
  uid: 'interdicoes-painel',
  email: 'painel-interdicoes@transito-guarapuava.firebaseapp.com'
};
const duracaoDaSessao = 8 * 60 * 60 * 1000;

// O Firebase exige uma senha de pelo menos seis caracteres.
export const senhaDoPainel = pin => 'Transito-Gua#' + pin;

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

  let authApi, auth;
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
      authApi = await import(versao + 'firebase-auth.js');
      auth = authApi.getAuth(app);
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
          const restante = Number(claims.auth_time) * 1000 + duracaoDaSessao - Date.now();
          if (usuario.uid !== contaDoPainel.uid || claims.firebase?.sign_in_provider !== 'password' || !(restante > 0)) {
            observado = undefined;
            return callback(false, 'Digite a senha para acessar o painel.');
          }
          expirar = setTimeout(() => {
            observado = undefined;
            callback(false, 'A sessão expirou. Digite a senha para entrar de novo.');
          }, restante);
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
      if (!/^[0-9]{4}$/.test(pin)) throw new Error('Digite os quatro dígitos.');
      await authApi.signInWithEmailAndPassword(auth, contaDoPainel.email, senhaDoPainel(pin));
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
