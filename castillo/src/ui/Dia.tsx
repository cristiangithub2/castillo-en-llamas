import { useState } from 'react';
import { previaFinDeDia, totalVotos } from '../engine/motor';
import { jug, vivos } from '../engine/consultas';
import type { Accion, Partida } from '../engine/tipos';
import { BotonMantener, GrillaJugadores, PanelMuertes, nombre } from './comunes';
import { ROLES } from '../engine/roles';
import type { Aviso } from '../engine/tipos';

type Props = { e: Partida; d: (a: Accion) => void };
type Vista = { tipo: 'INICIO' } | { tipo: 'NOMINAR' } | { tipo: 'VOTAR'; id: string } | { tipo: 'EJECUTAR' };

export function Dia({ e, d }: Props) {
  const [vista, setVista] = useState<Vista>({ tipo: 'INICIO' });
  const dia = e.dia!;
  const [vistos, setVistos] = useState(dia.avisos.length);
  const volver = () => setVista({ tipo: 'INICIO' });

  // Cartel grande cuando pasa algo que el Dios tiene que anunciar (Virgen, ejecución manual)
  if (dia.avisos.length > vistos) {
    const a = dia.avisos[vistos] as Aviso;
    return <CartelAviso e={e} a={a} onListo={() => setVistos(vistos + 1)} />;
  }

  if (vista.tipo === 'NOMINAR') return <Nominar e={e} d={d} volver={volver} />;
  if (vista.tipo === 'VOTAR') return <Votar e={e} d={d} id={vista.id} volver={volver} />;
  if (vista.tipo === 'EJECUTAR') return <Ejecutar e={e} d={d} volver={volver} />;

  const previa = previaFinDeDia(e);
  return (
    <div className="pantalla">
      <div>
        <div className="eti">Día {dia.numero}</div>
        <h1 className="medio">Debate y nominaciones</h1>
      </div>
      {dia.avisos.map((a, i) => (
        <div key={i} className="alerta">{typeof a === 'string' ? a : a.texto}</div>
      ))}
      <div className="lista">
        {dia.nominaciones.map((nom) => (
          <button key={nom.id} className="renglon" style={{ minHeight: 58 }} onClick={() => setVista({ tipo: 'VOTAR', id: nom.id })}>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontWeight: 700, fontSize: 16 }}>{nombre(e, nom.nominadoId)}</span>
              <span className="nota">nominado por {nombre(e, nom.nominadorId)} · {nom.cerrada ? 'votación cerrada' : 'votación abierta'}</span>
            </span>
            <span className="contador" style={{ fontSize: 26 }}>{totalVotos(nom.votos)}</span>
          </button>
        ))}
        {dia.nominaciones.length === 0 && <p className="suave chico">Todavía no hay nominaciones.</p>}
      </div>
      <button className="btn" onClick={() => setVista({ tipo: 'NOMINAR' })}>+ Nueva nominación</button>

      <div className="pie">
        <div className="panel chico">{previa.texto}</div>
        <div className="fila">
          <button className="btn peligro" onClick={() => setVista({ tipo: 'EJECUTAR' })}>Ejecutar a mano</button>
          <BotonMantener className="claro" onConfirmar={() => d({ t: 'TERMINAR_DIA' })}>Terminar el día</BotonMantener>
        </div>
        <p className="suave chico" style={{ textAlign: 'center' }}>“Terminar el día” se confirma manteniendo presionado.</p>
      </div>
    </div>
  );
}

function Nominar({ e, d, volver }: Props & { volver: () => void }) {
  const dia = e.dia!;
  const [quien, setQuien] = useState<string[]>([]);
  const [a, setA] = useState<string[]>([]);
  const v = vivos(e);
  return (
    <div className="pantalla">
      <div className="eti">Día {dia.numero} · Nueva nominación</div>
      <h2>¿Quién nomina?</h2>
      <GrillaJugadores jugadores={v} seleccion={quien} max={1} onCambio={(s) => { setQuien(s); setA([]); }} deshabilitado={(j) => dia.nominaron.includes(j.id)} nota={(j) => (dia.nominaron.includes(j.id) ? 'ya nominó' : '')} />
      {quien[0] && (
        <>
          <h2>¿A quién nomina?</h2>
          <GrillaJugadores jugadores={v} seleccion={a} max={1} onCambio={setA} deshabilitado={(j) => j.id === quien[0] || dia.nominados.includes(j.id)} nota={(j) => (dia.nominados.includes(j.id) ? 'ya nominado' : '')} />
        </>
      )}
      <div className="pie">
        <button
          className="btn primario"
          disabled={!quien[0] || !a[0]}
          onClick={() => {
            d({ t: 'NOMINAR', nominadorId: quien[0], nominadoId: a[0] });
            volver();
          }}
        >
          Nominar
        </button>
        <button className="btn fantasma" onClick={volver}>Volver</button>
      </div>
    </div>
  );
}

function Votar({ e, d, id, volver }: Props & { id: string; volver: () => void }) {
  const nom = e.dia!.nominaciones.find((x) => x.id === id);
  if (!nom) return null;
  const total = totalVotos(nom.votos);
  // Los muertos que ya gastaron su voto fantasma en otra votación no aparecen
  const votantes = [...e.jugadores].sort((a, b) => a.asiento - b.asiento).filter((j) => j.vivo || j.votoFantasma || nom.votos.some((v) => v.votanteId === j.id));
  const renglon = (j: (typeof votantes)[number]) => {
    const voto = nom.votos.find((v) => v.votanteId === j.id);
    const nota = !j.vivo ? (voto ? 'usa su voto fantasma' : 'le queda 1 voto') : j.rol === 'ARISTOCRATA' ? 'vale doble' : j.id === nom.nominadoId ? 'nominado' : '';
    return (
      <button key={j.id} className={`renglon ${voto ? 'on' : ''}`} disabled={nom.cerrada} onClick={() => d({ t: 'VOTO', nominacionId: nom.id, votanteId: j.id, origen: 'MANO' })}>
        <span className="check">{voto ? '✓' : ''}</span>
        <span className="nom" style={{ color: j.vivo ? undefined : '#c9c0b8' }}>{j.nombre}</span>
        <span className="nota">{nota}</span>
        <b style={{ minWidth: 20, textAlign: 'right' }}>{voto ? voto.peso : ''}</b>
      </button>
    );
  };
  return (
    <div className="pantalla">
      <div className="eti">Día {e.dia!.numero} · Votación</div>
      <div className="panel" style={{ flexDirection: 'row', alignItems: 'center' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 20, fontWeight: 700 }}>{nombre(e, nom.nominadoId)}</div>
          <div className="suave chico">nominado por {nombre(e, nom.nominadorId)}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div className="contador">{total}</div>
          <div className={`chico ${total >= e.config.votosMinimos ? 'ok' : 'suave'}`}>mínimo {e.config.votosMinimos}{total >= e.config.votosMinimos ? ' · alcanza' : ''}</div>
        </div>
      </div>
      <p className="suave chico">Tocá a quienes levantan la mano. La app suma sola: el Aristócrata vale 2 y el voto fantasma se gasta.</p>
      <div className="lista">{votantes.filter((j) => j.vivo).map(renglon)}</div>
      {votantes.some((j) => !j.vivo) && (
        <>
          <div className="eti">Muertos con voto fantasma</div>
          <div className="lista">{votantes.filter((j) => !j.vivo).map(renglon)}</div>
        </>
      )}
      <div className="pie">
        {!nom.cerrada && (
          <button className="btn primario" onClick={() => { d({ t: 'CERRAR_NOMINACION', nominacionId: nom.id }); volver(); }}>
            Cerrar esta votación
          </button>
        )}
        <button className="btn fantasma" onClick={volver}>Volver</button>
      </div>
    </div>
  );
}

function Ejecutar({ e, d, volver }: Props & { volver: () => void }) {
  const [sel, setSel] = useState<string[]>([]);
  const [nominador, setNominador] = useState<string[]>([]);
  const [comoVotacion, setComoVotacion] = useState(true);
  const objetivo = sel[0] ? jug(e, sel[0]) : null;
  const quien = nominador[0] ? jug(e, nominador[0]) : null;
  const virgen = objetivo?.rol === 'VIRGEN' && quien && ['COPAS', 'OROS'].includes(ROLES[quien.rol].palo);
  return (
    <div className="pantalla">
      <div className="eti">Día {e.dia!.numero} · Ejecución manual</div>
      <h1 className="medio">¿A quién ejecutás?</h1>
      <GrillaJugadores jugadores={vivos(e)} seleccion={sel} max={1} onCambio={(x) => { setSel(x); setNominador([]); }} />
      {sel[0] && (
        <>
          <h2>¿Quién lo nominó? <span className="suave">(opcional)</span></h2>
          <p className="suave chico">Dejalo vacío si lo sacás por otro motivo (por ejemplo, mostró su carta).</p>
          <GrillaJugadores jugadores={vivos(e).filter((j) => j.id !== sel[0])} seleccion={nominador} max={1} onCambio={setNominador} />
        </>
      )}
      {virgen && <div className="alerta"><b>{objetivo!.nombre} es la Virgen.</b> Como la nominó {quien!.nombre} (de {ROLES[quien!.rol].palo === 'COPAS' ? 'Copas' : 'Oros'}), muere {quien!.nombre} y la Virgen sigue viva.</div>}
      <label className="renglon">
        <span className="nom">
          Cuenta como votación
          <span className="nota" style={{ display: 'block', fontWeight: 400 }}>Activa al Bufón, al Vengador y al Cazarrecompensas. Desactivalo para efectos como la Virgen.</span>
        </span>
        <input type="checkbox" checked={comoVotacion} onChange={(ev) => setComoVotacion(ev.target.checked)} style={{ width: 22, height: 22, accentColor: '#e8613c' }} />
      </label>
      <div className="pie">
        <BotonMantener
          className="peligro"
          disabled={!sel[0]}
          onConfirmar={() => {
            d({ t: 'EJECUTAR_MANUAL', jugadorId: sel[0], comoVotacion, nominadorId: nominador[0] ?? null });
            volver();
          }}
        >
          {!sel[0] ? 'Elegí a alguien' : virgen ? `Aplicar: muere ${quien!.nombre} (mantener)` : `Ejecutar a ${jug(e, sel[0]).nombre} (mantener)`}
        </BotonMantener>
        <button className="btn fantasma" onClick={volver}>Volver</button>
      </div>
    </div>
  );
}

function CartelAviso({ e, a, onListo }: { e: Partida; a: Aviso; onListo: () => void }) {
  const muerto = jug(e, a.muertoId);
  return (
    <div className="pantalla">
      <div className="eti">Día {e.dia!.numero}</div>
      <div className="resultado" style={{ minHeight: 240 }}>
        <div className="enorme" style={{ fontSize: 44 }}>{a.tipo === 'VIRGEN' ? '¡La Virgen!' : 'Ejecución'}</div>
        <div className="linea" style={{ fontSize: 22 }}>{a.texto}</div>
        <div className="suave">Anunciá que {muerto.nombre} murió.</div>
      </div>
      <PanelMuertes e={e} ids={[a.muertoId]} />
      <div className="pie">
        <button className="btn primario" onClick={onListo}>Entendido</button>
      </div>
    </div>
  );
}
