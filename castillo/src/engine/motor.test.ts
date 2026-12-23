import { describe, expect, it } from 'vitest';
import { aplicar, crearPartida, resultadoAsesinos, rolesAlAzar } from './motor';
import { jug, tareaDe } from './consultas';
import { chequearVictoria } from './victoria';
import type { RolId } from './roles';
import type { Partida } from './tipos';

const config = { espiaCantidad: 1 as const, votosMinimos: 3, conBorracho: false, cazarrecompensasObjetivos: 3 as const };

/** Crea una partida con roles fijos: nombres[i] recibe roles[i]. Ids: j1, j2, ... */
function partida(roles: RolId[], semilla = 7): Partida {
  const nombres = roles.map((_, i) => `P${i + 1}`);
  return crearPartida({ nombres, roles, asignacion: roles, config, semilla });
}

const idDe = (e: Partida, rol: RolId) => e.jugadores.find((j) => j.rol === rol)!.id;

/** Juega una noche completa: asesinos matan a `victima`, y cada rol llamado hace lo que diga `acciones`. */
function noche(e: Partida, victima: string, acciones: Partial<Record<RolId, { objetivos?: string[]; si?: boolean }>> = {}) {
  e = aplicar(e, { t: 'INICIAR_NOCHE' });
  for (const j of e.jugadores.filter((x) => x.vivo && ['ESPADAS'].includes(rolPalo(x.rol)))) {
    e = aplicar(e, { t: 'SENALAR', asesinoId: j.id, objetivos: [victima] });
  }
  e = aplicar(e, { t: 'CONFIRMAR_ASESINOS' });
  while (e.noche!.subfase === 'LLAMADAS') {
    const j = jug(e, e.noche!.orden[e.noche!.indice]);
    const t = tareaDe(e, j);
    const acc = acciones[j.rol];
    if (t.tipo !== 'DESCANSA' && acc) {
      e = aplicar(e, { t: 'REGISTRAR', jugadorId: j.id, intencion: { objetivos: acc.objetivos ?? [], si: acc.si } });
    } else if (t.tipo === 'AUTO_INFO') {
      e = aplicar(e, { t: 'REGISTRAR', jugadorId: j.id, intencion: { objetivos: [] } });
    }
    e = aplicar(e, { t: 'SIGUIENTE' });
  }
  return aplicar(e, { t: 'AMANECER' });
}
import { ROLES } from './roles';
const rolPalo = (r: RolId) => ROLES[r].palo;

describe('preparación', () => {
  it('los números de noche respetan el orden de ejecución', () => {
    const e = partida(['GUARDIAN', 'TRAMPOSO', 'ADIVINA', 'SANTO', 'ENVENENADOR', 'VIRGEN']);
    const n = (r: RolId) => jug(e, idDe(e, r)).numeroNoche;
    expect(n('TRAMPOSO')).toBeLessThan(n('ENVENENADOR'));
    expect(n('ENVENENADOR')).toBeLessThan(n('GUARDIAN'));
    expect(n('GUARDIAN')).toBeLessThan(n('ADIVINA'));
    expect(new Set(e.jugadores.map((j) => j.numeroNoche)).size).toBe(6);
  });
});

describe('más de 21 jugadores', () => {
  it('los que sobran son Aldeanos sin número de noche', () => {
    const roles = rolesAlAzar(24, 3);
    expect(roles.filter((r) => r === 'ALDEANO').length).toBe(3);
    const e = crearPartida({ nombres: roles.map((_, i) => `P${i}`), roles, asignacion: null, config, semilla: 1 });
    const aldeanos = e.jugadores.filter((j) => j.rol === 'ALDEANO');
    expect(aldeanos.every((j) => j.numeroNoche === 0)).toBe(true);
    expect(Math.max(...e.jugadores.map((j) => j.numeroNoche))).toBe(21);
    const n = aplicar(e, { t: 'INICIAR_NOCHE' });
    expect(n.noche!.orden.length).toBe(21);
  });
});

describe('noche', () => {
  it('con empate los asesinos no pueden confirmar', () => {
    let e = partida(['LIDER', 'TRAMPOSO', 'ADIVINA', 'SANTO', 'VIRGEN', 'GUARDIAN']);
    e = aplicar(e, { t: 'INICIAR_NOCHE' });
    e = aplicar(e, { t: 'SENALAR', asesinoId: 'j1', objetivos: ['j3'] });
    e = aplicar(e, { t: 'SENALAR', asesinoId: 'j2', objetivos: ['j4'] });
    expect('error' in resultadoAsesinos(e)).toBe(true);
    expect(() => aplicar(e, { t: 'CONFIRMAR_ASESINOS' })).toThrow();
  });

  it('el Guardián salva a la víctima', () => {
    let e = partida(['LIDER', 'GUARDIAN', 'ADIVINA', 'VIRGEN', 'SANTO', 'REY']);
    e = noche(e, 'j3', { GUARDIAN: { objetivos: ['j3'] } });
    expect(jug(e, 'j3').vivo).toBe(true);
  });

  it('el Líder perfora al Guardián y gasta su carga', () => {
    let e = partida(['LIDER', 'GUARDIAN', 'ADIVINA', 'VIRGEN', 'SANTO', 'REY']);
    e = noche(e, 'j3', { GUARDIAN: { objetivos: ['j3'] }, LIDER: { si: true } });
    expect(jug(e, 'j3').vivo).toBe(false);
    expect(jug(e, 'j1').liderPerforacionUsada).toBe(true);
  });

  it('si el Tramposo bloquea al Líder, la víctima se salva y la carga no se gasta', () => {
    let e = partida(['LIDER', 'TRAMPOSO', 'GUARDIAN', 'ADIVINA', 'VIRGEN', 'SANTO', 'REY', 'DUQUESA']);
    e = noche(e, 'j4', { TRAMPOSO: { objetivos: ['j1'] }, GUARDIAN: { objetivos: ['j4'] }, LIDER: { si: true } });
    expect(jug(e, 'j4').vivo).toBe(true);
    expect(jug(e, 'j1').liderPerforacionUsada).toBe(false);
  });

  it('el Santo no muere de noche', () => {
    let e = partida(['LIDER', 'SANTO', 'ADIVINA', 'VIRGEN', 'REY', 'GUARDIAN']);
    e = noche(e, 'j2');
    expect(jug(e, 'j2').vivo).toBe(true);
  });

  it('la Adivina envenenada recibe el opuesto', () => {
    let e = partida(['ENVENENADOR', 'ADIVINA', 'SANTO', 'VIRGEN', 'REY', 'GUARDIAN']);
    e = noche(e, 'j4', { ENVENENADOR: { objetivos: ['j2'] }, ADIVINA: { objetivos: ['j1', 'j3'] } });
    const info = e.noche!.infos['j2'];
    expect(info.alterada).toBe(true);
    expect(info.info).toMatchObject({ tipo: 'SI_NO', valor: false });
  });

  it('quien muere esta noche igual usa su habilidad esa noche', () => {
    let e = partida(['LIDER', 'DUQUESA', 'ADIVINA', 'VIRGEN', 'SANTO', 'REY']);
    e = noche(e, 'j2');
    expect(jug(e, 'j2').vivo).toBe(false);
    expect(e.noche!.infos['j2']?.info.tipo).toBe('NUMERO');
  });

  it('el Borracho envenenado recibe la información real', () => {
    let e = partida(['ENVENENADOR', 'ADIVINA', 'SANTO', 'VIRGEN', 'REY', 'GUARDIAN']);
    e.jugadores[1].esBorracho = true;
    e = noche(e, 'j4', { ENVENENADOR: { objetivos: ['j2'] }, ADIVINA: { objetivos: ['j1', 'j3'] } });
    expect(e.noche!.infos['j2'].alterada).toBe(false);
    expect(e.noche!.infos['j2'].info).toMatchObject({ tipo: 'SI_NO', valor: true });
  });

  it('el Rey sigue viendo a un bueno que mataron esa misma noche', () => {
    // Asesinos: Líder y Tramposo. Buenos además del Rey: Virgen (la matan) y Santo.
    let e = partida(['LIDER', 'TRAMPOSO', 'REY', 'VIRGEN', 'SANTO']);
    e = noche(e, 'j4');
    expect(jug(e, 'j4').vivo).toBe(false);
    const info = e.noche!.infos['j3'].info;
    expect(info.tipo).toBe('JUGADORES');
    if (info.tipo === 'JUGADORES') expect([...info.ids].sort()).toEqual(['j4', 'j5']);
  });

  it('el Dios marca directamente a la víctima de los asesinos (puede ser un asesino)', () => {
    let e = partida(['LIDER', 'TRAMPOSO', 'ADIVINA', 'VIRGEN', 'SANTO', 'REY']);
    e = aplicar(e, { t: 'INICIAR_NOCHE' });
    expect('error' in resultadoAsesinos(e)).toBe(true);
    e = aplicar(e, { t: 'ELEGIR_VICTIMAS', objetivos: ['j2'] });
    e = aplicar(e, { t: 'CONFIRMAR_ASESINOS' });
    expect(e.noche!.victimas).toEqual(['j2']);
  });

  it('el Rey no repite buenos hasta haberlos visto a todos', () => {
    // 5 buenos además del Rey
    const roles: RolId[] = ['LIDER', 'TRAMPOSO', 'REY', 'ADIVINA', 'VIRGEN', 'SANTO', 'GUARDIAN', 'ARISTOCRATA'];
    let e = partida(roles, 3);
    const rey = idDe(e, 'REY');
    const buenos = e.jugadores.filter((j) => !['LIDER', 'TRAMPOSO', 'REY'].includes(j.rol)).map((j) => j.id);
    const vistos: string[][] = [];
    for (let i = 0; i < 4; i++) {
      // nadie muere: la víctima es siempre el Santo, que de noche es inmune
      e = noche(e, idDe(e, 'SANTO'));
      const info = e.noche!.infos[rey].info;
      if (info.tipo === 'JUGADORES') vistos.push(info.ids);
      e = aplicar(e, { t: 'INICIAR_DIA' });
      e = aplicar(e, { t: 'TERMINAR_DIA' });
    }
    // Las primeras 3 noches (6 lugares) cubren a los 5 buenos sin repetir antes de verlos a todos
    const primeros5 = vistos.flat().slice(0, 5);
    expect(new Set(primeros5).size).toBe(5);
    expect([...primeros5].sort()).toEqual([...buenos].sort());
  });

  it('si cambian de lugar, la Duquesa cuenta a sus vecinos nuevos', () => {
    // Mesa: Líder, Duquesa, Virgen, Santo, Rey, Adivina (el Líder es vecino de la Duquesa)
    let e = partida(['LIDER', 'DUQUESA', 'VIRGEN', 'SANTO', 'REY', 'ADIVINA']);
    // Ahora el Líder se sienta entre el Santo y el Rey: la Duquesa queda entre la Adivina y la Virgen
    e = aplicar(e, { t: 'REORDENAR_ASIENTOS', ids: ['j2', 'j3', 'j4', 'j1', 'j5', 'j6'] });
    e = noche(e, 'j3');
    expect(e.noche!.infos['j2'].info).toMatchObject({ tipo: 'NUMERO', valor: 0 });
  });

  it('el Cazador muerto de noche dispara la noche siguiente', () => {
    let e = partida(['LIDER', 'CAZADOR', 'ADIVINA', 'VIRGEN', 'SANTO', 'REY', 'DUQUESA']);
    e = noche(e, 'j2');
    expect(jug(e, 'j2').vivo).toBe(false);
    e = aplicar(e, { t: 'INICIAR_DIA' });
    e = aplicar(e, { t: 'TERMINAR_DIA' });
    e = noche(e, 'j3', { CAZADOR: { objetivos: ['j1'] } });
    expect(jug(e, 'j1').vivo).toBe(false);
    expect(e.victoria?.ganador).toBe('PUEBLO');
  });
});

describe('Santo, Cazador y Superviviente', () => {
  it('la perforación del Líder mata al Santo (por defecto)', () => {
    let e = partida(['LIDER', 'SANTO', 'ADIVINA', 'VIRGEN', 'REY', 'GUARDIAN']);
    e = noche(e, 'j2', { LIDER: { si: true } });
    expect(jug(e, 'j2').vivo).toBe(false);
  });

  it('si el Santo no es perforable, sobrevive y el Líder conserva la carga', () => {
    let e = partida(['LIDER', 'SANTO', 'ADIVINA', 'VIRGEN', 'REY', 'GUARDIAN']);
    e.config.santoPerforable = false;
    e = noche(e, 'j2', { LIDER: { si: true } });
    expect(jug(e, 'j2').vivo).toBe(true);
    expect(jug(e, 'j1').liderPerforacionUsada).toBe(false);
  });

  it('el Cazador que apunta al Santo no lo mata y conserva el disparo', () => {
    let e = partida(['LIDER', 'CAZADOR', 'SANTO', 'ADIVINA', 'VIRGEN', 'REY', 'DUQUESA', 'GUARDIAN']);
    e = noche(e, 'j2');
    e = aplicar(e, { t: 'INICIAR_DIA' });
    e = aplicar(e, { t: 'TERMINAR_DIA' });
    e = noche(e, 'j4', { CAZADOR: { objetivos: ['j3'] } });
    expect(jug(e, 'j3').vivo).toBe(true);
    expect(jug(e, 'j2').postMuerteNoche).toBe(3);
  });

  it('el Superviviente primero ve 2 roles y después elimina', () => {
    let e = partida(['LIDER', 'SUPERVIVIENTE', 'ADIVINA', 'VIRGEN', 'SANTO', 'REY', 'GUARDIAN', 'DUQUESA']);
    for (let k = 0; k < 3; k++) {
      e = noche(e, 'j5');
      e = aplicar(e, { t: 'INICIAR_DIA' });
      e = aplicar(e, { t: 'TERMINAR_DIA' });
    }
    e = aplicar(e, { t: 'INICIAR_NOCHE' });
    e = aplicar(e, { t: 'SENALAR', asesinoId: 'j1', objetivos: ['j5'] });
    e = aplicar(e, { t: 'CONFIRMAR_ASESINOS' });
    while (e.noche!.orden[e.noche!.indice] !== 'j2') e = aplicar(e, { t: 'SIGUIENTE' });
    e = aplicar(e, { t: 'REGISTRAR', jugadorId: 'j2', intencion: { objetivos: ['j1', 'j3'] } });
    expect(e.noche!.infos['j2'].info.tipo).toBe('ROLES');
    e = aplicar(e, { t: 'SUPERVIVIENTE_ELIMINA', jugadorId: 'j2', objetivo: 'j1' });
    while (e.noche!.subfase === 'LLAMADAS') e = aplicar(e, { t: 'SIGUIENTE' });
    e = aplicar(e, { t: 'AMANECER' });
    expect(jug(e, 'j1').vivo).toBe(false);
    expect(e.victoria?.ganador).toBe('PUEBLO');
  });
});

describe('día', () => {
  function dia(roles: RolId[]) {
    let e = partida(roles);
    e = noche(e, idDe(e, 'SANTO'));
    return aplicar(e, { t: 'INICIAR_DIA' });
  }

  it('la Virgen mata al nominador de Copas', () => {
    let e = dia(['LIDER', 'VIRGEN', 'ADIVINA', 'SANTO', 'REY', 'GUARDIAN', 'DUQUESA']);
    e = aplicar(e, { t: 'NOMINAR', nominadorId: 'j3', nominadoId: 'j2' });
    expect(jug(e, 'j3').vivo).toBe(false);
    expect(e.dia!.nominaciones.length).toBe(0);
  });

  it('el Aristócrata vale 2 y el voto fantasma se gasta', () => {
    let e = partida(['LIDER', 'ARISTOCRATA', 'ADIVINA', 'SANTO', 'REY', 'GUARDIAN', 'DUQUESA']);
    e = noche(e, 'j3');
    e = aplicar(e, { t: 'INICIAR_DIA' });
    e = aplicar(e, { t: 'NOMINAR', nominadorId: 'j4', nominadoId: 'j1' });
    const n = e.dia!.nominaciones[0].id;
    e = aplicar(e, { t: 'VOTO', nominacionId: n, votanteId: 'j2', origen: 'MANO' });
    e = aplicar(e, { t: 'VOTO', nominacionId: n, votanteId: 'j3', origen: 'MANO' });
    expect(e.dia!.nominaciones[0].votos.reduce((s, v) => s + v.peso, 0)).toBe(3);
    expect(jug(e, 'j3').votoFantasma).toBe(false);
    e = aplicar(e, { t: 'TERMINAR_DIA' });
    expect(jug(e, 'j1').vivo).toBe(false);
    expect(e.victoria?.ganador).toBe('PUEBLO');
  });

  it('ejecución manual con nominador: si nominan a la Virgen, muere el nominador', () => {
    let e = dia(['LIDER', 'VIRGEN', 'ADIVINA', 'SANTO', 'REY', 'GUARDIAN', 'DUQUESA']);
    e = aplicar(e, { t: 'EJECUTAR_MANUAL', jugadorId: 'j2', comoVotacion: true, nominadorId: 'j3' });
    expect(jug(e, 'j2').vivo).toBe(true);
    expect(jug(e, 'j3').vivo).toBe(false);
    expect(e.dia!.avisos.at(-1)?.tipo).toBe('VIRGEN');
  });

  it('el Bufón ejecutado gana al instante', () => {
    let e = dia(['LIDER', 'BUFON', 'ADIVINA', 'SANTO', 'REY', 'GUARDIAN', 'DUQUESA']);
    e = aplicar(e, { t: 'EJECUTAR_MANUAL', jugadorId: 'j2', comoVotacion: true });
    expect(e.victoria?.ganador).toBe('BUFON');
    expect(e.fase).toBe('FIN');
  });

  it('si muere el Vengador de día, la noche siguiente hay 2 víctimas', () => {
    let e = dia(['LIDER', 'VENGADOR', 'ADIVINA', 'SANTO', 'REY', 'GUARDIAN', 'DUQUESA', 'VIRGEN']);
    e = aplicar(e, { t: 'EJECUTAR_MANUAL', jugadorId: 'j2', comoVotacion: true });
    e = aplicar(e, { t: 'TERMINAR_DIA' });
    e = aplicar(e, { t: 'INICIAR_NOCHE' });
    expect(e.noche!.victimasNecesarias).toBe(2);
  });
});

describe('victoria', () => {
  it('empate en votos con un asesino vivo: ganan los asesinos', () => {
    const e = partida(['LIDER', 'ADIVINA', 'SANTO', 'REY']);
    e.jugadores[2].vivo = false;
    e.jugadores[3].vivo = false;
    expect(chequearVictoria(e)?.ganador).toBe('ASESINOS');
  });

  it('si quedan votos fantasma del resto, la paridad no alcanza', () => {
    const e = partida(['LIDER', 'ADIVINA', 'SANTO', 'REY']);
    e.jugadores[2].vivo = false;
    e.jugadores[3].vivo = false;
    e.jugadores[3].votoFantasma = true;
    expect(chequearVictoria(e)).toBeNull();
  });

  it('los votos fantasma de los asesinos muertos cuentan a su favor', () => {
    const e = partida(['LIDER', 'TRAMPOSO', 'ADIVINA', 'SANTO', 'REY']);
    e.jugadores[1].vivo = false;
    e.jugadores[1].votoFantasma = true; // asesino muerto con voto
    e.jugadores[4].vivo = false; // pueblo muerto sin voto
    // 1 asesino vivo + 1 fantasma = 2 contra 2 del pueblo vivos
    expect(chequearVictoria(e)?.ganador).toBe('ASESINOS');
  });

  it('el Aristócrata vivo evita la paridad', () => {
    const e = partida(['LIDER', 'ARISTOCRATA', 'SANTO', 'REY']);
    e.jugadores[2].vivo = false;
    e.jugadores[3].vivo = false;
    expect(chequearVictoria(e)).toBeNull();
  });

  it('el Solitario solo gana si es el único asesino vivo', () => {
    const e = partida(['SOLITARIO', 'LIDER', 'SANTO', 'REY', 'ADIVINA']);
    e.jugadores[3].vivo = false;
    e.jugadores[4].vivo = false;
    expect(chequearVictoria(e)?.ganador).toBe('ASESINOS');
    e.jugadores[1].vivo = false;
    expect(chequearVictoria(e)?.ganador).toBe('SOLITARIO');
  });

  it('si mueren todos a la vez y había un asesino entre los últimos, ganan los asesinos', () => {
    const e = partida(['LIDER', 'ADIVINA', 'SANTO', 'REY']);
    e.jugadores.forEach((j) => (j.vivo = false));
    expect(chequearVictoria(e, ['j1', 'j2'])?.ganador).toBe('ASESINOS');
    expect(chequearVictoria(e, ['j2'])?.ganador).toBe('PUEBLO');
  });
});
