import { useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ROLES, cartaDe, type Palo, type RolId } from '../engine/roles';
import type { Info, Jugador, Partida } from '../engine/tipos';

export const COLOR_PALO: Record<Palo, string> = { ESPADAS: '#7fa3d9', COPAS: '#e07a6e', OROS: '#d9b25f', BASTOS: '#8dbf7a' };
const TINTA_PALO: Record<Palo, string> = { ESPADAS: '#2f4a73', COPAS: '#8e2f23', OROS: '#7a5a14', BASTOS: '#3c6a2e' };

export const nombre = (e: Partida, id: string) => e.jugadores.find((j) => j.id === id)?.nombre ?? '?';

/** Botón que solo confirma si se lo mantiene presionado. */
export function BotonMantener(props: { onConfirmar: () => void; ms?: number; className?: string; disabled?: boolean; children: ReactNode }) {
  const ms = props.ms ?? 900;
  const [cargando, setCargando] = useState(false);
  const t = useRef<number | null>(null);
  const empezar = () => {
    if (props.disabled) return;
    setCargando(true);
    t.current = window.setTimeout(() => {
      setCargando(false);
      props.onConfirmar();
    }, ms);
  };
  const cortar = () => {
    if (t.current) window.clearTimeout(t.current);
    t.current = null;
    setCargando(false);
  };
  return (
    <button
      type="button"
      disabled={props.disabled}
      className={`btn mantener ${props.className ?? ''} ${cargando ? 'cargando' : ''}`}
      style={{ ['--dur' as string]: `${ms}ms` }}
      onPointerDown={empezar}
      onPointerUp={cortar}
      onPointerLeave={cortar}
      onPointerCancel={cortar}
      onContextMenu={(ev) => ev.preventDefault()}
    >
      <span className="carga" />
      <span style={{ position: 'relative' }}>{props.children}</span>
    </button>
  );
}

/** Grilla de jugadores para señalar. */
export function GrillaJugadores(props: {
  jugadores: Jugador[];
  seleccion: string[];
  max: number;
  onCambio: (sel: string[]) => void;
  deshabilitado?: (j: Jugador) => boolean;
  nota?: (j: Jugador) => string;
}) {
  const tocar = (id: string) => {
    const s = props.seleccion;
    if (s.includes(id)) props.onCambio(s.filter((x) => x !== id));
    else if (props.max === 1) props.onCambio([id]);
    else if (s.length < props.max) props.onCambio([...s, id]);
  };
  return (
    <div className="grilla">
      {[...props.jugadores].sort((a, b) => a.asiento - b.asiento).map((j) => (
        <button
          type="button"
          key={j.id}
          className={`ficha ${props.seleccion.includes(j.id) ? 'sel' : ''} ${j.vivo ? '' : 'muerto'}`}
          disabled={props.deshabilitado?.(j)}
          onClick={() => tocar(j.id)}
        >
          {j.nombre}
          <small>{props.nota?.(j) ?? (j.vivo ? '' : 'muerto')}</small>
        </button>
      ))}
    </div>
  );
}

function Llama({ size = 70 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 88 88" aria-hidden="true" fill="none" stroke="#e8613c" strokeWidth="2.4">
      <path d="M44 10c10 14 22 22 22 40a22 22 0 0 1-44 0c0-10 6-16 10-22 2 8 6 12 10 12 0-12-2-20 2-30z" />
      <path d="M44 50c5 5 8 9 8 14a8 8 0 0 1-16 0c0-5 3-9 8-14z" />
    </svg>
  );
}

function Rombo({ style }: { style: CSSProperties }) {
  return (
    <svg className="esq" style={style} width="22" height="22" viewBox="0 0 22 22" aria-hidden="true" fill="none" stroke="#c99a5c" strokeWidth="1.2">
      <path d="M11 2l4 9-4 9-4-9z" />
      <circle cx="11" cy="11" r="1.6" fill="#c99a5c" />
    </svg>
  );
}

function IconoPalo({ palo, color }: { palo: Palo; color: string }) {
  const d: Record<Palo, string> = {
    COPAS: 'M2 2h18c0 6-3 10-7 11v5h4v4H5v-4h4v-5C5 12 2 8 2 2z',
    OROS: 'M11 1a11 11 0 1 0 0.01 0zM11 6a5 5 0 1 1-0.01 0z',
    ESPADAS: 'M10 0h2v15h4v2h-4v5h-2v-5H6v-2h4z',
    BASTOS: 'M8 0c3 0 5 2 5 5l-1 17H9L7 5C7 3 7 1 8 0z',
  };
  return (
    <svg width="22" height="24" viewBox="0 0 22 24" aria-hidden="true" fill={color} fillRule="evenodd">
      <path d={d[palo]} />
    </svg>
  );
}

/** La carta del jugador: tapada hasta que se la mantiene presionada. */
export function Naipe({ rol, numeroNoche, onVista, objetivos, descripcion }: { rol: RolId; numeroNoche: number; onVista?: () => void; objetivos?: string[]; descripcion?: string }) {
  const [visible, setVisible] = useState(false);
  const def = ROLES[rol];
  const tinta = TINTA_PALO[def.palo];
  const mostrar = () => {
    setVisible(true);
    onVista?.();
  };
  const tapar = () => setVisible(false);
  return (
    <button
      type="button"
      aria-label="Mantené presionado para ver tu carta"
      className={`naipe ${visible ? 'frente' : 'dorso'}`}
      style={{ ['--palo' as string]: tinta }}
      onPointerDown={mostrar}
      onPointerUp={tapar}
      onPointerLeave={tapar}
      onPointerCancel={tapar}
      onContextMenu={(ev) => ev.preventDefault()}
    >
      {!visible ? (
        <>
          <div className="marco1" />
          <div className="marco2" />
          <Rombo style={{ top: 22, left: 22 }} />
          <Rombo style={{ top: 22, right: 22 }} />
          <Rombo style={{ bottom: 22, left: 22 }} />
          <Rombo style={{ bottom: 22, right: 22 }} />
          <div style={{ fontFamily: 'Cinzel, serif', fontSize: 12, letterSpacing: '0.32em', color: '#c99a5c' }}>CASTILLO · EN · LLAMAS</div>
          <div className="medallon">
            <div>
              <Llama />
            </div>
          </div>
          <div className="cinta">MANTENÉ PRESIONADO</div>
          <div className="suave chico" style={{ maxWidth: 220, textAlign: 'center' }}>
            Al soltar, la carta se vuelve a tapar.
          </div>
          <div style={{ position: 'absolute', bottom: 26, left: 0, right: 0, textAlign: 'center', fontFamily: 'Cinzel, serif', fontSize: 10, letterSpacing: '0.24em', color: '#8c6a3e' }}>
            NAIPES · EST. 1924
          </div>
        </>
      ) : (
        <>
          <div className="marco-rojo" />
          {rol !== 'ALDEANO' && (
            <>
              <div className="indice" style={{ top: 22, left: 24 }}>
                {def.numero}
                <IconoPalo palo={def.palo} color={tinta} />
              </div>
              <div className="indice" style={{ bottom: 22, right: 24, transform: 'rotate(180deg)' }}>
                {def.numero}
                <IconoPalo palo={def.palo} color={tinta} />
              </div>
            </>
          )}
          <div style={{ fontSize: 13, color: tinta, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase' }}>{cartaDe(rol)}</div>
          <div style={{ fontFamily: 'Cinzel, serif', fontSize: 'clamp(22px, 8vw, 34px)', fontWeight: 700, textAlign: 'center', padding: '0 28px', lineHeight: 1.1, overflowWrap: 'anywhere' }}>{def.nombre}</div>
          <BandaBando rol={rol} />
          <div style={{ width: 120, height: 1, background: '#8c6a3e' }} />
          <div style={{ fontSize: 'clamp(13px, 3.8vw, 15px)', color: '#4a3a2c', maxWidth: '78%', textAlign: 'center', lineHeight: 1.4 }}>{descripcion ?? def.descripcion}</div>
          {objetivos && objetivos.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, maxWidth: '86%' }}>
              <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.14em', textTransform: 'uppercase', color: tinta }}>Tus objetivos</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
                {objetivos.map((o) => (
                  <span key={o} style={{ padding: '4px 12px', border: `2px solid ${tinta}`, borderRadius: 999, color: tinta, fontWeight: 800, fontSize: 'clamp(17px, 5.2vw, 22px)' }}>{o}</span>
                ))}
              </div>
            </div>
          )}
          <div className="sello">
            {numeroNoche > 0 ? (
              <>
                <div style={{ fontSize: 11, letterSpacing: '0.12em', textTransform: 'uppercase' }}>Tu número</div>
                <div style={{ fontFamily: 'Cinzel, serif', fontSize: 38, fontWeight: 700, lineHeight: 1.1 }}>N° {numeroNoche}</div>
              </>
            ) : (
              <div style={{ fontSize: 13, lineHeight: 1.3, padding: '0 14px', textAlign: 'center' }}>No te llaman de noche</div>
            )}
          </div>
        </>
      )}
    </button>
  );
}

/** Banda que deja claro de qué lado juega: los asesinos se distinguen al primer vistazo. */
function BandaBando({ rol }: { rol: RolId }) {
  const b = ROLES[rol].bando;
  if (b === 'ASESINOS') {
    return (
      <div style={{ maxWidth: '84%', background: '#1a0f0f', color: '#ff7a52', padding: '10px 26px', textAlign: 'center', clipPath: 'polygon(0 0, 100% 0, 95% 50%, 100% 100%, 0 100%, 5% 50%)' }}>
        <div style={{ fontFamily: 'Cinzel, serif', fontSize: 24, fontWeight: 700, letterSpacing: '0.18em' }}>ASESINO</div>
        <div style={{ fontSize: 12, color: '#f2b79f' }}>{rol === 'SOLITARIO' ? 'Jugás solo: ganás si quedás como único asesino' : 'Sos de los malos: ganás con los asesinos'}</div>
      </div>
    );
  }
  if (b === 'SABOTEADOR') {
    return (
      <div style={{ maxWidth: '80%', border: '2px solid #3c6a2e', color: '#3c6a2e', padding: '8px 16px', textAlign: 'center', borderRadius: 4 }}>
        <div style={{ fontFamily: 'Cinzel, serif', fontSize: 18, fontWeight: 700, letterSpacing: '0.16em' }}>SABOTEADOR</div>
        <div style={{ fontSize: 12 }}>No sos de ningún bando: ganás solo</div>
      </div>
    );
  }
  return (
    <div style={{ maxWidth: '80%', border: '2px solid #8c6a3e', color: '#5a4426', padding: '8px 16px', textAlign: 'center', borderRadius: 4 }}>
      <div style={{ fontFamily: 'Cinzel, serif', fontSize: 18, fontWeight: 700, letterSpacing: '0.16em' }}>PUEBLO</div>
      <div style={{ fontSize: 12 }}>Sos de los buenos: ganás si eliminan a los asesinos</div>
    </div>
  );
}

/** Descripción del rol según la configuración de la partida. */
export function descripcionDe(e: Partida, rol: RolId): string {
  if (rol === 'ESPIA') return e.config.espiaCantidad === 1 ? 'Cada noche averiguás el rol de 1 persona.' : 'Cada noche averiguás el rol de 2 personas.';
  if (rol === 'CAZARRECOMPENSAS') return `Tenés ${e.config.cazarrecompensasObjetivos} objetivos. Ganás si todos son ejecutados por votación de día.`;
  return ROLES[rol].descripcion;
}

/** Cómo se muestra una información en pantalla. */
export function textoInfo(e: Partida, info: Info): { grande: string; linea: string } {
  switch (info.tipo) {
    case 'NADA':
      return { grande: '—', linea: 'Esta noche no recibís nada.' };
    case 'SI_NO':
      return {
        grande: info.valor ? 'SÍ' : 'NO',
        linea: `${info.valor ? 'hay' : 'no hay'} al menos un asesino entre ${info.objetivos.map((id) => nombre(e, id)).join(' y ')}`,
      };
    case 'NUMERO':
      return { grande: String(info.valor), linea: info.valor === 1 ? 'de tus vecinos es asesino' : 'de tus vecinos son asesinos' };
    case 'JUGADORES':
      return { grande: info.ids.map((id) => nombre(e, id)).join(' · ') || '—', linea: 'son buenos (Copas u Oros)' };
    case 'LISTA_ROLES':
      return {
        grande: info.roles.length ? info.roles.map((r) => ROLES[r].nombre).join(' · ') : 'Nadie',
        linea: info.roles.length === 1 ? 'murió por los asesinos esta noche' : info.roles.length ? 'murieron por los asesinos esta noche' : 'murió por los asesinos esta noche',
      };
    case 'ROLES':
      return { grande: info.pares.map((p) => `${nombre(e, p.jugadorId)}: ${ROLES[p.rol].nombre}`).join('\n'), linea: '' };
  }
}

/** Qué le tiene que recordar la app al Dios cuando muere alguien. */
export function recordatorio(e: Partida, j: Jugador): string[] {
  const deNoche = j.muerte?.fase === 'NOCHE';
  const r: string[] = [];
  switch (j.rol) {
    case 'CAZADOR':
      r.push(deNoche ? `La noche ${j.postMuerteNoche} puede dispararle a alguien.` : 'Murió de día: no dispara.');
      break;
    case 'CRIACUERVOS':
      r.push(deNoche ? `La noche ${j.postMuerteNoche} conoce el rol de 1 persona.` : 'Murió de día: no usa su habilidad.');
      break;
    case 'ALQUIMISTA':
      r.push(deNoche ? `La noche ${j.postMuerteNoche} puede revivir si nombra a un asesino vivo.` : 'Murió de día: no puede revivir.');
      break;
    case 'VENGADOR':
      if (j.muerte?.causa === 'VOTACION') r.push('La próxima noche los asesinos eligen 2 víctimas.');
      break;
  }
  for (const c of e.jugadores.filter((x) => x.rol === 'CAZARRECOMPENSAS')) {
    if (c.objetivosCumplidos.includes(j.id)) r.push(`Era objetivo de ${c.nombre} (Cazarrecompensas): cuenta como cumplido.`);
  }
  r.push('Le queda su voto fantasma.');
  return r;
}

/** Panel privado del Dios con el rol de cada muerto y lo que tiene que recordar. */
export function PanelMuertes({ e, ids }: { e: Partida; ids: string[] }) {
  if (!ids.length) return null;
  return (
    <div className="panel">
      <span className="eti">Solo para vos</span>
      {ids.map((id) => {
        const j = e.jugadores.find((x) => x.id === id)!;
        return (
          <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 2, paddingTop: 4 }}>
            <div>
              <b>{j.nombre}</b> era <b style={{ color: COLOR_PALO[ROLES[j.rol].palo] }}>{ROLES[j.rol].nombre}</b>
            </div>
            {recordatorio(e, j).map((t, i) => (
              <div key={i} className="chico" style={{ color: i === 0 && !t.startsWith('Le queda') ? '#f2b79f' : '#a79e96' }}>{t}</div>
            ))}
          </div>
        );
      })}
    </div>
  );
}
