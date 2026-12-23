import { ROLES, cartaDe } from '../engine/roles';
import { TEXTO_CAUSA, type Accion, type Partida } from '../engine/tipos';
import { useState } from 'react';
import { BotonMantener, COLOR_PALO, PanelMuertes, nombre } from './comunes';

type Props = { e: Partida; d: (a: Accion) => void };

export function Amanecer({ e, d }: Props) {
  const r = e.resumen;
  return (
    <div className="pantalla">
      <div className="eti">Amanecer del día {e.numeroDia + 1}</div>
      <h1 className="grande">Que todos abran los ojos</h1>
      <div className="resultado" style={{ minHeight: 180, borderColor: r?.muertes.length ? '#e8613c' : '#3a3338' }}>
        <div className="suave">Anunciá</div>
        <div className="linea" style={{ fontSize: 24 }}>{r?.texto}</div>
        {r?.revividos.map((id) => (
          <div key={id} className="ok" style={{ fontWeight: 600 }}>{nombre(e, id)} volvió a la vida.</div>
        ))}
      </div>
      <p className="suave chico">No se revela el rol de quien murió.</p>
      <PanelMuertes e={e} ids={r?.muertes ?? []} />
      <div className="pie">
        <button className="btn primario" onClick={() => d({ t: 'INICIAR_DIA' })}>Empezar el día</button>
      </div>
    </div>
  );
}

export function Atardecer({ e, d }: Props) {
  return (
    <div className="pantalla">
      <div className="eti">Fin del día {e.numeroDia}</div>
      <h1 className="grande">Cae la noche</h1>
      <div className="resultado" style={{ minHeight: 180, borderColor: e.resumen?.ejecutado ? '#e8613c' : '#3a3338' }}>
        <div className="suave">Anunciá</div>
        <div className="linea" style={{ fontSize: 24 }}>{e.resumen?.texto}</div>
      </div>
      <PanelMuertes e={e} ids={e.resumen?.muertes ?? []} />
      <div className="pie">
        <button className="btn primario" onClick={() => d({ t: 'INICIAR_NOCHE' })}>Empezar la noche {e.numeroNoche + 1}</button>
      </div>
    </div>
  );
}

const NOMBRE_GANADOR: Record<string, string> = {
  BUFON: 'Ganó el Bufón',
  CAZARRECOMPENSAS: 'Ganó el Cazarrecompensas',
  USURPADOR: 'Ganó el Usurpador',
  PUEBLO: 'Ganó el Pueblo',
  SOLITARIO: 'Ganó el Solitario',
  ASESINOS: 'Ganaron los Asesinos',
};

export function Fin({ e, onNueva }: { e: Partida; onNueva: () => void }) {
  const v = e.victoria!;
  return (
    <div className="pantalla">
      <div className="eti">Fin de la partida</div>
      <h1 className="grande" style={{ color: '#e8613c' }}>{NOMBRE_GANADOR[v.ganador]}</h1>
      <p>{v.motivo}</p>
      <p className="suave chico">Ganadores: {v.jugadores.map((id) => nombre(e, id)).join(', ') || '—'}</p>
      <TablaRoles e={e} />
      <div className="pie">
        <button className="btn primario" onClick={onNueva}>Nueva partida</button>
      </div>
    </div>
  );
}

function TablaRoles({ e }: { e: Partida }) {
  const filas = [...e.jugadores].sort((a, b) => (a.numeroNoche || 999) - (b.numeroNoche || 999));
  return (
    <table className="grimorio">
      <thead>
        <tr><th>N°</th><th>Jugador</th><th>Rol</th><th>Notas</th></tr>
      </thead>
      <tbody>
        {filas.map((j) => {
          const notas = [
            !j.vivo && `muerto (${j.muerte ? TEXTO_CAUSA[j.muerte.causa] : ''})`,
            j.esBorracho && 'BORRACHO',
            j.rol === 'LIDER' && j.liderPerforacionUsada && 'perforación usada',
            j.rol === 'SUPERVIVIENTE' && j.supervivienteUsado && 'habilidad usada',
            j.rol === 'CAZARRECOMPENSAS' && `objetivos: ${j.objetivos.map((o) => nombre(e, o) + (j.objetivosCumplidos.includes(o) ? ' ✓' : '')).join(', ')}`,
            j.postMuerteNoche && !j.vivo && j.postMuerteNoche > e.numeroNoche && `actúa la noche ${j.postMuerteNoche}`,
          ].filter(Boolean);
          return (
            <tr key={j.id} style={{ opacity: j.vivo ? 1 : 0.6 }}>
              <td>{j.numeroNoche || '—'}</td>
              <td><b>{j.nombre}</b></td>
              <td>
                {ROLES[j.rol].nombre}
                <div style={{ fontSize: 11, color: COLOR_PALO[ROLES[j.rol].palo] }}>{cartaDe(j.rol)}</div>
              </td>
              <td className="suave" style={{ fontSize: 12 }}>
                {!j.vivo && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: notas.length ? 2 : 0, color: j.votoFantasma ? '#9fd08c' : '#c98b73' }}>
                    <span aria-hidden="true" className={`punto ${j.votoFantasma ? 'disponible' : 'usado'}`} />
                    {j.votoFantasma ? 'voto fantasma disponible' : 'voto fantasma usado'}
                  </span>
                )}
                {notas.join(' · ')}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Reordenar la mesa si la gente se cambió de lugar. Cada flecha se aplica al toque (y se puede deshacer). */
function LugaresMesa({ e, d }: { e: Partida; d: (a: Accion) => void }) {
  const mesa = [...e.jugadores].sort((a, b) => a.asiento - b.asiento);
  const mover = (i: number, paso: number) => {
    const k = i + paso;
    if (k < 0 || k >= mesa.length) return;
    const ids = mesa.map((j) => j.id);
    [ids[i], ids[k]] = [ids[k], ids[i]];
    d({ t: 'REORDENAR_ASIENTOS', ids });
  };
  return (
    <div className="lista">
      <p className="suave chico">En el orden en que están sentados, dando la vuelta a la mesa. El primero y el último quedan al lado.</p>
      {mesa.map((j, i) => (
        <div key={j.id} className="renglon" style={{ gap: 6 }}>
          <span className="suave chico" style={{ width: 22 }}>{i + 1}</span>
          <span className="nom" style={{ flex: 1, color: j.vivo ? undefined : '#8f857c' }}>{j.nombre}{j.vivo ? '' : ' (muerto)'}</span>
          <button className="btn chico fantasma" aria-label={`Subir a ${j.nombre}`} disabled={i === 0} onClick={() => mover(i, -1)}>↑</button>
          <button className="btn chico fantasma" aria-label={`Bajar a ${j.nombre}`} disabled={i === mesa.length - 1} onClick={() => mover(i, 1)}>↓</button>
        </div>
      ))}
    </div>
  );
}

export function Grimorio({ e, d, onCerrar, onNueva }: { e: Partida; d: (a: Accion) => void; onCerrar: () => void; onNueva: () => void }) {
  const [lugares, setLugares] = useState(false);
  return (
    <div className="modal-fondo" role="dialog" aria-modal="true" aria-label="Grimorio del Dios">
      <div className="modal">
        <div className="barra">
          <span className="titulo">Grimorio del Dios</span>
          <button className="btn chico" onClick={onCerrar}>Cerrar</button>
        </div>
        <div className="pantalla">
          <p className="suave chico">Todo lo que solo sabe el Dios. Ordenado por número de noche.</p>
          <TablaRoles e={e} />
          {e.vengadorActivo && <div className="alerta">El Vengador murió de día: la próxima noche los asesinos eligen 2 víctimas.</div>}
          <button className="btn" onClick={() => setLugares(!lugares)}>{lugares ? 'Listo, cerrar lugares' : 'Cambiar lugares en la mesa'}</button>
          {lugares && <LugaresMesa e={e} d={d} />}
          <h2>Registro</h2>
          <div className="lista chico suave">
            {[...e.log].reverse().map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
          <div className="pie">
            <BotonMantener className="peligro" onConfirmar={onNueva}>Abandonar y empezar otra partida (mantener)</BotonMantener>
          </div>
        </div>
      </div>
    </div>
  );
}
