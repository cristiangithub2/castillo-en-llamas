import { useMemo, useRef, useState } from 'react';
import { MAX_ROLES, ROLES, TODOS_LOS_ROLES, cartaDe, type RolId } from '../engine/roles';
import { rolesAlAzar, validarNuevaPartida } from '../engine/motor';
import type { Config, DatosNuevaPartida } from '../engine/tipos';
import { COLOR_PALO } from './comunes';
import { leer, guardar } from './almacen';

const semillaNueva = () => Math.floor(Math.random() * 2 ** 31);

export function Preparacion({ onEmpezar, nombresFijos }: { onEmpezar: (d: DatosNuevaPartida) => void; nombresFijos?: string[] }) {
  // En una sala, los jugadores y su orden vienen de la sala y no se editan acá
  const [nombres, setNombres] = useState<string[]>(() => nombresFijos ?? leer<string[]>('castillo.nombres') ?? []);
  const [nuevo, setNuevo] = useState('');
  const [modoRoles, setModoRoles] = useState<'AZAR' | 'ELIGE'>('AZAR');
  const [semillaRoles, setSemillaRoles] = useState(semillaNueva);
  const [elegidos, setElegidos] = useState<RolId[]>([]);
  const [modoReparto, setModoReparto] = useState<'AZAR' | 'FISICAS'>('AZAR');
  const [asignacion, setAsignacion] = useState<Record<number, RolId | ''>>({});
  const [config, setConfig] = useState<Config>({ espiaCantidad: 1, votosMinimos: 4, conBorracho: false, cazarrecompensasObjetivos: 3, santoPerforable: true });

  const [infoRol, setInfoRol] = useState<RolId | null>(null);
  const timer = useRef<number | null>(null);
  const abrio = useRef(false);
  // Mantener presionado un rol abre su ficha; un toque normal lo elige
  const mantener = (r: RolId) => ({
    onPointerDown: () => {
      abrio.current = false;
      timer.current = window.setTimeout(() => {
        abrio.current = true;
        setInfoRol(r);
      }, 450);
    },
    onPointerUp: () => timer.current && window.clearTimeout(timer.current),
    onPointerLeave: () => timer.current && window.clearTimeout(timer.current),
    onContextMenu: (ev: React.MouseEvent) => ev.preventDefault(),
  });
  const tocoCorto = () => {
    if (abrio.current) {
      abrio.current = false;
      return false;
    }
    return true;
  };

  const n = nombres.length;
  const roles = useMemo(() => {
    if (modoRoles === 'AZAR') return n >= 4 ? rolesAlAzar(n, semillaRoles) : [];
    // Con las 21 cartas elegidas y más jugadores, el resto son Aldeanos
    const extra = elegidos.length === MAX_ROLES && n > MAX_ROLES ? n - MAX_ROLES : 0;
    return [...elegidos, ...Array<RolId>(extra).fill('ALDEANO')];
  }, [modoRoles, n, semillaRoles, elegidos]);
  const cantAldeanos = roles.filter((r) => r === 'ALDEANO').length;

  const cambiarNombres = (lista: string[]) => {
    setNombres(lista);
    setAsignacion({});
    guardar('castillo.nombres', lista);
  };
  const agregar = () => {
    const t = nuevo.trim();
    if (!t) return;
    cambiarNombres([...nombres, t]);
    setNuevo('');
  };
  const mover = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= n) return;
    const l = [...nombres];
    [l[i], l[j]] = [l[j], l[i]];
    cambiarNombres(l);
  };
  const toggleRol = (r: RolId) => {
    setElegidos((s) => (s.includes(r) ? s.filter((x) => x !== r) : [...s, r]));
    setAsignacion({});
  };

  const datos: DatosNuevaPartida = {
    nombres,
    roles,
    asignacion: modoReparto === 'FISICAS' ? nombres.map((_, i) => (asignacion[i] || '') as RolId) : null,
    config,
    semilla: 0,
  };
  const error = validarNuevaPartida(datos);
  const cuenta = (b: string) => roles.filter((r) => ROLES[r].bando === b).length;
  const hayInfo = roles.some((r) => ROLES[r].puedeSerBorracho);

  return (
    <div className="pantalla">
      <div>
        <div className="eti">Nueva partida · Presencial</div>
        <h1 className="medio">Preparación</h1>
      </div>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2>
          1 · Jugadores <span className="suave">({n}) · en el orden de la mesa</span>
        </h2>
        {nombresFijos ? (
          <div className="chips">
            {nombres.map((nom, i) => (
              <span key={i} className="chip"><span className="suave" style={{ fontSize: 11 }}>{i + 1}</span>{nom}</span>
            ))}
          </div>
        ) : (
        <>
        <div className="lista">
          {nombres.map((nom, i) => (
            <div key={i} className="renglon">
              <span className="suave" style={{ width: 20 }}>{i + 1}</span>
              <span className="nom">{nom}</span>
              <button className="btn chico fantasma" aria-label={`Subir a ${nom}`} onClick={() => mover(i, -1)}>↑</button>
              <button className="btn chico fantasma" aria-label={`Bajar a ${nom}`} onClick={() => mover(i, 1)}>↓</button>
              <button className="btn chico fantasma" aria-label={`Quitar a ${nom}`} onClick={() => cambiarNombres(nombres.filter((_, k) => k !== i))}>✕</button>
            </div>
          ))}
        </div>
        <form
          className="fila"
          onSubmit={(ev) => {
            ev.preventDefault();
            agregar();
          }}
        >
          <label style={{ flex: 3 }}>
            <span className="suave chico" style={{ position: 'absolute', left: -9999 }}>Nombre del jugador</span>
            <input className="input" placeholder="Nombre del jugador" value={nuevo} onChange={(ev) => setNuevo(ev.target.value)} />
          </label>
          <button className="btn" type="submit" style={{ flex: 1 }}>Agregar</button>
        </form>
        </>
        )}
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2>2 · Roles en juego</h2>
        <p className="suave chico">Mantené presionado un rol para ver qué hace.</p>
        <div className="segmento">
          <button className={modoRoles === 'AZAR' ? 'activo' : ''} onClick={() => setModoRoles('AZAR')}>Al azar</button>
          <button className={modoRoles === 'ELIGE' ? 'activo' : ''} onClick={() => { setModoRoles('ELIGE'); setElegidos(roles.filter((r) => r !== 'ALDEANO')); }}>Elige el Dios</button>
        </div>
        {modoRoles === 'AZAR' ? (
          <>
            <div className="chips">
              {roles.filter((r) => r !== 'ALDEANO').map((r) => (
                <button key={r} type="button" className="chip" style={{ color: '#f3ede6', userSelect: 'none' }} {...mantener(r)} onClick={() => tocoCorto()}>
                  <span style={{ color: COLOR_PALO[ROLES[r].palo], fontSize: 11 }}>{cartaDe(r)}</span>
                  {ROLES[r].nombre}
                </button>
              ))}
              {cantAldeanos > 0 && (
                <button type="button" className="chip" style={{ color: '#f3ede6', userSelect: 'none' }} {...mantener('ALDEANO')} onClick={() => tocoCorto()}>
                  <span style={{ fontSize: 11, color: '#a79e96' }}>Sin carta</span>Aldeano × {cantAldeanos}
                </button>
              )}
              {n < 4 && <span className="suave chico">Cargá al menos 4 jugadores.</span>}
            </div>
            <button className="btn chico" style={{ alignSelf: 'flex-start' }} onClick={() => setSemillaRoles(semillaNueva())}>Sortear de nuevo</button>
          </>
        ) : (
          <div className="grilla">
            {TODOS_LOS_ROLES.map((r) => (
              <button key={r} type="button" style={{ userSelect: 'none' }} className={`carta-rol ${elegidos.includes(r) ? 'on' : ''}`} {...mantener(r)} onClick={() => tocoCorto() && toggleRol(r)}>
                <span style={{ color: COLOR_PALO[ROLES[r].palo] }}>{cartaDe(r)}</span>
                {ROLES[r].nombre}
              </button>
            ))}
          </div>
        )}
        {n > MAX_ROLES && (
          <p className="suave chico">
            Hay {n} jugadores y la baraja tiene {MAX_ROLES} roles: {modoRoles === 'ELIGE' && elegidos.length < MAX_ROLES ? 'elegí las 21 cartas y ' : ''}los {n - MAX_ROLES} que sobran son Aldeanos (pueblo sin habilidad ni número de noche).
          </p>
        )}
        <div className="chico suave" style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span>
            <b style={{ color: '#7fa3d9' }}>{cuenta('ASESINOS')}</b> asesinos · <b style={{ color: '#f3ede6' }}>{cuenta('PUEBLO')}</b> pueblo ·{' '}
            <b style={{ color: '#8dbf7a' }}>{cuenta('SABOTEADOR')}</b> saboteadores
          </span>
          <span className={roles.length === n && n > 0 ? 'ok' : ''} style={{ fontWeight: 600 }}>{roles.length} de {n}</span>
        </div>
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <h2>3 · Reparto</h2>
        <div className="segmento">
          <button className={modoReparto === 'AZAR' ? 'activo' : ''} onClick={() => setModoReparto('AZAR')}>Al azar en la app</button>
          <button className={modoReparto === 'FISICAS' ? 'activo' : ''} onClick={() => setModoReparto('FISICAS')}>Cartas físicas</button>
        </div>
        {modoReparto === 'FISICAS' && (
          <div className="lista">
            {nombres.map((nom, i) => {
              const usados = Object.entries(asignacion).filter(([k]) => Number(k) !== i).map(([, v]) => v);
              const aldeanosUsados = usados.filter((v) => v === 'ALDEANO').length;
              return (
                <label key={i} className="renglon" style={{ gap: 8 }}>
                  <span className="nom">{nom}</span>
                  <select
                    className="input"
                    style={{ width: 190, minHeight: 38 }}
                    value={asignacion[i] ?? ''}
                    onChange={(ev) => setAsignacion({ ...asignacion, [i]: ev.target.value as RolId })}
                  >
                    <option value="">¿Qué carta tiene?</option>
                    {[...new Set(roles)].filter((r) => (r === 'ALDEANO' ? aldeanosUsados < cantAldeanos : !usados.includes(r))).map((r) => (
                      <option key={r} value={r}>{cartaDe(r)} · {ROLES[r].nombre}</option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
        )}
      </section>

      <section style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <h2>Opciones</h2>
        <label className="renglon">
          <span className="nom">Borracho oculto</span>
          <input type="checkbox" disabled={!hayInfo} checked={config.conBorracho && hayInfo} onChange={(ev) => setConfig({ ...config, conBorracho: ev.target.checked })} style={{ width: 22, height: 22, accentColor: '#e8613c' }} />
        </label>
        <div className="renglon">
          <span className="nom">Votos mínimos para ejecutar</span>
          <button className="btn chico" aria-label="Menos votos" onClick={() => setConfig({ ...config, votosMinimos: Math.max(1, config.votosMinimos - 1) })}>−</button>
          <b style={{ minWidth: 20, textAlign: 'center' }}>{config.votosMinimos}</b>
          <button className="btn chico" aria-label="Más votos" onClick={() => setConfig({ ...config, votosMinimos: config.votosMinimos + 1 })}>+</button>
        </div>
        {roles.includes('SANTO') && roles.includes('LIDER') && (
          <label className="renglon">
            <span className="nom">
              La perforación del Líder mata al Santo
              <span className="nota" style={{ display: 'block', fontWeight: 400 }}>Si lo desactivás, el Santo resiste y el Líder no gasta su carga.</span>
            </span>
            <input type="checkbox" checked={config.santoPerforable !== false} onChange={(ev) => setConfig({ ...config, santoPerforable: ev.target.checked })} style={{ width: 22, height: 22, accentColor: '#e8613c' }} />
          </label>
        )}
        {roles.includes('ESPIA') && (
          <div className="renglon">
            <span className="nom">El Espía averigua</span>
            <div className="segmento" style={{ width: 150 }}>
              <button className={config.espiaCantidad === 1 ? 'activo' : ''} onClick={() => setConfig({ ...config, espiaCantidad: 1 })}>1 rol</button>
              <button className={config.espiaCantidad === 2 ? 'activo' : ''} onClick={() => setConfig({ ...config, espiaCantidad: 2 })}>2 roles</button>
            </div>
          </div>
        )}
        {roles.includes('CAZARRECOMPENSAS') && (
          <div className="renglon">
            <span className="nom">Objetivos del Cazarrecompensas</span>
            <div className="segmento" style={{ width: 160, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
              <button className={config.cazarrecompensasObjetivos === 2 ? 'activo' : ''} onClick={() => setConfig({ ...config, cazarrecompensasObjetivos: 2 })}>2</button>
              <button className={config.cazarrecompensasObjetivos === 3 ? 'activo' : ''} onClick={() => setConfig({ ...config, cazarrecompensasObjetivos: 3 })}>3</button>
              <button className={config.cazarrecompensasObjetivos === 4 ? 'activo' : ''} onClick={() => setConfig({ ...config, cazarrecompensasObjetivos: 4 })}>4</button>
            </div>
          </div>
        )}
      </section>

      {infoRol && (
        <div className="modal-fondo" style={{ alignItems: 'flex-end' }} onClick={() => setInfoRol(null)} role="dialog" aria-modal="true" aria-label={ROLES[infoRol].nombre}>
          <div className="modal" style={{ borderRadius: '20px 20px 0 0', padding: 20, gap: 10 }} onClick={(ev) => ev.stopPropagation()}>
            <div className="chico" style={{ color: COLOR_PALO[ROLES[infoRol].palo], fontWeight: 600 }}>
              {cartaDe(infoRol)} · {ROLES[infoRol].bando === 'ASESINOS' ? 'Asesinos' : ROLES[infoRol].bando === 'PUEBLO' ? 'Pueblo' : 'Saboteador'}
            </div>
            <h1 className="medio">{ROLES[infoRol].nombre}</h1>
            <p>{ROLES[infoRol].descripcion}</p>
            <p className="suave chico">
              {ROLES[infoRol].ordenNoche === null
                ? 'No tiene acción de noche: cuando lo llamás, descansa.'
                : ROLES[infoRol].tipoNoche === 'INFO'
                  ? 'De noche recibe información (puede salir falsa si está envenenado o es el Borracho).'
                  : 'De noche hace una acción cuando llamás su número.'}
            </p>
            <button className="btn claro" onClick={() => setInfoRol(null)}>Cerrar</button>
          </div>
        </div>
      )}

      <div className="pie">
        {error && <div className="alerta">{error}</div>}
        <button className="btn primario" disabled={!!error} onClick={() => onEmpezar({ ...datos, config: { ...config, conBorracho: config.conBorracho && hayInfo }, semilla: semillaNueva() })}>
          Repartir y empezar
        </button>
      </div>
    </div>
  );
}
