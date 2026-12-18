import { useState } from 'react';
import type { Jugador, Partida } from '../engine/tipos';
import { Naipe, descripcionDe, nombre } from './comunes';

export const extraCarta = (e: Partida, j: Jugador) =>
  j.rol === 'CAZARRECOMPENSAS' ? `Tus objetivos: ${j.objetivos.map((o) => nombre(e, o)).join(', ')}` : undefined;

/** Ronda de "pasá el celular": cada jugador ve su carta y su número de noche. */
export function Revelacion({ e, onEmpezarNoche }: { e: Partida; onEmpezarNoche: () => void }) {
  const [vistos, setVistos] = useState<string[]>([]);
  const [actual, setActual] = useState<Jugador | null>(null);
  const [confirmado, setConfirmado] = useState(false);

  if (actual) {
    return (
      <div className="pantalla">
        {!confirmado ? (
          <>
            <div className="eti">Pasá el celular</div>
            <h1 className="grande">Dale el celular a {actual.nombre}</h1>
            <p className="suave">Que nadie más mire la pantalla.</p>
            <div className="pie">
              <button className="btn primario" onClick={() => setConfirmado(true)}>Soy {actual.nombre}</button>
              <button className="btn fantasma" onClick={() => setActual(null)}>Volver</button>
            </div>
          </>
        ) : (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <div style={{ fontFamily: 'Cinzel, serif', fontWeight: 700 }}>Castillo en Llamas</div>
              <div className="suave chico">{actual.nombre}</div>
            </div>
            <Naipe rol={actual.rol} numeroNoche={actual.numeroNoche} descripcion={descripcionDe(e, actual.rol)} extra={extraCarta(e, actual)} onVista={() => setVistos((v) => (v.includes(actual.id) ? v : [...v, actual.id]))} />
            <button
              className="btn claro"
              onClick={() => {
                setActual(null);
                setConfirmado(false);
              }}
            >
              Listo, devolver el celular al Dios
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="pantalla">
      <div>
        <div className="eti">Antes de la primera noche</div>
        <h1 className="medio">Cada uno ve su carta</h1>
      </div>
      <p className="suave">Tocá un nombre y pasale el celular. Va a ver su carta y su número de noche manteniendo presionado.</p>
      <div className="lista">
        {e.jugadores.map((j) => (
          <button key={j.id} className={`renglon ${vistos.includes(j.id) ? 'on' : ''}`} onClick={() => setActual(j)}>
            <span className="check">{vistos.includes(j.id) ? '✓' : ''}</span>
            <span className="nom">{j.nombre}</span>
            <span className="nota">{vistos.includes(j.id) ? 'ya la vio' : 'falta'}</span>
          </button>
        ))}
      </div>
      <div className="pie">
        <p className="suave chico" style={{ textAlign: 'center' }}>{vistos.length} de {e.jugadores.length} vieron su carta</p>
        <button className="btn primario" onClick={onEmpezarNoche}>Empezar la noche</button>
      </div>
    </div>
  );
}
