import { ROLES } from '../engine/roles';
import type { Tarea } from '../engine/consultas';
import type { Jugador, Partida } from '../engine/tipos';

/** Consigna que lee el jugador (nunca la dice el Dios en voz alta): la acción en grande, el detalle más chico. */
export function consignaParaJugador(e: Partida, j: Jugador, tarea: Tarea): { accion: string; detalle: string } {
  if (tarea.tipo === 'DESCANSA') return { accion: 'Descansás', detalle: 'Esta noche no tenés nada que hacer' };
  const n = e.config.espiaCantidad;
  switch (j.rol) {
    case 'TRAMPOSO': return { accion: 'Señalá', detalle: 'a quién bloqueás esta noche' };
    case 'ENVENENADOR': return { accion: 'Señalá', detalle: 'a quién envenenás esta noche' };
    case 'LIDER': return { accion: 'Asentí o negá', detalle: '¿Usás tu perforación esta noche?' };
    case 'GUARDIAN': return { accion: 'Señalá', detalle: 'a quién protegés esta noche (podés elegirte a vos)' };
    case 'CAZADOR': return { accion: 'Señalá', detalle: 'a quién le disparás. Si no querés disparar, negá con la cabeza' };
    case 'SUPERVIVIENTE': return { accion: 'Señalá a 2', detalle: 'para ver su rol. Si no usás tu habilidad, negá con la cabeza' };
    case 'ALQUIMISTA': return { accion: 'Señalá', detalle: 'a quien creés que es asesino. Si acertás, revivís' };
    case 'ESPIA': return { accion: `Señalá a ${n}`, detalle: n === 1 ? 'para conocer su rol' : 'para conocer sus roles' };
    case 'ADIVINA': return { accion: 'Señalá a 2', detalle: 'y vas a saber si entre ellos hay algún asesino' };
    case 'CRIACUERVOS': return { accion: 'Señalá a 1', detalle: 'para conocer su rol' };
    case 'REY': return { accion: 'Mirá', detalle: 'el Dios te muestra a 2 personas buenas' };
    case 'DUQUESA': return { accion: 'Mirá', detalle: 'el Dios te muestra cuántos de tus vecinos son asesinos' };
    case 'ENTERRADOR': return { accion: 'Mirá', detalle: 'el Dios te muestra qué personajes mataron los asesinos' };
    case 'CAZARRECOMPENSAS': return { accion: 'Mirá', detalle: 'el Dios te muestra cómo van tus objetivos' };
    default: return { accion: 'Esperá', detalle: '' };
  }
}

/** Qué le decimos al jugador bloqueado por el Tramposo (sin revelar envenenamiento ni Borracho). */
export function textoBloqueo(j: Jugador): string {
  if (j.rol === 'GUARDIAN') return 'Esta noche estás bloqueado: no podés proteger a nadie.';
  if (ROLES[j.rol].tipoNoche === 'INFO') return 'Esta noche estás bloqueado: no hay información para vos.';
  return 'Esta noche estás bloqueado: tu habilidad no funciona.';
}

