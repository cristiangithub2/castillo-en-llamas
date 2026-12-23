import type { RolId } from './roles';

export interface Config {
  espiaCantidad: 1 | 2;
  votosMinimos: number;
  conBorracho: boolean;
  cazarrecompensasObjetivos: 2 | 3 | 4;
  /** true: la perforación del Líder también mata al Santo. false: el Santo resiste y el Líder no gasta la carga. */
  santoPerforable?: boolean;
}

export type CausaMuerte = 'ASESINOS' | 'CAZADOR' | 'SUPERVIVIENTE' | 'VOTACION' | 'VIRGEN' | 'MANUAL';

export const TEXTO_CAUSA: Record<CausaMuerte, string> = {
  ASESINOS: 'asesinos',
  CAZADOR: 'disparo del Cazador',
  SUPERVIVIENTE: 'Superviviente',
  VOTACION: 'votación',
  VIRGEN: 'Virgen',
  MANUAL: 'ejecución del Dios',
};

export interface Jugador {
  id: string;
  nombre: string;
  asiento: number;
  rol: RolId;
  esBorracho: boolean;
  vivo: boolean;
  numeroNoche: number;
  votoFantasma: boolean; // true = le queda el voto fantasma
  muerte?: { causa: CausaMuerte; fase: 'NOCHE' | 'DIA'; numero: number };
  postMuerteNoche: number | null; // Criacuervos / Cazador / Alquimista: noche en la que actúan (la siguiente a su muerte)
  liderPerforacionUsada: boolean;
  supervivienteUsado: boolean;
  objetivos: string[]; // Cazarrecompensas
  objetivosCumplidos: string[];
  reyMostrados?: string[]; // Rey: buenos que ya le mostraron en esta vuelta (no se repiten hasta mostrar a todos)
}

export interface Intencion {
  objetivos: string[]; // a quién señaló (o a quién quiere ver, en el Superviviente)
  si?: boolean; // Líder: usa la perforación
  matar?: string | null; // Superviviente: se carga después de ver los 2 roles
  noUsa?: boolean; // Superviviente / Cazador que no dispara
}

export type Info =
  | { tipo: 'NADA' }
  | { tipo: 'SI_NO'; valor: boolean; objetivos: string[] }
  | { tipo: 'NUMERO'; valor: number }
  | { tipo: 'JUGADORES'; ids: string[] }
  | { tipo: 'ROLES'; pares: { jugadorId: string; rol: RolId }[] }
  | { tipo: 'LISTA_ROLES'; roles: RolId[] };

export interface InfoEntregada {
  info: Info;
  alterada: boolean; // solo lo ve el Dios
  bloqueada: boolean;
}

export interface EstadoNoche {
  numero: number;
  subfase: 'ASESINOS' | 'LLAMADAS' | 'FIN';
  victimasNecesarias: number;
  senalamientos: Record<string, string[]>;
  eleccion?: string[]; // víctima(s) que marcó el Dios directamente
  victimas: string[];
  orden: string[]; // jugadorIds por número de noche
  vivosAlInicio: string[]; // quien muere esta noche sigue actuando hasta el amanecer
  indice: number;
  intenciones: Record<string, Intencion>;
  muertesCalculadas: boolean;
  bloqueado: string | null;
  envenenado: string | null;
  protegido: string | null;
  perfora: boolean;
  muertes: { id: string; causa: CausaMuerte }[];
  revividos: string[];
  infos: Record<string, InfoEntregada>;
}

export interface Voto {
  votanteId: string;
  peso: number;
  fantasma: boolean;
  origen: 'MANO' | 'CEL';
}

export interface Nominacion {
  id: string;
  nominadorId: string;
  nominadoId: string;
  votos: Voto[];
  cerrada: boolean;
}

export interface Aviso {
  tipo: 'VIRGEN' | 'EJECUCION';
  texto: string;
  muertoId: string;
}

export interface EstadoDia {
  numero: number;
  nominaciones: Nominacion[];
  nominaron: string[];
  nominados: string[];
  ejecutado: string | null;
  avisos: Aviso[];
}

export type Ganador = 'BUFON' | 'CAZARRECOMPENSAS' | 'USURPADOR' | 'PUEBLO' | 'SOLITARIO' | 'ASESINOS';

export interface Victoria {
  ganador: Ganador;
  jugadores: string[];
  motivo: string;
}

export type Fase = 'REVELACION' | 'NOCHE' | 'AMANECER' | 'DIA' | 'ATARDECER' | 'FIN';

export interface Partida {
  fase: Fase;
  config: Config;
  rolesEnJuego: RolId[];
  jugadores: Jugador[];
  numeroNoche: number;
  numeroDia: number;
  noche: EstadoNoche | null;
  dia: EstadoDia | null;
  vengadorActivo: boolean;
  victoria: Victoria | null;
  resumen: { muertes: string[]; revividos: string[]; ejecutado: string | null; texto: string } | null;
  log: string[];
  semilla: number;
}

export type Accion =
  | { t: 'INICIAR_NOCHE' }
  | { t: 'SENALAR'; asesinoId: string; objetivos: string[] }
  | { t: 'ELEGIR_VICTIMAS'; objetivos: string[] }
  | { t: 'CONFIRMAR_ASESINOS' }
  | { t: 'REGISTRAR'; jugadorId: string; intencion: Intencion; avanzar?: boolean }
  | { t: 'SIGUIENTE' }
  | { t: 'AMANECER' }
  | { t: 'INICIAR_DIA' }
  | { t: 'NOMINAR'; nominadorId: string; nominadoId: string }
  | { t: 'VOTO'; nominacionId: string; votanteId: string; origen: 'MANO' | 'CEL' }
  | { t: 'CERRAR_NOMINACION'; nominacionId: string }
  | { t: 'EJECUTAR_MANUAL'; jugadorId: string; comoVotacion: boolean; nominadorId?: string | null }
  | { t: 'SUPERVIVIENTE_ELIMINA'; jugadorId: string; objetivo: string }
  | { t: 'TERMINAR_DIA' }
  | { t: 'REORDENAR_ASIENTOS'; ids: string[] };

export interface DatosNuevaPartida {
  nombres: string[]; // en orden de la mesa
  roles: RolId[]; // largo = jugadores
  asignacion: RolId[] | null; // reparto manual: rol de cada jugador, en orden; null = al azar
  config: Config;
  semilla: number;
}
