import { useEffect, useRef, useState } from 'react';
import { aplicar, crearPartida, ErrorDeJuego } from '../engine/motor';
import type { Accion, DatosNuevaPartida, Partida } from '../engine/tipos';
import { laRed } from '../red/red';
import { accionDesdeJugador, crearSala, publicar, rutaSala, salirDeSala, unirseASala, type AccionJugador } from '../red/sala';
import { leer, guardar } from './almacen';
import { Preparacion } from './Preparacion';
import { Inicio } from './Inicio';
import { Reglas } from './Reglas';
import { Revelacion } from './Revelacion';
import { Noche } from './Noche';
import { Dia } from './Dia';
import { Lobby } from './Lobby';
import { Jugador } from './Jugador';
import { Amanecer, Atardecer, Fin, Grimorio } from './Pantallas';

const CLAVE = 'castillo.historial';
const MAX_HISTORIAL = 60;

/** Sala del Dios: código y, una vez repartido, a qué celular corresponde cada jugador del motor. */
interface SalaDios {
  codigo: string;
  jids: string[] | null;
}
/** Sesión de un jugador que entró con su celular. */
interface SesionJugador {
  codigo: string;
  jid: string;
  nombre: string;
}

type Menu = 'INICIO' | 'REGLAS' | 'PREPARACION' | 'LOBBY' | 'JUGADOR' | null;

export function App() {
  // Historial de estados: el último es el actual. Deshacer = sacar el último.
  const [hist, setHist] = useState<Partida[]>(() => leer<Partida[]>(CLAVE) ?? []);
  const [sala, setSala] = useState<SalaDios | null>(() => leer<SalaDios>('castillo.sala'));
  const [sesion, setSesion] = useState<SesionJugador | null>(() => leer<SesionJugador>('castillo.jugador'));
  const [pendiente, setPendiente] = useState<{ nombres: string[]; jids: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [grimorio, setGrimorio] = useState(false);
  const [menu, setMenu] = useState<Menu>(() => (leer<SesionJugador>('castillo.jugador') ? 'JUGADOR' : 'INICIO'));
  const e = menu ? null : (hist.at(-1) ?? null);

  useEffect(() => guardar(CLAVE, hist.length ? hist.slice(-MAX_HISTORIAL) : null), [hist]);
  useEffect(() => guardar('castillo.sala', sala), [sala]);
  useEffect(() => guardar('castillo.jugador', sesion), [sesion]);
  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(null), 3500);
    return () => window.clearTimeout(t);
  }, [error]);

  const actual = hist.at(-1) ?? null;

  // El botón/gesto de "atrás" no saca de la app en medio de una partida
  useEffect(() => {
    const quedarse = () => window.history.pushState({ castillo: true }, '');
    quedarse();
    window.addEventListener('popstate', quedarse);
    return () => window.removeEventListener('popstate', quedarse);
  }, []);

  // El Dios publica lo que tiene que ver cada celular cada vez que cambia la partida
  useEffect(() => {
    if (!sala?.jids || !actual) return;
    publicar(sala.codigo, actual, sala.jids).catch(() => setError('No se pudo enviar a los celulares. ¿Hay internet?'));
  }, [actual, sala]);

  // El Dios recibe lo que mandan los celulares (nominaciones y votos) y lo aplica
  const salaRef = useRef(sala);
  salaRef.current = sala;
  useEffect(() => {
    if (!sala?.jids) return;
    const red = laRed();
    const base = rutaSala(sala.codigo);
    return red.escuchar(`${base}/acciones`, (v) => {
      const pendientes = (v as Record<string, string>) ?? {};
      for (const [k, txt] of Object.entries(pendientes)) {
        red.remove(`${base}/acciones/${k}`);
        let a: AccionJugador;
        try {
          a = JSON.parse(txt);
        } catch {
          continue;
        }
        setHist((h) => {
          const cur = h.at(-1);
          const jids = salaRef.current?.jids;
          if (!cur || !jids) return h;
          const acc = accionDesdeJugador(cur, a, jids);
          if (!acc) return h;
          try {
            return [...h, aplicar(cur, acc)].slice(-MAX_HISTORIAL);
          } catch {
            return h; // el motor lo rechazó (por ejemplo, ya nominó hoy)
          }
        });
      }
    });
  }, [sala?.codigo, sala?.jids]);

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
      if (sala && pendiente) setSala({ codigo: sala.codigo, jids: pendiente.jids });
      setMenu(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la partida.');
    }
  };
  const nueva = () => {
    setHist([]);
    setGrimorio(false);
    if (sala) {
      // Misma sala, nueva partida: los celulares vuelven a esperar
      const red = laRed();
      red.remove(`${rutaSala(sala.codigo)}/publico`);
      red.remove(`${rutaSala(sala.codigo)}/privado`);
      red.remove(`${rutaSala(sala.codigo)}/jids`);
      setSala({ codigo: sala.codigo, jids: null });
      setMenu('LOBBY');
    } else setMenu('INICIO');
  };
  const deshacer = () => setHist((h) => (h.length > 1 ? h.slice(0, -1) : h));

  const crearSalaNueva = async () => {
    try {
      const codigo = await crearSala();
      setHist([]);
      setSala({ codigo, jids: null });
      setMenu('LOBBY');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear la sala. ¿Hay internet?');
    }
  };
  const unirse = async (codigo: string, nombre: string, jidElegido?: string) => {
    const c = codigo.toUpperCase().trim();
    const previo = sesion && sesion.codigo === c ? sesion.jid : undefined;
    const r = await unirseASala(c, nombre, previo, jidElegido);
    setSesion({ codigo: c, jid: r.jid, nombre: r.nombre });
    setMenu('JUGADOR');
  };

  const claseFase = !e ? '' : e.fase === 'NOCHE' ? 'noche' : e.fase === 'DIA' ? 'dia' : '';

  if (menu === 'JUGADOR' && sesion) {
    return (
      <div className="app">
        <Jugador
          codigo={sesion.codigo}
          jid={sesion.jid}
          nombre={sesion.nombre}
          onSalir={() => {
            salirDeSala(sesion.codigo, sesion.jid).catch(() => {});
            setSesion(null);
            setMenu('INICIO');
          }}
        />
      </div>
    );
  }

  return (
    <div className={`app ${claseFase}`}>
      <div className="barra">
        <button className="titulo" style={{ background: 'none', border: 0, padding: 0 }} onClick={() => setMenu('INICIO')}>Castillo en Llamas</button>
        {e && (
          <div className="acciones">
            {sala?.jids && <span className="chip" style={{ padding: '4px 8px' }}>Sala {sala.codigo}</span>}
            <button className="btn chico" disabled={hist.length < 2} onClick={deshacer}>Deshacer</button>
            <button className="btn chico" onClick={() => setGrimorio(true)}>Grimorio</button>
          </div>
        )}
      </div>

      {menu === 'INICIO' && (
        <Inicio
          hayPartida={hist.length > 0 && hist.at(-1)!.fase !== 'FIN'}
          salaJugador={sesion?.codigo ?? null}
          onContinuar={() => setMenu(null)}
          onVolverASala={() => setMenu('JUGADOR')}
          onCrearSala={crearSalaNueva}
          onSoloDios={() => {
            setSala(null);
            setPendiente(null);
            setMenu('PREPARACION');
          }}
          onUnirse={unirse}
          onReglas={() => setMenu('REGLAS')}
        />
      )}
      {menu === 'REGLAS' && <Reglas onVolver={() => setMenu('INICIO')} />}
      {menu === 'LOBBY' && sala && (
        <Lobby
          codigo={sala.codigo}
          onListo={(nombres, jids) => {
            setPendiente({ nombres, jids });
            setMenu('PREPARACION');
          }}
          onCerrar={() => {
            setSala(null);
            setMenu('INICIO');
          }}
        />
      )}
      {menu === 'PREPARACION' && <Preparacion key={pendiente ? pendiente.jids.join() : 'solo'} onEmpezar={empezar} nombresFijos={sala && pendiente ? pendiente.nombres : undefined} />}
      {e?.fase === 'REVELACION' && <Revelacion e={e} jids={sala?.jids ?? null} onEmpezarNoche={() => d({ t: 'INICIAR_NOCHE' })} />}
      {e?.fase === 'NOCHE' && <Noche e={e} d={d} />}
      {e?.fase === 'AMANECER' && <Amanecer e={e} d={d} />}
      {e?.fase === 'DIA' && <Dia e={e} d={d} />}
      {e?.fase === 'ATARDECER' && <Atardecer e={e} d={d} />}
      {e?.fase === 'FIN' && <Fin e={e} onNueva={nueva} />}

      {grimorio && e && <Grimorio e={e} d={d} onCerrar={() => setGrimorio(false)} onNueva={nueva} />}
      {error && (
        <div className="toast alerta" role="alert">{error}</div>
      )}
    </div>
  );
}
