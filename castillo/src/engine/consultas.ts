import { ROLES, type RolId } from './roles';
import type { Jugador, Partida } from './tipos';

export const jug = (e: Partida, id: string): Jugador => {
  const j = e.jugadores.find((x) => x.id === id);
  if (!j) throw new Error(`No existe el jugador ${id}`);
  return j;
};

export const vivos = (e: Partida) => e.jugadores.filter((j) => j.vivo);
export const bandoDe = (j: Jugador) => ROLES[j.rol].bando;
export const esAsesino = (j: Jugador) => bandoDe(j) === 'ASESINOS';
export const esBueno = (j: Jugador) => bandoDe(j) === 'PUEBLO';
export const asesinosVivos = (e: Partida) => vivos(e).filter(esAsesino);
export const conRol = (e: Partida, rol: RolId) => e.jugadores.find((j) => j.rol === rol);

/**
 * ¿Estaba vivo al empezar la noche? Quien muere de noche no se entera hasta el amanecer,
 * así que su habilidad de esa misma noche sigue funcionando.
 */
export const vivoEnNoche = (e: Partida, j: Jugador) => (e.noche && e.fase === 'NOCHE' ? e.noche.vivosAlInicio.includes(j.id) : j.vivo);

/** Peso del voto de un jugador vivo (el Aristócrata vale 2). */
export const pesoVivo = (j: Jugador) => (j.rol === 'ARISTOCRATA' ? 2 : 1);

export const sumaVotosVivos = (js: Jugador[]) => js.filter((j) => j.vivo).reduce((s, j) => s + pesoVivo(j), 0);

export type Tarea =
  | { tipo: 'DESCANSA'; motivo: string }
  | { tipo: 'ELEGIR'; cantidad: number; permiteSiMismo: boolean; permiteNadie: boolean; soloVivos: boolean }
  | { tipo: 'SI_NO' }
  | { tipo: 'AUTO_INFO' }
  | { tipo: 'SUPERVIVIENTE' }
  | { tipo: 'OBJETIVOS' };

/** Qué tiene que hacer este jugador cuando el Dios llama su número esta noche. */
export function tareaDe(e: Partida, j: Jugador): Tarea {
  const d = { tipo: 'DESCANSA' as const };
  const v = vivoEnNoche(e, j);
  switch (j.rol) {
    case 'TRAMPOSO':
    case 'ENVENENADOR':
      return v ? { tipo: 'ELEGIR', cantidad: 1, permiteSiMismo: false, permiteNadie: false, soloVivos: true } : { ...d, motivo: 'Está muerto' };
    case 'LIDER':
      if (!v) return { ...d, motivo: 'Está muerto' };
      return j.liderPerforacionUsada ? { ...d, motivo: 'Ya usó su perforación' } : { tipo: 'SI_NO' };
    case 'GUARDIAN':
      return v ? { tipo: 'ELEGIR', cantidad: 1, permiteSiMismo: true, permiteNadie: false, soloVivos: true } : { ...d, motivo: 'Está muerto' };
    case 'CAZADOR':
      return !v && j.postMuerteNoche === e.numeroNoche
        ? { tipo: 'ELEGIR', cantidad: 1, permiteSiMismo: false, permiteNadie: true, soloVivos: true }
        : { ...d, motivo: v ? 'Solo actúa la noche después de morir' : 'Ya usó su disparo' };
    case 'ALQUIMISTA':
      return !v && j.postMuerteNoche === e.numeroNoche
        ? { tipo: 'ELEGIR', cantidad: 1, permiteSiMismo: false, permiteNadie: false, soloVivos: true }
        : { ...d, motivo: v ? 'Solo actúa la noche después de morir' : 'Ya usó su intento' };
    case 'CRIACUERVOS':
      return !v && j.postMuerteNoche === e.numeroNoche
        ? { tipo: 'ELEGIR', cantidad: 1, permiteSiMismo: false, permiteNadie: false, soloVivos: false }
        : { ...d, motivo: v ? 'Solo actúa la noche después de morir' : 'Ya usó su habilidad' };
    case 'SUPERVIVIENTE':
      if (!v) return { ...d, motivo: 'Está muerto' };
      if (j.supervivienteUsado) return { ...d, motivo: 'Ya usó su habilidad' };
      if (e.numeroNoche < 4) return { ...d, motivo: `Recién puede actuar desde la noche 4` };
      return { tipo: 'SUPERVIVIENTE' };
    case 'ESPIA':
      return v
        ? { tipo: 'ELEGIR', cantidad: e.config.espiaCantidad, permiteSiMismo: false, permiteNadie: false, soloVivos: false }
        : { ...d, motivo: 'Está muerto' };
    case 'ADIVINA':
      return v ? { tipo: 'ELEGIR', cantidad: 2, permiteSiMismo: true, permiteNadie: false, soloVivos: false } : { ...d, motivo: 'Está muerto' };
    case 'REY':
    case 'DUQUESA':
    case 'ENTERRADOR':
      return v ? { tipo: 'AUTO_INFO' } : { ...d, motivo: 'Está muerto' };
    case 'CAZARRECOMPENSAS':
      // Cada noche ve cómo van sus objetivos
      return v ? { tipo: 'OBJETIVOS' } : { ...d, motivo: 'Está muerto' };
    default:
      return { ...d, motivo: v ? 'No tiene habilidad de noche' : 'Está muerto' };
  }
}
