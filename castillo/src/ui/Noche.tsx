import { useState, type ReactNode } from 'react';
import { ROLES, cartaDe } from '../engine/roles';
import { resultadoAsesinos } from '../engine/motor';
import { asesinosVivos, jug, tareaDe, vivos, type Tarea } from '../engine/consultas';
import type { Accion, Info, Jugador, Partida } from '../engine/tipos';
import { COLOR_PALO, GrillaJugadores, nombre } from './comunes';
import { consignaParaJugador } from './consignas';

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
  const res = resultadoAsesinos(e);
  const k = n.victimasNecesarias;
  const sel = n.eleccion ?? [];
  return (
    <div className="pantalla">
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span className="eti">Noche {n.numero}</span>
        <span className="suave chico">Antes de los números</span>
      </div>
      <div>
        <h1 className="grande">Que despierten los asesinos</h1>
        <p className="suave" style={{ marginTop: 8 }}>
          {k === 2 ? 'El Vengador murió: esta noche eligen a 2. Tocá a los dos que eligieron.' : 'Tocá a quién eligieron.'}
        </p>
      </div>
      <div className="panel chico" style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
        <span className="suave">Despiertan:</span>
        {asesinos.map((a) => (
          <span key={a.id}>
            <b>{a.nombre}</b> <span style={{ color: COLOR_PALO.ESPADAS }}>{ROLES[a.rol].nombre}</span>
          </span>
        ))}
      </div>
      <GrillaJugadores
        jugadores={vivos(e)}
        seleccion={sel}
        max={k}
        onCambio={(s) => d({ t: 'ELEGIR_VICTIMAS', objetivos: s })}
        nota={(j) => (ROLES[j.rol].bando === 'ASESINOS' ? 'asesino' : '')}
      />
      <div className="pie">
        <button className="btn primario" disabled={'error' in res} onClick={() => d({ t: 'CONFIRMAR_ASESINOS' })}>
          {sel.length ? `Confirmar: ${sel.map((id) => nombre(e, id)).join(' y ')}` : `Elegí la víctima${k === 2 ? 's' : ''}`}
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
  // Qué consigna ya vio el jugador (el Superviviente tiene dos: ver y eliminar)
  const [vistas, setVistas] = useState<string[]>([]);
  const esInfo = def.tipoNoche === 'INFO' || j.rol === 'SUPERVIVIENTE';
  const intencion = n.intenciones[j.id];
  const supervFaltaEliminar = j.rol === 'SUPERVIVIENTE' && !!info && !!intencion && !intencion.noUsa && !intencion.matar;
  const etapa = supervFaltaEliminar ? 'ELIMINAR' : 'PRIMERA';
  const yaVio = vistas.includes(etapa);
  const mostrarConsigna = () => {
    setVistas((v) => [...v, etapa]);
    setMostrando('INSTRUCCION');
  };
  /** Antes de mostrarla: el botón grande y naranja. Después: chico, y el destacado pasa a ser Confirmar. */
  const botonConsigna = (texto: string) =>
    yaVio ? (
      <button className="btn fantasma chico" style={{ alignSelf: 'center' }} onClick={mostrarConsigna}>Volver a mostrar la consigna</button>
    ) : (
      <button className="btn primario btn-consigna" onClick={mostrarConsigna}>
        <IconoGirar />
        {texto}
      </button>
    );
  const principal = (extra = '') => `btn ${yaVio ? 'primario' : ''} ${extra}`.trim();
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
    j.esBorracho && n.envenenado === j.id && 'Borracho y envenenado: se cancelan, su info sale bien',
    j.esBorracho && n.envenenado !== j.id && 'es el Borracho',
    !j.esBorracho && n.envenenado === j.id && 'envenenado esta noche',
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
    // Bloqueado por el Tramposo: candado
    return (
      <PantallaGirada icono={<Candado />} accion="Bloqueado" texto="Tu habilidad está trabada esta noche" sub="No recibís nada. Cerrá los ojos." boton="Continuar" onListo={() => { setMostrando(null); d({ t: 'SIGUIENTE' }); }} />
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
        {botonConsigna('Mostrarle la consigna para eliminar')}
        <div className="suave chico">Después tocá a quién señaló para eliminar</div>
        <GrillaJugadores jugadores={candidatos} seleccion={matar} max={1} onCambio={setMatar} deshabilitado={deshabilitar(t)} />
        <div className="pie">
          <button className={principal()} disabled={matar.length !== 1} onClick={() => d({ t: 'SUPERVIVIENTE_ELIMINA', jugadorId: j.id, objetivo: matar[0] })}>Confirmar</button>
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
        {botonConsigna('Mostrarle la consigna')}
        <div className="suave chico">Después cargá lo que respondió:</div>
        <button className={principal()} onClick={() => registrar({ objetivos: [], si: true })}>Asintió: usa la perforación</button>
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
        {botonConsigna('Mostrarle la consigna')}
        <div className="suave chico">Después tocá a quién señaló ({sel.length} de {tarea.cantidad})</div>
        <GrillaJugadores jugadores={candidatos} seleccion={sel} max={tarea.cantidad} onCambio={setSel} deshabilitado={deshabilitar(tarea)} />
        <div className="pie">
          <button className={principal()} disabled={sel.length !== tarea.cantidad} onClick={() => registrar({ objetivos: sel })}>Confirmar</button>
          {tarea.permiteNadie && <button className="btn" onClick={() => registrar({ objetivos: [], noUsa: true })}>No señaló a nadie</button>}
        </div>
      </>
    );
  } else {
    const t = { soloVivos: true, permiteSiMismo: false };
    cuerpo = (
      <>
        {botonConsigna('Mostrarle la consigna')}
        <div className="suave chico">Después tocá a quiénes señaló para ver su rol ({sel.length} de 2)</div>
        <GrillaJugadores jugadores={candidatos} seleccion={sel} max={2} onCambio={setSel} deshabilitado={deshabilitar(t)} />
        <div className="pie">
          <button className={principal()} disabled={sel.length !== 2} onClick={() => registrar({ objetivos: sel })}>Confirmar y mostrarle los roles</button>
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

/** Celular que gira: avisa que la pantalla se pone en horizontal para mostrársela al jugador. */
function IconoGirar() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="7" y="2.5" width="10" height="17" rx="2" />
      <path d="M11 16.5h2" />
      <path d="M20 9a8 8 0 0 1 0 6" />
      <path d="M20 15l1.6-.6M20 15l-.4 1.7" />
    </svg>
  );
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

/** Candado al estilo del naipe: medallón dorado y trazo brasa. */
function Candado() {
  return (
    <svg width="150" height="150" viewBox="0 0 160 160" role="img" aria-label="Candado">
      <circle cx="80" cy="80" r="74" fill="#121014" stroke="#8c6a3e" strokeWidth="2" />
      <circle cx="80" cy="80" r="64" fill="none" stroke="#c99a5c" strokeOpacity="0.6" strokeWidth="1" strokeDasharray="3 4" />
      <g fill="none" stroke="#e8613c" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M62 78 V62 A18 18 0 0 1 98 62 V78" />
        <rect x="52" y="78" width="56" height="46" rx="7" />
        <circle cx="80" cy="96" r="5" />
        <path d="M80 101 V111" />
      </g>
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
function PantallaGirada(p: { icono?: ReactNode; texto?: string; accion?: string; grande?: string; sub?: string; boton: string; onListo: () => void; children?: ReactNode }) {
  return (
    <div className="girada-fondo" role="dialog" aria-modal="true">
      <div className="girada">
        {p.icono}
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
