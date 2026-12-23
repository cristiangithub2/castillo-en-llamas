// Catálogo de roles: las reglas viven acá como datos.

export type Palo = 'ESPADAS' | 'COPAS' | 'OROS' | 'BASTOS';
export type Bando = 'ASESINOS' | 'PUEBLO' | 'SABOTEADOR';
export type TipoNoche = 'NINGUNA' | 'ACCION' | 'INFO';

export type RolId =
  | 'LIDER' | 'VENGADOR' | 'SOLITARIO' | 'ESPIA' | 'ENVENENADOR' | 'TRAMPOSO'
  | 'ADIVINA' | 'CRIACUERVOS' | 'VIRGEN' | 'CAZADOR' | 'ENTERRADOR' | 'GUARDIAN'
  | 'REY' | 'SUPERVIVIENTE' | 'SANTO' | 'ALQUIMISTA' | 'DUQUESA' | 'ARISTOCRATA'
  | 'USURPADOR' | 'CAZARRECOMPENSAS' | 'BUFON'
  | 'ALDEANO';

export interface RolDef {
  id: RolId;
  nombre: string;
  palo: Palo;
  numero: number;
  bando: Bando;
  /** Posición en la llamada nocturna. null = no actúa de noche (relleno). */
  ordenNoche: number | null;
  tipoNoche: TipoNoche;
  envenenable: boolean;
  puedeSerBorracho: boolean;
  descripcion: string;
  /** Qué tiene que pedirle el Dios cuando lo llama. */
  instruccion: string;
}

const r = (d: RolDef) => d;

export const ROLES: Record<RolId, RolDef> = {
  LIDER: r({ id: 'LIDER', nombre: 'Líder de Asesinos', palo: 'ESPADAS', numero: 1, bando: 'ASESINOS', ordenNoche: 3, tipoNoche: 'ACCION', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Una vez por partida puede atravesar la protección del Guardián.', instruccion: 'Preguntale si usa su perforación esta noche (asiente o niega).' }),
  VENGADOR: r({ id: 'VENGADOR', nombre: 'Vengador', palo: 'ESPADAS', numero: 2, bando: 'ASESINOS', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Si lo ejecutan de día, la noche siguiente los asesinos eligen 2 víctimas.', instruccion: '' }),
  SOLITARIO: r({ id: 'SOLITARIO', nombre: 'Solitario', palo: 'ESPADAS', numero: 3, bando: 'ASESINOS', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Solo gana si queda como único asesino vivo y empata o supera en votos al resto.', instruccion: '' }),
  ESPIA: r({ id: 'ESPIA', nombre: 'Espía', palo: 'ESPADAS', numero: 4, bando: 'ASESINOS', ordenNoche: 8, tipoNoche: 'INFO', envenenable: false, puedeSerBorracho: true,
    descripcion: 'Cada noche averigua el rol de 1 o 2 personas.', instruccion: 'Pedile que señale a quién quiere investigar.' }),
  ENVENENADOR: r({ id: 'ENVENENADOR', nombre: 'Envenenador', palo: 'ESPADAS', numero: 5, bando: 'ASESINOS', ordenNoche: 2, tipoNoche: 'ACCION', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Cada noche altera la habilidad de 1 persona (su información sale falsa).', instruccion: 'Pedile que señale a quién envenena.' }),
  TRAMPOSO: r({ id: 'TRAMPOSO', nombre: 'Tramposo', palo: 'ESPADAS', numero: 6, bando: 'ASESINOS', ordenNoche: 1, tipoNoche: 'ACCION', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Cada noche bloquea la habilidad de 1 persona.', instruccion: 'Pedile que señale a quién bloquea.' }),
  ADIVINA: r({ id: 'ADIVINA', nombre: 'Adivina', palo: 'COPAS', numero: 1, bando: 'PUEBLO', ordenNoche: 9, tipoNoche: 'INFO', envenenable: true, puedeSerBorracho: true,
    descripcion: 'Cada noche elige 2 personas y sabe si hay algún asesino entre ellas.', instruccion: 'Pedile que señale a 2 personas.' }),
  CRIACUERVOS: r({ id: 'CRIACUERVOS', nombre: 'Criacuervos', palo: 'COPAS', numero: 2, bando: 'PUEBLO', ordenNoche: 10, tipoNoche: 'INFO', envenenable: true, puedeSerBorracho: true,
    descripcion: 'Si la matan de noche, la noche siguiente averigua el rol de 1 persona.', instruccion: 'Murió anoche: pedile que señale a quién quiere conocer.' }),
  VIRGEN: r({ id: 'VIRGEN', nombre: 'Virgen', palo: 'COPAS', numero: 3, bando: 'PUEBLO', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Si la nomina alguien de Copas u Oros, el que nomina muere en el acto.', instruccion: '' }),
  CAZADOR: r({ id: 'CAZADOR', nombre: 'Cazador', palo: 'COPAS', numero: 4, bando: 'PUEBLO', ordenNoche: 5, tipoNoche: 'ACCION', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Si lo matan de noche, la noche siguiente dispara y mata a 1 persona.', instruccion: 'Murió anoche: pedile que señale a quién dispara (o que niegue).' }),
  ENTERRADOR: r({ id: 'ENTERRADOR', nombre: 'Enterrador', palo: 'COPAS', numero: 5, bando: 'PUEBLO', ordenNoche: 13, tipoNoche: 'INFO', envenenable: true, puedeSerBorracho: true,
    descripcion: 'Cada noche sabe qué personajes mataron los asesinos.', instruccion: 'Mostrale la respuesta.' }),
  GUARDIAN: r({ id: 'GUARDIAN', nombre: 'Guardián', palo: 'COPAS', numero: 6, bando: 'PUEBLO', ordenNoche: 4, tipoNoche: 'ACCION', envenenable: true, puedeSerBorracho: false,
    descripcion: 'Cada noche protege a 1 persona de los ataques (puede ser él mismo).', instruccion: 'Pedile que señale a quién protege.' }),
  REY: r({ id: 'REY', nombre: 'Rey', palo: 'OROS', numero: 12, bando: 'PUEBLO', ordenNoche: 11, tipoNoche: 'INFO', envenenable: true, puedeSerBorracho: true,
    descripcion: 'Cada noche le muestran 2 personas buenas, sin decir sus roles. No repite a nadie hasta haberle mostrado a todos los buenos.', instruccion: 'Mostrale la respuesta.' }),
  SUPERVIVIENTE: r({ id: 'SUPERVIVIENTE', nombre: 'Superviviente', palo: 'OROS', numero: 11, bando: 'PUEBLO', ordenNoche: 6, tipoNoche: 'ACCION', envenenable: true, puedeSerBorracho: false,
    descripcion: 'Desde la noche 4, una sola vez: averigua 2 roles y elimina a 1 persona.', instruccion: 'Preguntale si usa su habilidad. Si sí: que señale a 2 para ver y a 1 para eliminar.' }),
  SANTO: r({ id: 'SANTO', nombre: 'Santo', palo: 'OROS', numero: 10, bando: 'PUEBLO', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Inmune a los ataques nocturnos. Solo muere por votación.', instruccion: '' }),
  ALQUIMISTA: r({ id: 'ALQUIMISTA', nombre: 'Alquimista', palo: 'OROS', numero: 1, bando: 'PUEBLO', ordenNoche: 7, tipoNoche: 'ACCION', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Si lo matan de noche, la noche siguiente nombra a un asesino. Si acierta, revive.', instruccion: 'Murió anoche: pedile que señale a quien cree que es asesino.' }),
  DUQUESA: r({ id: 'DUQUESA', nombre: 'Duquesa', palo: 'OROS', numero: 2, bando: 'PUEBLO', ordenNoche: 12, tipoNoche: 'INFO', envenenable: true, puedeSerBorracho: true,
    descripcion: 'Cada noche sabe cuántos de sus 2 vecinos vivos son asesinos.', instruccion: 'Mostrale la respuesta.' }),
  ARISTOCRATA: r({ id: 'ARISTOCRATA', nombre: 'Aristócrata', palo: 'OROS', numero: 3, bando: 'PUEBLO', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Su voto de día vale por 2.', instruccion: '' }),
  USURPADOR: r({ id: 'USURPADOR', nombre: 'Usurpador', palo: 'BASTOS', numero: 12, bando: 'SABOTEADOR', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Gana si queda último con vida.', instruccion: '' }),
  CAZARRECOMPENSAS: r({ id: 'CAZARRECOMPENSAS', nombre: 'Cazarrecompensas', palo: 'BASTOS', numero: 11, bando: 'SABOTEADOR', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Recibe objetivos al inicio. Gana si todos son ejecutados por votación de día.', instruccion: '' }),
  BUFON: r({ id: 'BUFON', nombre: 'Bufón', palo: 'BASTOS', numero: 10, bando: 'SABOTEADOR', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'Gana al instante si lo ejecutan por votación de día.', instruccion: '' }),
  // Para partidas de más de 21 jugadores: pueblo sin carta ni habilidad. Puede repetirse.
  ALDEANO: r({ id: 'ALDEANO', nombre: 'Aldeano', palo: 'COPAS', numero: 0, bando: 'PUEBLO', ordenNoche: null, tipoNoche: 'NINGUNA', envenenable: false, puedeSerBorracho: false,
    descripcion: 'No tenés habilidad: votás de día y, si morís, te queda el voto fantasma.', instruccion: '' }),
};

/** Los 21 roles de la baraja (el Aldeano no es una carta). */
export const TODOS_LOS_ROLES = (Object.keys(ROLES) as RolId[]).filter((r) => r !== 'ALDEANO');
export const MAX_ROLES = TODOS_LOS_ROLES.length;

export const PALO_NOMBRE: Record<Palo, string> = { ESPADAS: 'Espadas', COPAS: 'Copas', OROS: 'Oros', BASTOS: 'Bastos' };

export const cartaDe = (id: RolId) => (id === 'ALDEANO' ? 'Sin carta' : `${ROLES[id].numero} de ${PALO_NOMBRE[ROLES[id].palo]}`);
