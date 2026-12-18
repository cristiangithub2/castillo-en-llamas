import { useEffect, useState } from 'react';
import { aplicar, crearPartida, ErrorDeJuego } from '../engine/motor';
import type { Accion, DatosNuevaPartida, Partida } from '../engine/tipos';
import { leer, guardar } from './almacen';
import { Preparacion } from './Preparacion';
import { Inicio } from './Inicio';
import { Reglas } from './Reglas';
import { Revelacion } from './Revelacion';
import { Noche } from './Noche';
import { Dia } from './Dia';
import { Amanecer, Atardecer, Fin, Grimorio } from './Pantallas';

const CLAVE = 'castillo.historial';
const MAX_HISTORIAL = 60;

export function App() {
  // Historial de estados: el último es el actual. Deshacer = sacar el último.
  const [hist, setHist] = useState<Partida[]>(() => leer<Partida[]>(CLAVE) ?? []);
  const [error, setError] = useState<string | null>(null);
  const [grimorio, setGrimorio] = useState(false);
  // Sin partida activa en pantalla: inicio, reglas o preparación
  const [menu, setMenu] = useState<'INICIO' | 'REGLAS' | 'PREPARACION' | null>('INICIO');
  const e = menu ? null : (hist.at(-1) ?? null);

  useEffect(() => guardar(CLAVE, hist.length ? hist.slice(-MAX_HISTORIAL) : null), [hist]);
  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(null), 3500);
    return () => window.clearTimeout(t);
  }, [error]);

  const d = (a: Accion) => {
    if (!e) return;
    try {
      const nuevo = aplicar(e, a);
      setHist((h) => [...h, nuevo].slice(-MAX_HISTORIAL));
    } catch (err) {
      setError(err instanceof ErrorDeJuego ? err.message : 'Algo salió mal.');
      if (!(err instanceof ErrorDeJuego)) console.error(err);
    }
  };
  const empezar = (datos: DatosNuevaPartida) => {
    try {
      setHist([crearPartida(datos)]);
      setMenu(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la partida.');
    }
  };
  const nueva = () => {
    setHist([]);
    setGrimorio(false);
    setMenu('INICIO');
  };
  const deshacer = () => setHist((h) => (h.length > 1 ? h.slice(0, -1) : h));

  const claseFase = !e ? '' : e.fase === 'NOCHE' ? 'noche' : e.fase === 'DIA' ? 'dia' : '';

  return (
    <div className={`app ${claseFase}`}>
      <div className="barra">
        <button className="titulo" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => setMenu('INICIO')}>Castillo en Llamas</button>
        {e && (
          <div className="acciones">
            <button className="btn chico" disabled={hist.length < 2} onClick={deshacer}>Deshacer</button>
            <button className="btn chico" onClick={() => setGrimorio(true)}>Grimorio</button>
          </div>
        )}
      </div>

      {menu === 'INICIO' && (
        <Inicio
          hayPartida={hist.length > 0 && hist.at(-1)!.fase !== 'FIN'}
          onContinuar={() => setMenu(null)}
          onSerDios={() => setMenu('PREPARACION')}
          onReglas={() => setMenu('REGLAS')}
        />
      )}
      {menu === 'REGLAS' && <Reglas onVolver={() => setMenu('INICIO')} />}
      {menu === 'PREPARACION' && <Preparacion onEmpezar={empezar} />}
      {e?.fase === 'REVELACION' && <Revelacion e={e} onEmpezarNoche={() => d({ t: 'INICIAR_NOCHE' })} />}
      {e?.fase === 'NOCHE' && <Noche e={e} d={d} />}
      {e?.fase === 'AMANECER' && <Amanecer e={e} d={d} />}
      {e?.fase === 'DIA' && <Dia e={e} d={d} />}
      {e?.fase === 'ATARDECER' && <Atardecer e={e} d={d} />}
      {e?.fase === 'FIN' && <Fin e={e} onNueva={nueva} />}

      {grimorio && e && <Grimorio e={e} onCerrar={() => setGrimorio(false)} onNueva={nueva} />}
      {error && (
        <div className="toast alerta" role="alert">{error}</div>
      )}
    </div>
  );
}
