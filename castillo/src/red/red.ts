// Capa de red: lo mínimo que la app necesita de una base en tiempo real.
// Hay dos implementaciones con la misma interfaz:
//  - Firebase Realtime Database (la real)
//  - Local: localStorage + BroadcastChannel, para probar con varias pestañas sin internet (?red=local)

import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, update, push, remove, get, onValue, onDisconnect } from 'firebase/database';

export interface Red {
  get(ruta: string): Promise<unknown>;
  set(ruta: string, valor: unknown): Promise<void>;
  update(ruta: string, valores: Record<string, unknown>): Promise<void>;
  push(ruta: string, valor: unknown): Promise<string>;
  remove(ruta: string): Promise<void>;
  /** Llama a cb con el valor actual y cada vez que cambia. Devuelve una función para dejar de escuchar. */
  escuchar(ruta: string, cb: (valor: unknown) => void): () => void;
  /** Si este dispositivo se desconecta, escribe `valor` en `ruta`. */
  alDesconectar(ruta: string, valor: unknown): void;
}

// Estos datos no son secretos: identifican el proyecto y van dentro de cualquier app web.
const firebaseConfig = {
  apiKey: 'AIzaSyBBqW_MsByOWkDql_ufPpPdSBkBEam9MxE',
  authDomain: 'castillo-en-llamas.firebaseapp.com',
  databaseURL: 'https://castillo-en-llamas-default-rtdb.firebaseio.com',
  projectId: 'castillo-en-llamas',
  storageBucket: 'castillo-en-llamas.firebasestorage.app',
  messagingSenderId: '850244178097',
  appId: '1:850244178097:web:1fb2369bbb3748b2b21290',
};

function redFirebase(): Red {
  const db = getDatabase(initializeApp(firebaseConfig));
  return {
    get: async (r) => (await get(ref(db, r))).val(),
    set: (r, v) => set(ref(db, r), v),
    update: (r, v) => update(ref(db, r), v),
    push: async (r, v) => {
      const nuevo = push(ref(db, r));
      await set(nuevo, v);
      return nuevo.key!;
    },
    remove: (r) => remove(ref(db, r)),
    escuchar: (r, cb) => onValue(ref(db, r), (snap) => cb(snap.val())),
    alDesconectar: (r, v) => {
      onDisconnect(ref(db, r)).set(v);
    },
  };
}

// ── Red local para pruebas ──────────────────────────────────────────────
const CLAVE = 'castillo.red-local';
type Arbol = Record<string, unknown>;

function leerArbol(): Arbol {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) || '{}');
  } catch {
    return {};
  }
}
const partes = (r: string) => r.split('/').filter(Boolean);
function leerEn(a: Arbol, r: string): unknown {
  let x: unknown = a;
  for (const p of partes(r)) {
    if (x === null || typeof x !== 'object') return null;
    x = (x as Arbol)[p];
  }
  return x === undefined ? null : x;
}
function escribirEn(a: Arbol, r: string, v: unknown) {
  const ps = partes(r);
  let x = a;
  for (const p of ps.slice(0, -1)) {
    if (typeof x[p] !== 'object' || x[p] === null) x[p] = {};
    x = x[p] as Arbol;
  }
  const ult = ps[ps.length - 1];
  if (v === null || v === undefined) delete x[ult];
  else x[ult] = JSON.parse(JSON.stringify(v));
}

function redLocal(): Red {
  const canal = new BroadcastChannel('castillo-red-local');
  const oyentes = new Set<() => void>();
  const avisar = () => {
    canal.postMessage('cambio');
    oyentes.forEach((f) => f());
  };
  canal.onmessage = () => oyentes.forEach((f) => f());
  // El aviso por BroadcastChannel puede llegar antes de que el cambio en localStorage sea visible en otra pestaña:
  // el evento 'storage' llega cuando ya se puede leer.
  window.addEventListener('storage', (ev) => {
    if (ev.key === CLAVE) oyentes.forEach((f) => f());
  });
  const modificar = (f: (a: Arbol) => void) => {
    const a = leerArbol();
    f(a);
    localStorage.setItem(CLAVE, JSON.stringify(a));
    avisar();
  };
  let n = 0;
  return {
    get: async (r) => leerEn(leerArbol(), r),
    set: async (r, v) => modificar((a) => escribirEn(a, r, v)),
    update: async (r, vs) => modificar((a) => Object.entries(vs).forEach(([k, v]) => escribirEn(a, `${r}/${k}`, v))),
    push: async (r, v) => {
      const k = `k${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      modificar((a) => escribirEn(a, `${r}/${k}`, v));
      return k;
    },
    remove: async (r) => modificar((a) => escribirEn(a, r, null)),
    escuchar: (r, cb) => {
      let ultimo = '__nada__';
      const revisar = () => {
        const v = leerEn(leerArbol(), r);
        const s = JSON.stringify(v);
        if (s !== ultimo) {
          ultimo = s;
          cb(v);
        }
      };
      oyentes.add(revisar);
      revisar();
      return () => oyentes.delete(revisar);
    },
    alDesconectar: () => {},
  };
}

let red: Red | null = null;
/** La red que usa la app. Con ?red=local en la dirección, usa la red de prueba. */
export function laRed(): Red {
  if (!red) {
    const local = typeof location !== 'undefined' && new URLSearchParams(location.search).get('red') === 'local';
    red = local ? redLocal() : redFirebase();
  }
  return red;
}
