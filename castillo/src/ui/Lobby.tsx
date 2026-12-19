import { useEffect, useState } from 'react';
import { laRed } from '../red/red';
import { idNuevo, rutaSala, type JugadorLobby } from '../red/sala';

/** Sala del Dios antes de repartir: ve quién entra, agrega jugadores sin celular y ordena la mesa. */
export function Lobby(p: { codigo: string; onListo: (nombres: string[], jids: string[]) => void; onCerrar: () => void }) {
  const red = laRed();
  const base = rutaSala(p.codigo);
  const [lobby, setLobby] = useState<Record<string, JugadorLobby>>({});
  const [orden, setOrden] = useState<string[]>([]);
  const [nuevo, setNuevo] = useState('');

  useEffect(() => red.escuchar(`${base}/lobby`, (v) => setLobby((v as Record<string, JugadorLobby>) ?? {})), [base]);
  useEffect(
    () =>
      red.escuchar(`${base}/orden`, (v) => {
        try {
          setOrden(v ? JSON.parse(v as string) : []);
        } catch {
          setOrden([]);
        }
      }),
    [base],
  );

  // Los que entran se suman al final de la mesa; los que se borran salen del orden
  const ids = [...orden.filter((id) => lobby[id]), ...Object.keys(lobby).filter((id) => !orden.includes(id))];
  const guardarOrden = (l: string[]) => red.set(`${base}/orden`, JSON.stringify(l));
  const mover = (i: number, dlt: number) => {
    const j = i + dlt;
    if (j < 0 || j >= ids.length) return;
    const l = [...ids];
    [l[i], l[j]] = [l[j], l[i]];
    guardarOrden(l);
  };
  const quitar = async (id: string) => {
    await red.remove(`${base}/lobby/${id}`);
    await guardarOrden(ids.filter((x) => x !== id));
  };
  const agregar = async () => {
    const n = nuevo.trim();
    if (!n) return;
    const id = idNuevo('m');
    await red.set(`${base}/lobby/${id}`, { nombre: n, sinCelular: true });
    await guardarOrden([...ids, id]);
    setNuevo('');
  };
  const nombres = ids.map((id) => lobby[id].nombre);
  const repetidos = new Set(nombres.map((n) => n.toLowerCase())).size !== nombres.length;

  return (
    <div className="pantalla">
      <div className="eti">Sala de la partida</div>
      <div className="panel" style={{ alignItems: 'center', textAlign: 'center' }}>
        <span className="suave chico">Que entren a castillo-en-llamas.vercel.app con este código</span>
        <span style={{ fontFamily: 'Cinzel, serif', fontWeight: 700, fontSize: 52, letterSpacing: '0.18em', color: '#e8613c' }}>{p.codigo}</span>
      </div>

      <h2>
        Jugadores <span className="suave">({ids.length}) · en el orden de la mesa</span>
      </h2>
      <div className="lista">
        {ids.map((id, i) => {
          const j = lobby[id];
          return (
            <div key={id} className="renglon">
              <span className="suave" style={{ width: 20 }}>{i + 1}</span>
              <span className="nom">{j.nombre}</span>
              <span className="nota">{j.sinCelular ? 'sin celular' : j.conectado === false ? 'desconectado' : 'con celular'}</span>
              <button className="btn chico fantasma" aria-label={`Subir a ${j.nombre}`} onClick={() => mover(i, -1)}>↑</button>
              <button className="btn chico fantasma" aria-label={`Bajar a ${j.nombre}`} onClick={() => mover(i, 1)}>↓</button>
              <button className="btn chico fantasma" aria-label={`Quitar a ${j.nombre}`} onClick={() => quitar(id)}>✕</button>
            </div>
          );
        })}
        {ids.length === 0 && <p className="suave chico">Todavía no entró nadie.</p>}
      </div>
      <form
        className="fila"
        onSubmit={(ev) => {
          ev.preventDefault();
          agregar();
        }}
      >
        <input className="input" style={{ flex: 3 }} placeholder="Jugador sin celular" aria-label="Nombre de un jugador sin celular" value={nuevo} onChange={(ev) => setNuevo(ev.target.value)} />
        <button className="btn" type="submit" style={{ flex: 1 }}>Agregar</button>
      </form>

      <div className="pie">
        {repetidos && <div className="alerta">Hay dos jugadores con el mismo nombre: cambiá uno para que no se confundan.</div>}
        <button className="btn primario" disabled={ids.length < 4 || repetidos} onClick={() => p.onListo(nombres, ids)}>
          {ids.length < 4 ? `Faltan jugadores (mínimo 4)` : 'Listo: elegir roles'}
        </button>
        <button className="btn fantasma" onClick={p.onCerrar}>Salir de la sala</button>
      </div>
    </div>
  );
}
