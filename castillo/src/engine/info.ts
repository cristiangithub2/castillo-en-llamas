import { ROLES, TODOS_LOS_ROLES, type RolId } from './roles';
import { elegir, mezclar, type Rng } from './rng';
import { esAsesino, esBueno, jug, vivoEnNoche } from './consultas';
import type { Info, InfoEntregada, Intencion, Jugador, Partida } from './tipos';

/**
 * ¿Este jugador recibe información falsa esta noche?
 * Borracho o envenenado: sí. Borracho Y envenenado a la vez: los efectos se cancelan y su habilidad anda bien.
 */
export function infoAlterada(e: Partida, j: Jugador): boolean {
  const envenenado = e.noche?.envenenado === j.id;
  if (j.esBorracho) return !envenenado;
  return envenenado && ROLES[j.rol].envenenable;
}

/**
 * Vivos para la mesa: de noche, los que estaban vivos al empezar la noche.
 * Alguien que murió esta noche todavía no se anunció, así que la información lo sigue contando.
 */
const vivosPublicos = (e: Partida) => e.jugadores.filter((x) => vivoEnNoche(e, x));

/** Vecinos vivos de la Duquesa: el primero vivo a cada lado de la mesa. */
export function vecinosVivos(e: Partida, j: Jugador): Jugador[] {
  const mesa = [...e.jugadores].sort((a, b) => a.asiento - b.asiento);
  const i = mesa.findIndex((x) => x.id === j.id);
  const n = mesa.length;
  const buscar = (paso: number) => {
    for (let k = 1; k < n; k++) {
      const x = mesa[(i + paso * k + n * k) % n];
      if (vivoEnNoche(e, x) && x.id !== j.id) return x;
    }
    return null;
  };
  const res: Jugador[] = [];
  for (const x of [buscar(-1), buscar(1)]) if (x && !res.includes(x)) res.push(x);
  return res;
}

function rolFalso(e: Partida, real: RolId, rng: Rng): RolId {
  const enJuego = [...new Set(e.rolesEnJuego)].filter((r) => r !== real);
  return elegir(rng, enJuego.length ? enJuego : TODOS_LOS_ROLES.filter((r) => r !== real));
}

function infoReal(e: Partida, j: Jugador, it: Intencion, rng: Rng): Info {
  switch (j.rol) {
    case 'ADIVINA':
      return { tipo: 'SI_NO', valor: it.objetivos.some((id) => esAsesino(jug(e, id))), objetivos: it.objetivos };
    case 'DUQUESA':
      return { tipo: 'NUMERO', valor: vecinosVivos(e, j).filter(esAsesino).length };
    case 'REY': {
      // Primero los buenos que todavía no le mostraron; recién cuando vio a todos, se repiten.
      const buenos = vivosPublicos(e).filter((x) => x.id !== j.id && esBueno(x));
      const vistos = j.reyMostrados ?? [];
      const nuevos = mezclar(rng, buenos.filter((x) => !vistos.includes(x.id)));
      const repetidos = mezclar(rng, buenos.filter((x) => vistos.includes(x.id)));
      return { tipo: 'JUGADORES', ids: [...nuevos, ...repetidos].slice(0, 2).map((x) => x.id) };
    }
    case 'ENTERRADOR': {
      const roles = (e.noche?.muertes ?? []).filter((m) => m.causa === 'ASESINOS').map((m) => jug(e, m.id).rol);
      return { tipo: 'LISTA_ROLES', roles };
    }
    case 'ESPIA':
    case 'CRIACUERVOS':
    case 'SUPERVIVIENTE':
      return { tipo: 'ROLES', pares: it.objetivos.map((id) => ({ jugadorId: id, rol: jug(e, id).rol })) };
    default:
      return { tipo: 'NADA' };
  }
}

function falsear(e: Partida, j: Jugador, real: Info, rng: Rng): Info {
  switch (real.tipo) {
    case 'SI_NO':
      return { ...real, valor: !real.valor };
    case 'NUMERO':
      return { tipo: 'NUMERO', valor: elegir(rng, [0, 1, 2].filter((n) => n !== real.valor)) };
    case 'JUGADORES': {
      const otros = vivosPublicos(e).filter((x) => x.id !== j.id);
      const malos = otros.filter((x) => !esBueno(x));
      if (!malos.length) return real;
      const malo = elegir(rng, malos);
      const resto = otros.filter((x) => x.id !== malo.id);
      const ids = [malo.id];
      if (resto.length) ids.push(elegir(rng, resto).id);
      return { tipo: 'JUGADORES', ids: mezclar(rng, ids) };
    }
    case 'LISTA_ROLES': {
      const cant = Math.max(1, real.roles.length);
      const roles = mezclar(rng, vivosPublicos(e).filter((x) => x.id !== j.id)).slice(0, cant).map((x) => x.rol);
      return { tipo: 'LISTA_ROLES', roles };
    }
    case 'ROLES':
      return { tipo: 'ROLES', pares: real.pares.map((p) => ({ jugadorId: p.jugadorId, rol: rolFalso(e, p.rol, rng) })) };
    default:
      return real;
  }
}

/** Anota a quién le mostraron al Rey. Cuando ya vio a todos los buenos, arranca una vuelta nueva. */
function anotarMostradosRey(e: Partida, j: Jugador, ids: string[]) {
  const buenos = vivosPublicos(e).filter((x) => x.id !== j.id && esBueno(x)).map((x) => x.id);
  const antes = (j.reyMostrados ?? []).filter((id) => buenos.includes(id));
  const nuevos = ids.filter((id) => !antes.includes(id));
  const repetidos = ids.filter((id) => antes.includes(id));
  const vistos = [...antes, ...nuevos];
  // Si con esto ya vio a todos, la vuelta nueva empieza con los que se repitieron esta noche
  j.reyMostrados = buenos.every((id) => vistos.includes(id)) ? repetidos : vistos;
}

export function calcularInfo(e: Partida, j: Jugador, it: Intencion, rng: Rng): InfoEntregada {
  if (e.noche?.bloqueado === j.id) return { info: { tipo: 'NADA' }, alterada: false, bloqueada: true };
  const real = infoReal(e, j, it, rng);
  const alterada = infoAlterada(e, j);
  if (j.rol === 'REY' && !alterada && real.tipo === 'JUGADORES') anotarMostradosRey(e, j, real.ids);
  return { info: alterada ? falsear(e, j, real, rng) : real, alterada, bloqueada: false };
}
