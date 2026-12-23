import { MAX_ROLES, ROLES, TODOS_LOS_ROLES, type RolId } from './roles';
import { crearRng, elegir, mezclar, type Rng } from './rng';
import { esAsesino, jug, tareaDe, vivos, asesinosVivos } from './consultas';
import { calcularInfo } from './info';
import { chequearVictoria } from './victoria';
import { TEXTO_CAUSA, type Accion, type CausaMuerte, type DatosNuevaPartida, type EstadoNoche, type Partida } from './tipos';

export class ErrorDeJuego extends Error {}
const fallar = (msg: string): never => {
  throw new ErrorDeJuego(msg);
};

// ───────────────────────── Preparación ─────────────────────────

/** Mezcla de roles al azar para n jugadores: ~1/4 asesinos, 1 saboteador desde 8 jugadores. */
export function rolesAlAzar(n: number, semilla: number): RolId[] {
  const rng = crearRng(semilla);
  const porBando = (b: string) => (Object.values(ROLES) as (typeof ROLES)[RolId][]).filter((r) => r.bando === b && r.id !== 'ALDEANO').map((r) => r.id);
  const cantAsesinos = Math.max(1, Math.round(n / 4));
  const cantSabot = n >= 8 ? 1 : 0;
  let asesinos = mezclar(rng, porBando('ASESINOS'));
  if (cantAsesinos < 2) asesinos = asesinos.filter((r) => r !== 'SOLITARIO');
  const elegidos = [
    ...asesinos.slice(0, cantAsesinos),
    ...mezclar(rng, porBando('SABOTEADOR')).slice(0, cantSabot),
    ...mezclar(rng, porBando('PUEBLO')).slice(0, n - cantAsesinos - cantSabot),
  ];
  // Si faltan cartas de un bando, se completa con las que quedan; recién con las 21 en juego entran Aldeanos
  for (const r of mezclar(rng, TODOS_LOS_ROLES)) if (elegidos.length < n && !elegidos.includes(r)) elegidos.push(r);
  while (elegidos.length < n) elegidos.push('ALDEANO');
  return elegidos;
}

export function validarNuevaPartida(d: DatosNuevaPartida): string | null {
  const n = d.nombres.length;
  if (n < 4) return 'Hacen falta al menos 4 jugadores.';
  if (new Set(d.nombres.map((x) => x.trim().toLowerCase())).size !== n) return 'Hay nombres repetidos.';
  if (d.nombres.some((x) => !x.trim())) return 'Hay un jugador sin nombre.';
  if (d.roles.length !== n) return `Elegiste ${d.roles.length} roles para ${n} jugadores.`;
  const conCarta = d.roles.filter((r) => r !== 'ALDEANO');
  if (new Set(conCarta).size !== conCarta.length) return 'Hay un rol repetido.';
  if (conCarta.length < d.roles.length && conCarta.length < MAX_ROLES) return 'Los Aldeanos solo se suman cuando ya están las 21 cartas en juego.';
  if (!d.roles.some((r) => ROLES[r].bando === 'ASESINOS')) return 'Tiene que haber al menos un asesino.';
  if (d.asignacion) {
    if (d.asignacion.length !== n || d.asignacion.some((r) => !r)) return 'Falta asignar la carta de algún jugador.';
    const orden = (l: string[]) => [...l].sort().join(',');
    if (orden(d.asignacion) !== orden(d.roles)) return 'Hay una carta asignada a dos jugadores.';
  }
  return null;
}

export function crearPartida(d: DatosNuevaPartida): Partida {
  const err = validarNuevaPartida(d);
  if (err) fallar(err);
  const rng = crearRng(d.semilla);
  const reparto = d.asignacion ?? mezclar(rng, d.roles);

  const jugadores = d.nombres.map((nombre, i) => ({
    id: `j${i + 1}`,
    nombre: nombre.trim(),
    asiento: i,
    rol: reparto[i],
    esBorracho: false,
    vivo: true,
    numeroNoche: 0,
    votoFantasma: false,
    postMuerteNoche: null as number | null,
    liderPerforacionUsada: false,
    supervivienteUsado: false,
    objetivos: [] as string[],
    objetivosCumplidos: [] as string[],
  }));

  // Borracho: uno al azar entre los roles de información en juego
  if (d.config.conBorracho) {
    const candidatos = jugadores.filter((j) => ROLES[j.rol].puedeSerBorracho);
    if (candidatos.length) elegir(rng, candidatos).esBorracho = true;
  }

  // Cazarrecompensas: 3 o 4 objetivos al azar
  for (const c of jugadores.filter((j) => j.rol === 'CAZARRECOMPENSAS')) {
    c.objetivos = mezclar(rng, jugadores.filter((j) => j.id !== c.id)).slice(0, d.config.cazarrecompensasObjetivos).map((j) => j.id);
  }

  // Números de noche fijos: los roles con habilidad en orden de ejecución, el relleno intercalado al azar
  // Los Aldeanos no tienen número: nunca los llaman de noche
  const activos = jugadores.filter((j) => ROLES[j.rol].ordenNoche !== null).sort((a, b) => ROLES[a.rol].ordenNoche! - ROLES[b.rol].ordenNoche!);
  const relleno = mezclar(rng, jugadores.filter((j) => ROLES[j.rol].ordenNoche === null && j.rol !== 'ALDEANO'));
  const orden = [...activos];
  for (const r of relleno) orden.splice(Math.floor(rng.next() * (orden.length + 1)), 0, r);
  orden.forEach((j, i) => (j.numeroNoche = i + 1));

  return {
    fase: 'REVELACION',
    config: d.config,
    rolesEnJuego: [...d.roles],
    jugadores,
    numeroNoche: 0,
    numeroDia: 0,
    noche: null,
    dia: null,
    vengadorActivo: false,
    victoria: null,
    resumen: null,
    log: [`Partida creada con ${jugadores.length} jugadores.`],
    semilla: rng.estado(),
  };
}

// ───────────────────────── Muertes ─────────────────────────

const CAUSAS_NOCTURNAS: CausaMuerte[] = ['ASESINOS', 'CAZADOR', 'SUPERVIVIENTE'];

function matar(e: Partida, id: string, causa: CausaMuerte) {
  const j = jug(e, id);
  if (!j.vivo) return;
  j.vivo = false;
  j.votoFantasma = true;
  const nocturna = CAUSAS_NOCTURNAS.includes(causa);
  j.muerte = { causa, fase: nocturna ? 'NOCHE' : 'DIA', numero: nocturna ? e.numeroNoche : e.numeroDia };
  if (nocturna && ['CRIACUERVOS', 'CAZADOR', 'ALQUIMISTA'].includes(j.rol)) j.postMuerteNoche = e.numeroNoche + 1;
  e.log.push(`${j.nombre} murió (${TEXTO_CAUSA[causa]}).`);
}

/** Si un objetivo del Cazarrecompensas murió sin votación, recibe uno nuevo al azar. */
function reponerObjetivos(e: Partida, rng: Rng) {
  for (const c of e.jugadores.filter((j) => j.rol === 'CAZARRECOMPENSAS')) {
    c.objetivos = c.objetivos.map((o) => {
      const t = jug(e, o);
      if (t.vivo || c.objetivosCumplidos.includes(o)) return o;
      const libres = vivos(e).filter((x) => x.id !== c.id && !c.objetivos.includes(x.id));
      if (!libres.length) return o;
      const nuevo = elegir(rng, libres);
      e.log.push(`El Cazarrecompensas recibe un objetivo nuevo: ${nuevo.nombre}.`);
      return nuevo.id;
    });
  }
}

function ejecutarPorVotacion(e: Partida, id: string, rng: Rng) {
  const j = jug(e, id);
  matar(e, id, 'VOTACION');
  if (j.rol === 'BUFON') {
    e.victoria = { ganador: 'BUFON', jugadores: [j.id], motivo: 'Lo ejecutaron por votación de día.' };
  }
  if (j.rol === 'VENGADOR') e.vengadorActivo = true;
  for (const c of e.jugadores.filter((x) => x.rol === 'CAZARRECOMPENSAS')) {
    if (c.objetivos.includes(id) && !c.objetivosCumplidos.includes(id)) c.objetivosCumplidos.push(id);
  }
  reponerObjetivos(e, rng);
}

function cerrarSiGano(e: Partida, ultimos: string[]) {
  const v = chequearVictoria(e, ultimos);
  if (v) {
    e.victoria = v;
    e.fase = 'FIN';
    e.log.push(`Fin de la partida: ${v.motivo}`);
  }
}

// ───────────────────────── Noche ─────────────────────────

export function conteoSenalamientos(n: EstadoNoche) {
  const c: Record<string, number> = {};
  for (const objs of Object.values(n.senalamientos)) for (const o of objs) c[o] = (c[o] ?? 0) + 1;
  return Object.entries(c)
    .map(([id, votos]) => ({ id, votos }))
    .sort((a, b) => b.votos - a.votos);
}

/** Devuelve las víctimas si el señalamiento está resuelto, o un motivo si no se puede confirmar. */
export function resultadoAsesinos(e: Partida): { victimas: string[] } | { error: string } {
  const n = e.noche!;
  const k0 = n.victimasNecesarias;
  if (n.eleccion) {
    // El Dios marcó directamente a quién eligieron
    if (n.eleccion.length < k0) return { error: k0 === 2 ? 'Marcá a las 2 víctimas.' : 'Marcá a la víctima.' };
    return { victimas: [...n.eleccion] };
  }
  const asesinos = asesinosVivos(e);
  const faltan = asesinos.filter((a) => (n.senalamientos[a.id] ?? []).length !== n.victimasNecesarias);
  if (faltan.length) return { error: `Falta que señale: ${faltan.map((a) => a.nombre).join(', ')}.` };
  const conteo = conteoSenalamientos(n);
  const k = n.victimasNecesarias;
  if (conteo.length < k) return { error: 'Faltan víctimas.' };
  if (conteo.length > k && conteo[k - 1].votos === conteo[k].votos) {
    return { error: 'Hay empate: tienen que volver a señalar hasta que haya un más señalado.' };
  }
  return { victimas: conteo.slice(0, k).map((c) => c.id) };
}

/** Índice de la última llamada que todavía es "de acción" (antes del cálculo de muertes). */
function ultimaLlamadaDeAccion(e: Partida): number {
  const n = e.noche!;
  let ult = -1;
  n.orden.forEach((id, i) => {
    const o = ROLES[jug(e, id).rol].ordenNoche;
    if (o !== null && o <= 7) ult = i;
  });
  return ult;
}

function calcularMuertes(e: Partida, rng: Rng) {
  const n = e.noche!;
  if (n.muertesCalculadas) return;
  n.muertesCalculadas = true;
  const it = (rol: RolId) => {
    const j = e.jugadores.find((x) => x.rol === rol);
    if (!j || n.bloqueado === j.id) return null;
    const i = n.intenciones[j.id];
    return i ? { j, i } : null;
  };

  // Líder: perfora si dijo que sí y no estaba bloqueado
  const lider = it('LIDER');
  if (lider?.i.si && !lider.j.liderPerforacionUsada) {
    n.perfora = true;
    lider.j.liderPerforacionUsada = true;
  }

  // Guardián: protege a su objetivo, o a uno al azar si está envenenado / es el Borracho
  const guardian = it('GUARDIAN');
  if (guardian) {
    const alterado = guardian.j.esBorracho !== (n.envenenado === guardian.j.id); // borracho y envenenado se cancelan
    n.protegido = alterado ? elegir(rng, vivos(e)).id : guardian.i.objetivos[0] ?? null;
  }

  const ataques: { objetivo: string; causa: CausaMuerte; perforante: boolean }[] = n.victimas.map((v) => ({ objetivo: v, causa: 'ASESINOS', perforante: n.perfora }));
  const cazador = it('CAZADOR');
  if (cazador && !cazador.i.noUsa && cazador.i.objetivos[0]) ataques.push({ objetivo: cazador.i.objetivos[0], causa: 'CAZADOR', perforante: false });
  const superv = it('SUPERVIVIENTE');
  if (superv && !superv.i.noUsa && superv.i.matar) ataques.push({ objetivo: superv.i.matar, causa: 'SUPERVIVIENTE', perforante: false });

  // Alquimista: revive si nombró a un asesino vivo (se evalúa antes de las muertes de esta noche)
  const alq = it('ALQUIMISTA');
  if (alq && alq.i.objetivos[0]) {
    const t = jug(e, alq.i.objetivos[0]);
    if (t.vivo && esAsesino(t)) n.revividos.push(alq.j.id);
  }

  const santoPerforable = e.config.santoPerforable !== false;
  for (const a of ataques) {
    const t = jug(e, a.objetivo);
    if (!t.vivo) continue;
    if (t.rol === 'SANTO') {
      // Inmune de noche, salvo a la perforación del Líder si así se configuró
      const loPerforan = a.causa === 'ASESINOS' && a.perforante && santoPerforable;
      if (!loPerforan) {
        // El Cazador que apunta al Santo no lo mata y conserva el disparo para la noche siguiente
        if (a.causa === 'CAZADOR' && cazador) {
          cazador.j.postMuerteNoche = e.numeroNoche + 1;
          e.log.push(`El disparo del Cazador no afecta al Santo: lo conserva para la noche siguiente.`);
        }
        continue;
      }
    } else if (n.protegido === t.id && !a.perforante) continue;
    matar(e, t.id, a.causa);
    n.muertes.push({ id: t.id, causa: a.causa });
  }

  // Si el Líder perforó solo contra el Santo y el Santo no es perforable, la carga no se gasta
  if (n.perfora && lider && !santoPerforable && n.victimas.every((v) => jug(e, v).rol === 'SANTO')) {
    lider.j.liderPerforacionUsada = false;
    e.log.push('La perforación del Líder no afecta al Santo: conserva la carga.');
  }
}

function iniciarNoche(e: Partida) {
  if (!['REVELACION', 'ATARDECER'].includes(e.fase)) fallar('Ahora no se puede empezar la noche.');
  e.numeroNoche += 1;
  const orden = e.jugadores.filter((j) => j.numeroNoche > 0).sort((a, b) => a.numeroNoche - b.numeroNoche).map((j) => j.id);
  const posibles = vivos(e).filter((j) => !esAsesino(j)).length || vivos(e).length;
  e.noche = {
    numero: e.numeroNoche,
    subfase: 'ASESINOS',
    victimasNecesarias: Math.min(e.vengadorActivo ? 2 : 1, posibles),
    senalamientos: {},
    victimas: [],
    orden,
    vivosAlInicio: vivos(e).map((j) => j.id),
    indice: 0,
    intenciones: {},
    muertesCalculadas: false,
    bloqueado: null,
    envenenado: null,
    protegido: null,
    perfora: false,
    muertes: [],
    revividos: [],
    infos: {},
  };
  e.fase = 'NOCHE';
  e.resumen = null;
  e.log.push(`— Noche ${e.numeroNoche} —`);
}

function avanzarLlamada(e: Partida, rng: Rng) {
  const n = e.noche!;
  n.indice += 1;
  if (n.indice > ultimaLlamadaDeAccion(e)) calcularMuertes(e, rng);
  if (n.indice >= n.orden.length) n.subfase = 'FIN';
}

function registrar(e: Partida, jugadorId: string, intencion: Accion & { t: 'REGISTRAR' }, rng: Rng) {
  const n = e.noche!;
  if (n.subfase !== 'LLAMADAS') fallar('No es momento de llamadas.');
  if (n.orden[n.indice] !== jugadorId) fallar('No es el turno de ese jugador.');
  const j = jug(e, jugadorId);
  const tarea = tareaDe(e, j);
  const it = intencion.intencion;
  if (tarea.tipo === 'ELEGIR' && !it.noUsa && it.objetivos.length !== tarea.cantidad) fallar(`Tiene que señalar ${tarea.cantidad}.`);
  if (tarea.tipo === 'SUPERVIVIENTE' && !it.noUsa && it.objetivos.length !== 2) fallar('Tiene que señalar a 2 personas para ver su rol.');
  n.intenciones[j.id] = it;

  if (j.rol === 'TRAMPOSO') n.bloqueado = it.objetivos[0] ?? null;
  if (j.rol === 'ENVENENADOR' && n.bloqueado !== j.id) n.envenenado = it.objetivos[0] ?? null;
  if (j.rol === 'SUPERVIVIENTE' && !it.noUsa && n.bloqueado !== j.id) j.supervivienteUsado = true;

  const def = ROLES[j.rol];
  const daInfo = def.tipoNoche === 'INFO' || (j.rol === 'SUPERVIVIENTE' && !it.noUsa);
  if (daInfo) {
    if (def.tipoNoche === 'INFO') calcularMuertes(e, rng); // por si acaso: la info siempre va después de las muertes
    n.infos[j.id] = calcularInfo(e, j, it, rng);
  }
  if (intencion.avanzar) avanzarLlamada(e, rng);
}

function amanecer(e: Partida, rng: Rng) {
  const n = e.noche!;
  if (n.subfase !== 'FIN') fallar('Todavía quedan números por llamar.');
  calcularMuertes(e, rng);
  for (const id of n.revividos) {
    const j = jug(e, id);
    j.vivo = true;
    j.muerte = undefined;
    j.votoFantasma = false;
    e.log.push(`${j.nombre} revivió.`);
  }
  if (n.victimas.length > 0) e.vengadorActivo = false;
  reponerObjetivos(e, rng);
  const muertes = n.muertes.map((m) => m.id).filter((id) => !n.revividos.includes(id));
  const nombres = (ids: string[]) => ids.map((id) => jug(e, id).nombre).join(', ');
  e.resumen = {
    muertes,
    revividos: n.revividos,
    ejecutado: null,
    texto: muertes.length ? `Esta noche murió ${nombres(muertes)}.` : 'Esta noche no murió nadie.',
  };
  e.fase = 'AMANECER';
  cerrarSiGano(e, n.muertes.map((m) => m.id));
}

// ───────────────────────── Día ─────────────────────────

function nominar(e: Partida, nominadorId: string, nominadoId: string, rng: Rng) {
  const d = e.dia!;
  const a = jug(e, nominadorId);
  const b = jug(e, nominadoId);
  if (!a.vivo) fallar('Los muertos no pueden nominar.');
  if (!b.vivo) fallar('No se puede nominar a un muerto.');
  if (a.id === b.id) fallar('No se puede nominar a sí mismo.');
  if (d.nominaron.includes(a.id)) fallar(`${a.nombre} ya nominó hoy.`);
  if (d.nominados.includes(b.id)) fallar(`${b.nombre} ya fue nominado hoy.`);
  d.nominaron.push(a.id);

  if (b.rol === 'VIRGEN' && ['COPAS', 'OROS'].includes(ROLES[a.rol].palo)) {
    matar(e, a.id, 'VIRGEN');
    reponerObjetivos(e, rng);
    d.avisos.push({ tipo: 'VIRGEN', texto: `${a.nombre} nominó a ${b.nombre} y murió en el acto.`, muertoId: a.id });
    cerrarSiGano(e, [a.id]);
    return;
  }
  d.nominados.push(b.id);
  d.nominaciones.push({ id: `n${d.numero}-${d.nominaciones.length + 1}`, nominadorId: a.id, nominadoId: b.id, votos: [], cerrada: false });
}

function votar(e: Partida, nominacionId: string, votanteId: string, origen: 'MANO' | 'CEL') {
  const nom = e.dia!.nominaciones.find((x) => x.id === nominacionId) ?? fallar('No existe esa nominación.');
  if (nom.cerrada) fallar('Esa votación ya está cerrada.');
  const v = jug(e, votanteId);
  const previo = nom.votos.findIndex((x) => x.votanteId === votanteId);
  if (previo >= 0) {
    // quitar el voto (si era fantasma, se devuelve)
    if (nom.votos[previo].fantasma) v.votoFantasma = true;
    nom.votos.splice(previo, 1);
    return;
  }
  if (v.vivo) {
    nom.votos.push({ votanteId, peso: v.rol === 'ARISTOCRATA' ? 2 : 1, fantasma: false, origen });
  } else {
    if (!v.votoFantasma) fallar(`${v.nombre} ya usó su voto fantasma.`);
    v.votoFantasma = false;
    nom.votos.push({ votanteId, peso: 1, fantasma: true, origen });
  }
}

export const totalVotos = (votos: { peso: number }[]) => votos.reduce((s, v) => s + v.peso, 0);

/** Qué pasaría si se termina el día ahora. */
export function previaFinDeDia(e: Partida): { ejecutar: string | null; texto: string } {
  const d = e.dia!;
  if (d.ejecutado) return { ejecutar: null, texto: `Hoy ya se ejecutó a ${jug(e, d.ejecutado).nombre}.` };
  const vivas = d.nominaciones.filter((x) => jug(e, x.nominadoId).vivo);
  if (!vivas.length) return { ejecutar: null, texto: 'No hubo nominaciones: nadie es ejecutado.' };
  const orden = vivas.map((x) => ({ x, t: totalVotos(x.votos) })).sort((a, b) => b.t - a.t);
  const top = orden[0];
  if (orden[1] && orden[1].t === top.t) return { ejecutar: null, texto: `Empate en ${top.t} votos: nadie es ejecutado.` };
  if (top.t < e.config.votosMinimos) return { ejecutar: null, texto: `Nadie llegó a ${e.config.votosMinimos} votos (máximo: ${top.t}).` };
  return { ejecutar: top.x.nominadoId, texto: `${jug(e, top.x.nominadoId).nombre} es ejecutado con ${top.t} votos.` };
}

// ───────────────────────── Reducer ─────────────────────────

export function aplicar(estado: Partida, a: Accion): Partida {
  if (estado.fase === 'FIN') fallar('La partida terminó.');
  const e: Partida = structuredClone(estado);
  const rng = crearRng(e.semilla);

  switch (a.t) {
    case 'INICIAR_NOCHE':
      iniciarNoche(e);
      break;

    case 'SENALAR': {
      const n = e.noche;
      if (!n || n.subfase !== 'ASESINOS') fallar('No es el momento de los asesinos.');
      const as = jug(e, a.asesinoId);
      if (!as.vivo || !esAsesino(as)) fallar('Ese jugador no es un asesino vivo.');
      if (a.objetivos.some((o) => o === as.id || !jug(e, o).vivo)) fallar('Solo se puede señalar a otro jugador vivo.');
      if (a.objetivos.length > n!.victimasNecesarias) fallar(`Cada asesino señala a ${n!.victimasNecesarias}.`);
      n!.senalamientos[as.id] = [...new Set(a.objetivos)];
      break;
    }

    case 'ELEGIR_VICTIMAS': {
      const n = e.noche;
      if (!n || n.subfase !== 'ASESINOS') fallar('No es el momento de los asesinos.');
      const objs = [...new Set(a.objetivos)];
      if (objs.some((o) => !jug(e, o).vivo)) fallar('Solo se puede elegir a un jugador vivo.');
      if (objs.length > n!.victimasNecesarias) fallar(`Esta noche eligen ${n!.victimasNecesarias}.`);
      n!.eleccion = objs;
      break;
    }

    case 'CONFIRMAR_ASESINOS': {
      const r = resultadoAsesinos(e);
      if ('error' in r) fallar(r.error);
      const n = e.noche!;
      n.victimas = (r as { victimas: string[] }).victimas;
      n.subfase = 'LLAMADAS';
      n.indice = 0;
      e.log.push(`Los asesinos eligieron a ${n.victimas.map((v) => jug(e, v).nombre).join(' y ')}.`);
      if (ultimaLlamadaDeAccion(e) < 0) calcularMuertes(e, rng);
      if (n.orden.length === 0) n.subfase = 'FIN';
      break;
    }

    case 'REGISTRAR':
      registrar(e, a.jugadorId, a, rng);
      break;

    case 'SUPERVIVIENTE_ELIMINA': {
      const n = e.noche;
      if (!n || n.subfase !== 'LLAMADAS' || n.orden[n.indice] !== a.jugadorId) fallar('No es el turno del Superviviente.');
      const it = n!.intenciones[a.jugadorId];
      if (!it || it.noUsa) fallar('Primero tiene que elegir a quién ver.');
      const t = jug(e, a.objetivo);
      if (t.id === a.jugadorId || !n!.vivosAlInicio.includes(t.id)) fallar('Tiene que eliminar a otro jugador vivo.');
      it!.matar = t.id;
      break;
    }

    case 'SIGUIENTE': {
      const n = e.noche;
      if (!n || n.subfase !== 'LLAMADAS') fallar('No hay llamadas en curso.');
      avanzarLlamada(e, rng);
      break;
    }

    case 'AMANECER':
      if (e.fase !== 'NOCHE') fallar('No es de noche.');
      amanecer(e, rng);
      break;

    case 'INICIAR_DIA':
      if (e.fase !== 'AMANECER') fallar('Primero tiene que amanecer.');
      e.numeroDia += 1;
      e.dia = { numero: e.numeroDia, nominaciones: [], nominaron: [], nominados: [], ejecutado: null, avisos: [] };
      e.fase = 'DIA';
      e.log.push(`— Día ${e.numeroDia} —`);
      break;

    case 'NOMINAR':
      if (e.fase !== 'DIA') fallar('Solo se nomina de día.');
      nominar(e, a.nominadorId, a.nominadoId, rng);
      break;

    case 'VOTO':
      if (e.fase !== 'DIA') fallar('Solo se vota de día.');
      votar(e, a.nominacionId, a.votanteId, a.origen);
      break;

    case 'CERRAR_NOMINACION': {
      const nom = e.dia?.nominaciones.find((x) => x.id === a.nominacionId) ?? fallar('No existe esa nominación.');
      nom.cerrada = true;
      break;
    }

    case 'EJECUTAR_MANUAL': {
      if (e.fase !== 'DIA') fallar('Solo se ejecuta de día.');
      const j = jug(e, a.jugadorId);
      if (!j.vivo) fallar(`${j.nombre} ya está muerto.`);
      // Si el Dios indica quién nominó y el nominado es la Virgen, muere el nominador (si es de Copas u Oros)
      if (a.nominadorId) {
        const nom = jug(e, a.nominadorId);
        if (!nom.vivo) fallar('Los muertos no pueden nominar.');
        if (nom.id === j.id) fallar('No se puede nominar a sí mismo.');
        if (j.rol === 'VIRGEN' && ['COPAS', 'OROS'].includes(ROLES[nom.rol].palo)) {
          matar(e, nom.id, 'VIRGEN');
          reponerObjetivos(e, rng);
          e.dia!.avisos.push({ tipo: 'VIRGEN', texto: `${nom.nombre} nominó a ${j.nombre} y murió en el acto.`, muertoId: nom.id });
          cerrarSiGano(e, [nom.id]);
          break;
        }
      }
      if (a.comoVotacion) ejecutarPorVotacion(e, j.id, rng);
      else {
        matar(e, j.id, 'MANUAL');
        reponerObjetivos(e, rng);
      }
      e.dia!.ejecutado = j.id;
      e.dia!.avisos.push({ tipo: 'EJECUCION', texto: `El Dios ejecutó a ${j.nombre}.`, muertoId: j.id });
      cerrarSiGano(e, [j.id]);
      break;
    }

    case 'REORDENAR_ASIENTOS': {
      // Se movieron de lugar en la mesa: cambia quiénes son vecinos (Duquesa) y el orden de las listas
      const todos = e.jugadores.map((j) => j.id);
      if (a.ids.length !== todos.length || !todos.every((id) => a.ids.includes(id))) fallar('Faltan jugadores en el orden.');
      a.ids.forEach((id, i) => (jug(e, id).asiento = i));
      e.log.push(`Nuevo orden en la mesa: ${a.ids.map((id) => jug(e, id).nombre).join(', ')}.`);
      break;
    }

    case 'TERMINAR_DIA': {
      if (e.fase !== 'DIA') fallar('No es de día.');
      const p = previaFinDeDia(e);
      if (p.ejecutar) {
        ejecutarPorVotacion(e, p.ejecutar, rng);
        e.dia!.ejecutado = p.ejecutar;
      }
      e.resumen = { muertes: p.ejecutar ? [p.ejecutar] : [], revividos: [], ejecutado: p.ejecutar, texto: p.texto };
      e.fase = 'ATARDECER';
      cerrarSiGano(e, p.ejecutar ? [p.ejecutar] : []);
      break;
    }
  }

  e.semilla = rng.estado();
  return e;
}
