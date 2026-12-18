import { useState, type ReactNode } from 'react';
import { ROLES, cartaDe } from '../engine/roles';
import { conteoSenalamientos, resultadoAsesinos } from '../engine/motor';
import { asesinosVivos, jug, tareaDe, vivos, type Tarea } from '../engine/consultas';
import type { Accion, Info, Jugador, Partida } from '../engine/tipos';
import { COLOR_PALO, GrillaJugadores, nombre } from './comunes';

type Props = { e: Partida; d: (a: Accion) => void };

export function Noche({ e, d }: Props) {
  const n = e.noche!;
  if (n.subfase === 'ASESINOS') return <Asesinos e={e} d={d} />;
  if (n.subfase === 'LLAMADAS') return <Llamada key={n.indice} e={e} d={d} />;
  return (
    <div className="pantalla">
      <div className="eti">Noche {n.numero}</div>
      <h1 className="grande">Ya llamaste a todos los números</h1>
      <p className="suave">Cuando estés listo, decí en voz alta que amaneció y que todos abran los ojos.</p>
      <div className="pie">
        <button className="btn primario" onClick={() => d({ t: 'AMANECER' })}>Amanecer</button>
      </div>
    </div>
  );
}

function Asesinos({ e, d }: Props) {
  const n = e.noche!;
  const asesinos = asesinosVivos(e);
  const [activo, setActivo] = useState(asesinos[0]?.id ?? '');
  const conteo = conteoSenalamientos(n);
  const res = resultadoAsesinos(e);
  const k = n.victimasNecesarias;
  return (
    <div className="pantalla">
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span className="eti">Noche {n.numero}</span>
        <span className="suave chico">Antes de los números</span>
      </div>
      <div>
        <h1 className="grande">Que despierten los asesinos</h1>
        <p className="suave" style={{ marginTop: 8 }}>
          Tocá a quién señala cada uno. {k === 2 ? 'El Vengador murió: esta noche mueren los 2 más señalados.' : 'Muere el más señalado.'}
        </p>
      </div>
      <div className="lista">
        {asesinos.map((a) => (
          <button key={a.id} className={`renglon ${activo === a.id ? 'on' : ''}`} onClick={() => setActivo(a.id)} style={{ minHeight: 56 }}>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontWeight: 600 }}>{a.nombre}</span>
              <span style={{ fontSize: 12, color: COLOR_PALO.ESPADAS }}>{ROLES[a.rol].nombre}</span>
            </span>
            <span className="nota">señala a</span>
            <b>{(n.senalamientos[a.id] ?? []).map((id) => nombre(e, id)).join(' y ') || '—'}</b>
          </button>
        ))}
      </div>
      {activo && (
        <>
          <div className="eti">Objetivo{k === 2 ? 's' : ''} de {nombre(e, activo)}</div>
          <GrillaJugadores
            jugadores={vivos(e).filter((j) => j.id !== activo)}
            seleccion={n.senalamientos[activo] ?? []}
            max={k}
            onCambio={(sel) => d({ t: 'SENALAR', asesinoId: activo, objetivos: sel })}
            nota={(j) => (ROLES[j.rol].bando === 'ASESINOS' ? 'asesino' : '')}
          />
        </>
      )}
      {conteo.length > 0 && (
        <div className={'error' in res && res.error.startsWith('Hay empate') ? 'alerta' : 'panel'}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontWeight: 600 }}>
            {conteo.map((c) => (
              <span key={c.id}>{nombre(e, c.id)} {c.votos}</span>
            ))}
          </div>
          {'error' in res && <div className="chico" style={{ marginTop: 4 }}>{res.error}</div>}
        </div>
      )}
      <div className="pie">
        <button className="btn primario" disabled={'error' in res} onClick={() => d({ t: 'CONFIRMAR_ASESINOS' })}>
          Confirmar víctima{k === 2 ? 's' : ''}
        </button>
      </div>
    </div>
  );
}

function Llamada({ e, d }: Props) {
  const n = e.noche!;
  const j = jug(e, n.orden[n.indice]);
  const def = ROLES[j.rol];
  const tarea = tareaDe(e, j);
  const info = n.infos[j.id];
  const [sel, setSel] = useState<string[]>([]);
  const [matar, setMatar] = useState<string[]>([]);
  const [mostrando, setMostrando] = useState<null | 'INSTRUCCION' | 'RESULTADO'>(null);
  const esInfo = def.tipoNoche === 'INFO' || j.rol === 'SUPERVIVIENTE';
  const intencion = n.intenciones[j.id];
  const supervFaltaEliminar = j.rol === 'SUPERVIVIENTE' && !!info && !!intencion && !intencion.noUsa && !intencion.matar;
  const registrar = (intencion: { objetivos: string[]; si?: boolean; matar?: string | null; noUsa?: boolean }) => {
    const avanzar = !esInfo || !!intencion.noUsa;
    d({ t: 'REGISTRAR', jugadorId: j.id, intencion, avanzar });
    if (!avanzar) setMostrando('RESULTADO');
  };

  // Para el Dios, quien murió esta noche sigue "vivo" hasta el amanecer
  const vivoNoche = (x: Jugador) => n.vivosAlInicio.includes(x.id);
  // Solo aparecen los vivos y los muertos que todavía tienen su voto fantasma
  const candidatos = e.jugadores.filter((x) => vivoNoche(x) || x.votoFantasma).map((x) => ({ ...x, vivo: vivoNoche(x) }));
  const deshabilitar = (t: { soloVivos: boolean; permiteSiMismo: boolean }) => (x: Jugador) =>
    (t.soloVivos && !x.vivo) || (!t.permiteSiMismo && x.id === j.id);

  const banderas = [
    !vivoNoche(j) && 'muerto',
    vivoNoche(j) && !j.vivo && 'murió esta noche (igual actúa)',
    j.esBorracho && 'es el Borracho',
    n.envenenado === j.id && 'envenenado esta noche',
    n.bloqueado === j.id && 'bloqueado esta noche',
  ].filter(Boolean) as string[];

  // Pantalla que ve el jugador: solo la consigna o el resultado, en horizontal
  if (mostrando === 'INSTRUCCION' && tarea.tipo === 'OBJETIVOS') {
    return (
      <PantallaGirada texto="Tus objetivos" sub="Los tachados ya fueron ejecutados por votación." boton="Continuar" onListo={() => { setMostrando(null); d({ t: 'SIGUIENTE' }); }}>
        <ListaObjetivos e={e} j={j} />
      </PantallaGirada>
    );
  }
  if (mostrando === 'INSTRUCCION') {
    const c = supervFaltaEliminar ? { accion: 'Señalá a 1', detalle: 'para eliminar' } : consignaParaJugador(e, j, tarea);
    const sub = tarea.tipo === 'DESCANSA' ? 'Asentí con la cabeza y volvé a cerrar los ojos.' : 'Hacelo en silencio. Después cerrá los ojos.';
    return (
      <PantallaGirada
        accion={c.accion}
        texto={c.detalle}
        sub={sub}
        boton={tarea.tipo === 'DESCANSA' ? 'Continuar' : 'Listo'}
        onListo={() => {
          setMostrando(null);
          if (tarea.tipo === 'DESCANSA') d({ t: 'SIGUIENTE' });
        }}
      />
    );
  }
  if (mostrando === 'RESULTADO' && info && info.info.tipo === 'NADA') {
    // Bloqueado por el Tramposo: "shhh"
    return (
      <PantallaGirada texto="Shhh…" sub="Esta noche no recibís nada. Cerrá los ojos." boton="Continuar" onListo={() => { setMostrando(null); d({ t: 'SIGUIENTE' }); }}>
        <Silencio />
      </PantallaGirada>
    );
  }
  if (mostrando === 'RESULTADO' && info) {
    return (
      <PantallaGirada
        boton="Continuar"
        onListo={() => {
          setMostrando(null);
          // El Superviviente todavía tiene que elegir a quién eliminar
          if (!supervFaltaEliminar) d({ t: 'SIGUIENTE' });
        }}
      >
        <ResultadoGrande e={e} info={info.info} />
      </PantallaGirada>
    );
  }

  let cuerpo: ReactNode;
  if (supervFaltaEliminar) {
    const t = { soloVivos: true, permiteSiMismo: false };
    cuerpo = (
      <>
        <div className="panel chico">Ya vio los 2 roles ({info!.bloqueada ? 'estaba bloqueado: no vio nada ni elimina' : info!.alterada ? 'le mostraste información FALSA' : 'información real'}).</div>
        <button className="btn" onClick={() => setMostrando('INSTRUCCION')}>3 · Mostrarle la consigna para eliminar</button>
        <div className="suave chico">4 · Tocá a quién señaló para eliminar</div>
        <GrillaJugadores jugadores={candidatos} seleccion={matar} max={1} onCambio={setMatar} deshabilitado={deshabilitar(t)} />
        <div className="pie">
          <button className="btn primario" disabled={matar.length !== 1} onClick={() => d({ t: 'SUPERVIVIENTE_ELIMINA', jugadorId: j.id, objetivo: matar[0] })}>Confirmar</button>
          <button className="btn fantasma chico" onClick={() => setMostrando('RESULTADO')}>Volver a mostrarle los roles</button>
        </div>
      </>
    );
  } else if (info) {
    cuerpo = (
      <>
        <div className="panel">
          <span className="chico">
            {info.bloqueada ? 'Está bloqueado: no recibe nada.' : info.alterada ? 'Información FALSA (envenenado o Borracho).' : 'Información real.'}
          </span>
          {j.rol === 'SUPERVIVIENTE' && intencion?.matar && <span className="chico">Elimina a {nombre(e, intencion.matar)}: se resuelve al amanecer.</span>}
        </div>
        <div className="pie">
          <button className="btn primario" onClick={() => setMostrando('RESULTADO')}>Mostrarle el resultado</button>
          <button className="btn" onClick={() => d({ t: 'SIGUIENTE' })}>Siguiente número</button>
        </div>
      </>
    );
  } else if (tarea.tipo === 'OBJETIVOS') {
    cuerpo = (
      <>
        <div className="panel">
          <b>Ve cómo van sus objetivos</b>
          <ListaObjetivos e={e} j={j} />
        </div>
        <div className="pie">
          <button className="btn primario" onClick={() => setMostrando('INSTRUCCION')}>Mostrarle sus objetivos</button>
        </div>
      </>
    );
  } else if (tarea.tipo === 'DESCANSA') {
    cuerpo = (
      <>
        <div className="panel">
          <b>Descansa</b>
          <span className="suave chico">{tarea.motivo}. Igual mostrale la pantalla, así nadie nota la diferencia.</span>
        </div>
        <div className="pie">
          <button className="btn primario" onClick={() => setMostrando('INSTRUCCION')}>Mostrarle la pantalla</button>
          <button className="btn fantasma chico" onClick={() => d({ t: 'SIGUIENTE' })}>Saltar al siguiente</button>
        </div>
      </>
    );
  } else if (tarea.tipo === 'SI_NO') {
    cuerpo = (
      <div className="pie">
        <button className="btn" onClick={() => setMostrando('INSTRUCCION')}>1 · Mostrarle la consigna</button>
        <div className="suave chico">2 · Cargá lo que respondió:</div>
        <button className="btn primario" onClick={() => registrar({ objetivos: [], si: true })}>Asintió: usa la perforación</button>
        <button className="btn" onClick={() => registrar({ objetivos: [], si: false })}>Negó</button>
      </div>
    );
  } else if (tarea.tipo === 'AUTO_INFO') {
    cuerpo = (
      <div className="pie">
        <button className="btn primario" onClick={() => registrar({ objetivos: [] })}>Mostrarle el resultado</button>
      </div>
    );
  } else if (tarea.tipo === 'ELEGIR') {
    cuerpo = (
      <>
        <button className="btn" onClick={() => setMostrando('INSTRUCCION')}>1 · Mostrarle la consigna</button>
        <div className="suave chico">2 · Tocá a quién señaló ({sel.length} de {tarea.cantidad})</div>
        <GrillaJugadores jugadores={candidatos} seleccion={sel} max={tarea.cantidad} onCambio={setSel} deshabilitado={deshabilitar(tarea)} />
        <div className="pie">
          <button className="btn primario" disabled={sel.length !== tarea.cantidad} onClick={() => registrar({ objetivos: sel })}>Confirmar</button>
          {tarea.permiteNadie && <button className="btn" onClick={() => registrar({ objetivos: [], noUsa: true })}>No señaló a nadie</button>}
        </div>
      </>
    );
  } else {
    const t = { soloVivos: true, permiteSiMismo: false };
    cuerpo = (
      <>
        <button className="btn" onClick={() => setMostrando('INSTRUCCION')}>1 · Mostrarle la consigna</button>
        <div className="suave chico">2 · Tocá a quiénes señaló para ver su rol ({sel.length} de 2)</div>
        <GrillaJugadores jugadores={candidatos} seleccion={sel} max={2} onCambio={setSel} deshabilitado={deshabilitar(t)} />
        <div className="pie">
          <button className="btn primario" disabled={sel.length !== 2} onClick={() => registrar({ objetivos: sel })}>Confirmar y mostrarle los roles</button>
          <button className="btn" onClick={() => registrar({ objetivos: [], noUsa: true })}>Negó: no la usa todavía</button>
        </div>
      </>
    );
  }

  return (
    <div className="pantalla">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span className="eti">Noche {n.numero}</span>
          <span className="suave chico">Llamada {n.indice + 1} de {n.orden.length}</span>
        </div>
        <div className="progreso"><div style={{ width: `${((n.indice + 1) / n.orden.length) * 100}%` }} /></div>
      </div>
      <div style={{ textAlign: 'center' }}>
        <div className="suave chico">Decí en voz alta</div>
        <h1 className="grande" style={{ fontSize: 'clamp(24px, 8vw, 32px)' }}>
          Que abra los ojos el <span style={{ color: '#e8613c', whiteSpace: 'nowrap' }}>N° {j.numeroNoche}</span>
        </h1>
      </div>
      <div className="panel">
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span className="eti">Solo para vos</span>
          <span className="chico" style={{ color: COLOR_PALO[def.palo], fontWeight: 600 }}>{cartaDe(j.rol)}</span>
        </div>
        <div style={{ fontSize: 19, fontWeight: 700 }}>{j.nombre} es {def.nombre}</div>
        {banderas.length > 0 && <div className="chico" style={{ color: '#f2b79f' }}>{banderas.join(' · ')}</div>}
      </div>
      {cuerpo}
      {!info && !supervFaltaEliminar && tarea.tipo !== 'DESCANSA' && (
        <button className="btn fantasma chico" style={{ alignSelf: 'center' }} onClick={() => d({ t: 'SIGUIENTE' })}>
          Saltar sin acción
        </button>
      )}
    </div>
  );
}

/** Consigna que lee el jugador (nunca la dice el Dios en voz alta): la acción en grande, el detalle más chico. */
function consignaParaJugador(e: Partida, j: Jugador, tarea: Tarea): { accion: string; detalle: string } {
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
    default: return { accion: 'Esperá', detalle: '' };
  }
}

/** La información que ve el jugador, en letras grandes: nombres en blanco, roles en brasa. */
function ResultadoGrande({ e, info }: { e: Partida; info: Info }) {
  const nom = (id: string) => nombre(e, id);
  switch (info.tipo) {
    case 'SI_NO':
      return (
        <>
          <div className="girada-grande">{info.valor ? 'SÍ' : 'NO'}</div>
          <div className="res-etiqueta">{info.valor ? 'hay al menos un asesino entre' : 'no hay ningún asesino entre'}</div>
          <div className="res-nombre">{info.objetivos.map(nom).join(' y ')}</div>
        </>
      );
    case 'NUMERO':
      return (
        <>
          <div className="girada-grande">{info.valor}</div>
          <div className="res-etiqueta">{info.valor === 1 ? 'de tus vecinos es asesino' : 'de tus vecinos son asesinos'}</div>
        </>
      );
    case 'JUGADORES':
      return (
        <>
          <div className="res-etiqueta">Son buenos (Copas u Oros)</div>
          <div className="res-nombre">{info.ids.map(nom).join(' y ') || '—'}</div>
        </>
      );
    case 'LISTA_ROLES':
      return (
        <>
          <div className="res-etiqueta">{info.roles.length > 1 ? 'Los asesinos mataron a' : 'Los asesinos mataron a'}</div>
          <div className="res-rol">{info.roles.length ? info.roles.map((r) => ROLES[r].nombre).join(' y ') : 'Nadie'}</div>
        </>
      );
    case 'ROLES':
      return (
        <div className="res-pares">
          {info.pares.map((p) => (
            <div key={p.jugadorId} className="res-par">
              <span className="res-nombre">{nom(p.jugadorId)}</span>
              <span className="res-etiqueta">es</span>
              <span className="res-rol">{ROLES[p.rol].nombre}</span>
            </div>
          ))}
        </div>
      );
    default:
      return <div className="res-etiqueta">Esta noche no recibís nada</div>;
  }
}

/** Dedo sobre los labios, al estilo del naipe: medallón dorado y trazo brasa. */
function Silencio() {
  return (
    <svg width="150" height="150" viewBox="0 0 160 160" role="img" aria-label="Silencio">
      <circle cx="80" cy="80" r="74" fill="#121014" stroke="#8c6a3e" strokeWidth="2" />
      <circle cx="80" cy="80" r="64" fill="none" stroke="#c99a5c" strokeOpacity="0.6" strokeWidth="1" strokeDasharray="3 4" />
      <path d="M42 98 Q61 86 80 92 Q99 86 118 98 Q99 116 80 114 Q61 116 42 98 Z" fill="none" stroke="#e8613c" strokeWidth="3" strokeLinejoin="round" />
      <path d="M44 98 Q80 102 116 98" fill="none" stroke="#e8613c" strokeWidth="2" strokeOpacity="0.7" />
      <rect x="70" y="36" width="20" height="86" rx="10" fill="#121014" stroke="#e8613c" strokeWidth="3" />
      <path d="M74 48 Q80 40 86 48" fill="none" stroke="#c99a5c" strokeWidth="2" strokeLinecap="round" />
      <path d="M70 108 Q80 114 90 108" fill="none" stroke="#e8613c" strokeWidth="2" strokeOpacity="0.6" />
    </svg>
  );
}

/** Objetivos del Cazarrecompensas: tachados en naranja los ya ejecutados, los pendientes resaltados. */
function ListaObjetivos({ e, j }: { e: Partida; j: Jugador }) {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>
      {j.objetivos.map((id) => {
        const hecho = j.objetivosCumplidos.includes(id);
        return (
          <span
            key={id}
            className={`objetivo ${hecho ? 'hecho' : 'pendiente'}`}
          >
            {nombre(e, id)}
          </span>
        );
      })}
    </div>
  );
}

/** Pantalla completa, girada para leer con el celular en horizontal. */
function PantallaGirada(p: { texto?: string; accion?: string; grande?: string; sub?: string; boton: string; onListo: () => void; children?: ReactNode }) {
  return (
    <div className="girada-fondo" role="dialog" aria-modal="true">
      <div className="girada">
        {p.accion && <div className="girada-accion">{p.accion}</div>}
        {p.grande && <div className="girada-grande">{p.grande}</div>}
        {p.texto && <div className="girada-texto" style={{ whiteSpace: 'pre-line' }}>{p.texto}</div>}
        {p.children}
        {p.sub && <div className="girada-sub">{p.sub}</div>}
        <button className="btn claro" style={{ minWidth: 220 }} onClick={p.onListo}>{p.boton}</button>
      </div>
    </div>
  );
}
