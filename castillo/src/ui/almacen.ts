// localStorage puede no existir o fallar (modo privado, vista previa): todo va con try/catch.
export function leer<T>(clave: string): T | null {
  try {
    const v = window.localStorage.getItem(clave);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

export function guardar(clave: string, valor: unknown) {
  try {
    if (valor === null) window.localStorage.removeItem(clave);
    else window.localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    /* sin almacenamiento: la partida sigue en memoria */
  }
}
