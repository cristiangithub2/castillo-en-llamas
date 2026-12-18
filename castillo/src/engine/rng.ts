// Azar con semilla (mulberry32): la misma semilla da la misma partida.

export interface Rng {
  next(): number;
  estado(): number;
}

export function crearRng(semilla: number): Rng {
  let s = semilla >>> 0;
  return {
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    estado: () => s,
  };
}

export function elegir<T>(rng: Rng, lista: T[]): T {
  return lista[Math.floor(rng.next() * lista.length)];
}

export function mezclar<T>(rng: Rng, lista: T[]): T[] {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
