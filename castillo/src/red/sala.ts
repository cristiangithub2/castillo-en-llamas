// Sala multijugador: qué se guarda en la red y cómo se traduce entre el Dios y los jugadores.
//
// salas/{CODIGO}/
//   creada       número (fecha)
//   lobby/{jid}  { nombre, sinCelular?, conectado? }   jugadores anotados
//   orden        JSON: jids en el orden de la mesa (lo decide el Dios)
//   jids         JSON: jids de la partida, en el mismo orden que los jugadores del motor (j1, j2, ...)
//   publico      JSON VistaPublica   (lo escribe el Dios; lo leen todos)
//   privado/{jid} JSON VistaPrivada  (lo escribe el Dios; lo lee ese jugador)
//   acciones/{id} JSON AccionJugador (lo escriben los jugadores; el Dios lo procesa y lo borra)

import { ROLES, type RolId } from '../engine/roles';
import { tareaDe, vivoEnNoche } from '../engine/consultas';
import { totalVotos } from '../engine/motor';
import type { Accion, Fase, Partida } from '../engine/tipos';
import { consignaParaJugador, textoBloqueo } from '../ui/consignas';
import { descripcionDe } from '../ui/comunes';
import { laRed } from './red';

export interface JugadorLobby {
  nombre: string;
  sinCelular?: boolean;
  conectado?: boolean;
}

export interface VistaPublica {
  fase: 'LOBBY' | Fase;
  numeroNoche: number;
  numeroDia: number;
  jugadores: { id: string; nombre: string; vivo: boolean; fantasma: boolean }[];
  resumen: string | null;
  dia: {
    minimo: number;
    nominaron: string[];
    nominados: string[];
    ejecutado: string | null;
    avisos: string[];
    nominaciones: { id: string; nominadorId: string; nominadoId: string; cerrada: boolean; total: number; votantes: string[] }[];
  } | null;
  victoria: { titulo: string; motivo: string; ganadores: string[] } | null;
  roles: { id: string; rol: string }[] | null; // solo al final
}

export interface VistaPrivada {
  miId: string;
  rol: RolId;
  numeroNoche: number;
  descripcion: string;
  objetivos: { nombre: string; cumplido: boolean }[] | null;
  ayuda: { accion: string; detalle: string; bloqueo: string | null } | null; // solo de noche
}

export type AccionJugador =
  | { tipo: 'NOMINAR'; jid: string; nominadoId: string }
  | { tipo: 'VOTO'; jid: string; nominacionId: string; quiere: boolean };

const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin I ni O para no confundir con 1 y 0
export const rutaSala = (c: string) => `salas/${c}`;

export async function crearSala(): Promise<string> {
  const red = laRed();
  for (let i = 0; i < 20; i++) {
    const c = Array.from({ length: 4 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('');
    if (!(await red.get(`${rutaSala(c)}/creada`))) {
      await red.set(rutaSala(c), { creada: Date.now() });
      return c;
    }
  }
  throw new Error('No se pudo crear la sala. Probá de nuevo.');
}

export const idNuevo = (pre: string) => `${pre}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** La partida ya empezó y no se sabe quién es: hay que elegir de la lista. */
export class ElegirJugador extends Error {
  constructor(public candidatos: { jid: string; nombre: string; conectado: boolean }[]) {
    super('La partida ya empezó. Tocá tu nombre para volver a tu lugar.');
  }
}

const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Entra a la sala y devuelve el jid y el nombre con el que quedó.
 * Si la partida ya empezó, solo se puede volver a un lugar de la partida (nunca se crea uno nuevo):
 * por el celular de antes, por el nombre, o eligiendo de la lista (`jidElegido`).
 */
export async function unirseASala(codigo: string, nombre: string, jidPrevio?: string, jidElegido?: string): Promise<{ jid: string; nombre: string }> {
  const red = laRed();
  const c = codigo.toUpperCase().trim();
  if (!(await red.get(`${rutaSala(c)}/creada`))) throw new Error('No existe una sala con ese código.');
  const lobby = ((await red.get(`${rutaSala(c)}/lobby`)) ?? {}) as Record<string, JugadorLobby>;
  const jidsTxt = (await red.get(`${rutaSala(c)}/jids`)) as string | null;
  const enPartida = jidsTxt ? ((JSON.parse(jidsTxt) as (string | null)[]).filter((x): x is string => !!x && x.startsWith('p'))) : null;

  let jid: string;
  if (enPartida) {
    // Partida empezada: volver al mismo lugar
    const porNombre = enPartida.find((id) => lobby[id] && igual(lobby[id].nombre, nombre));
    const elegido = [jidElegido, jidPrevio, porNombre].find((id) => id && enPartida.includes(id));
    if (!elegido) {
      throw new ElegirJugador(enPartida.map((id) => ({ jid: id, nombre: lobby[id]?.nombre ?? '?', conectado: !!lobby[id]?.conectado })));
    }
    jid = elegido;
    nombre = lobby[jid]?.nombre ?? nombre;
  } else {
    // Todavía en la sala de espera: si ya hay alguien con ese nombre y celular, vuelve a ser él
    const mismoNombre = Object.entries(lobby).find(([, j]) => !j.sinCelular && igual(j.nombre, nombre));
    jid = jidPrevio ?? mismoNombre?.[0] ?? idNuevo('p');
  }
  await red.update(`${rutaSala(c)}/lobby/${jid}`, { nombre: nombre.trim(), conectado: true });
  red.alDesconectar(`${rutaSala(c)}/lobby/${jid}/conectado`, false);
  return { jid, nombre: nombre.trim() };
}

/** Salir: antes de empezar se borra de la sala; con la partida empezada solo queda desconectado (puede volver). */
export async function salirDeSala(codigo: string, jid: string) {
  const red = laRed();
  const empezada = !!(await red.get(`${rutaSala(codigo)}/jids`));
  if (empezada) await red.update(`${rutaSala(codigo)}/lobby/${jid}`, { conectado: false });
  else await red.remove(`${rutaSala(codigo)}/lobby/${jid}`);
}

const NOMBRE_GANADOR: Record<string, string> = {
  BUFON: 'Ganó el Bufón',
  CAZARRECOMPENSAS: 'Ganó el Cazarrecompensas',
  USURPADOR: 'Ganó el Usurpador',
  PUEBLO: 'Ganó el Pueblo',
  SOLITARIO: 'Ganó el Solitario',
  ASESINOS: 'Ganaron los Asesinos',
};

/** Lo que pueden ver todos. Nunca incluye roles (salvo al terminar la partida). */
export function vistaPublica(e: Partida): VistaPublica {
  const d = e.dia;
  return {
    fase: e.fase,
    numeroNoche: e.numeroNoche,
    numeroDia: e.numeroDia,
    jugadores: [...e.jugadores].sort((a, b) => a.asiento - b.asiento).map((j) => ({ id: j.id, nombre: j.nombre, vivo: j.vivo, fantasma: !j.vivo && j.votoFantasma })),
    resumen: e.fase === 'AMANECER' || e.fase === 'ATARDECER' ? (e.resumen?.texto ?? null) : null,
    dia:
      e.fase === 'DIA' && d
        ? {
            minimo: e.config.votosMinimos,
            nominaron: d.nominaron,
            nominados: d.nominados,
            ejecutado: d.ejecutado,
            avisos: d.avisos.map((a) => (typeof a === 'string' ? a : a.texto)),
            nominaciones: d.nominaciones.map((n) => ({
              id: n.id,
              nominadorId: n.nominadorId,
              nominadoId: n.nominadoId,
              cerrada: n.cerrada,
              total: totalVotos(n.votos),
              votantes: n.votos.map((v) => v.votanteId),
            })),
          }
        : null,
    victoria: e.victoria
      ? { titulo: tituloGanador(e.victoria.ganador), motivo: e.victoria.motivo, ganadores: e.victoria.jugadores }
      : null,
    roles: e.fase === 'FIN' ? e.jugadores.map((j) => ({ id: j.id, rol: ROLES[j.rol].nombre })) : null,
  };
}
const tituloGanador = (g: string) => NOMBRE_GANADOR[g] ?? 'Fin de la partida';

/** Lo que ve un jugador en su celular. La ayuda nocturna nunca dice si está envenenado o es el Borracho. */
export function vistaPrivada(e: Partida, id: string): VistaPrivada {
  const j = e.jugadores.find((x) => x.id === id)!;
  let ayuda: VistaPrivada['ayuda'] = null;
  if (e.fase === 'NOCHE' && e.noche) {
    const tarea = tareaDe(e, j);
    const c = consignaParaJugador(e, j, tarea);
    const bloqueado = e.noche.bloqueado === j.id && vivoEnNoche(e, j) && tarea.tipo !== 'DESCANSA';
    ayuda = { accion: c.accion, detalle: c.detalle, bloqueo: bloqueado ? textoBloqueo(j) : null };
  }
  const nombre = (x: string) => e.jugadores.find((y) => y.id === x)?.nombre ?? '?';
  return {
    miId: j.id,
    rol: j.rol,
    numeroNoche: j.numeroNoche,
    descripcion: descripcionDe(e, j.rol),
    objetivos: j.rol === 'CAZARRECOMPENSAS' ? j.objetivos.map((o) => ({ nombre: nombre(o), cumplido: j.objetivosCumplidos.includes(o) })) : null,
    ayuda,
  };
}

/** Publica en la red todo lo que tienen que ver los jugadores. */
export async function publicar(codigo: string, e: Partida, jids: (string | null)[]) {
  const red = laRed();
  const valores: Record<string, unknown> = { publico: JSON.stringify(vistaPublica(e)), jids: JSON.stringify(jids) };
  e.jugadores.forEach((j, i) => {
    const jid = jids[i];
    if (jid) valores[`privado/${jid}`] = JSON.stringify(vistaPrivada(e, j.id));
  });
  await red.update(rutaSala(codigo), valores);
}

/** Traduce lo que mandó un celular a una acción del motor (o null si ya no corresponde). */
export function accionDesdeJugador(e: Partida, a: AccionJugador, jids: (string | null)[]): Accion | null {
  const i = jids.indexOf(a.jid);
  if (i < 0 || e.fase !== 'DIA' || !e.dia) return null;
  const yo = e.jugadores[i].id;
  if (a.tipo === 'NOMINAR') return { t: 'NOMINAR', nominadorId: yo, nominadoId: a.nominadoId };
  const nom = e.dia.nominaciones.find((n) => n.id === a.nominacionId);
  if (!nom || nom.cerrada) return null;
  const ya = nom.votos.some((v) => v.votanteId === yo);
  if (ya === a.quiere) return null; // ya está como lo pide
  return { t: 'VOTO', nominacionId: nom.id, votanteId: yo, origen: 'CEL' };
}
