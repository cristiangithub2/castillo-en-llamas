import { asesinosVivos, esAsesino, sumaVotosVivos, vivos } from './consultas';
import type { Partida, Victoria } from './tipos';

const ids = (e: Partida, f: (rol: string, bando: string) => boolean) =>
  e.jugadores.filter((j) => f(j.rol, bandoDeRol(j.rol))).map((j) => j.id);

import { ROLES, type RolId } from './roles';
const bandoDeRol = (r: string) => ROLES[r as RolId].bando;

/**
 * Chequea si alguien ganó. `ultimosMuertos` = los que murieron en el último evento
 * (para la regla de "todos mueren a la vez").
 */
export function chequearVictoria(e: Partida, ultimosMuertos: string[] = []): Victoria | null {
  if (e.victoria) return e.victoria;

  // 2. Cazarrecompensas (el Bufón se resuelve en el momento de la ejecución)
  for (const c of e.jugadores.filter((j) => j.rol === 'CAZARRECOMPENSAS')) {
    if (c.objetivos.length > 0 && c.objetivos.every((o) => c.objetivosCumplidos.includes(o))) {
      return { ganador: 'CAZARRECOMPENSAS', jugadores: [c.id], motivo: 'Todos sus objetivos fueron ejecutados por votación.' };
    }
  }

  const v = vivos(e);

  // Todos muertos a la vez: si entre los últimos muertos había un asesino, ganan los asesinos.
  if (v.length === 0) {
    const huboAsesino = ultimosMuertos.some((id) => esAsesino(e.jugadores.find((j) => j.id === id)!));
    return huboAsesino
      ? { ganador: 'ASESINOS', jugadores: ids(e, (r, b) => b === 'ASESINOS' && r !== 'SOLITARIO'), motivo: 'Murieron todos a la vez y entre los últimos había un asesino.' }
      : { ganador: 'PUEBLO', jugadores: ids(e, (_r, b) => b === 'PUEBLO'), motivo: 'Murieron todos a la vez y entre los últimos no había asesinos.' };
  }

  // 3. Usurpador: único vivo
  if (v.length === 1 && v[0].rol === 'USURPADOR') {
    return { ganador: 'USURPADOR', jugadores: [v[0].id], motivo: 'Quedó último con vida.' };
  }

  const asesinos = asesinosVivos(e);

  // 4. Pueblo: no queda ningún asesino
  if (asesinos.length === 0) {
    return { ganador: 'PUEBLO', jugadores: ids(e, (_r, b) => b === 'PUEBLO'), motivo: 'No queda ningún asesino vivo.' };
  }

  // Los votos fantasma que les quedan a los muertos cuentan para su bando
  const fantasmas = (asesino: boolean) => e.jugadores.filter((j) => !j.vivo && j.votoFantasma && esAsesino(j) === asesino).length;
  const votosAsesinos = sumaVotosVivos(asesinos) + fantasmas(true);
  const votosRestoVivos = sumaVotosVivos(v.filter((j) => !esAsesino(j)));
  const votosResto = votosRestoVivos + fantasmas(false);

  if (votosRestoVivos === 0 || votosAsesinos >= votosResto) {
    // 5. Solitario: único asesino vivo
    if (asesinos.length === 1 && asesinos[0].rol === 'SOLITARIO') {
      return { ganador: 'SOLITARIO', jugadores: [asesinos[0].id], motivo: 'Quedó como único asesino e igualó en votos al resto.' };
    }
    // 6. Asesinos
    return {
      ganador: 'ASESINOS',
      jugadores: ids(e, (r, b) => b === 'ASESINOS' && r !== 'SOLITARIO'),
      motivo: 'Los asesinos igualaron o superaron en votos al resto de los vivos.',
    };
  }
  return null;
}
