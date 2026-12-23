import { useEffect, useState } from 'react';
import { ROLES, cartaDe } from '../engine/roles';
import { laRed } from '../red/red';
import { rutaSala, type AccionJugador, type JugadorLobby, type VistaPrivada, type VistaPublica } from '../red/sala';
import { GrillaJugadores, Naipe } from './comunes';
import { GuiaRoles } from './GuiaRoles';
import type { Jugador as JugadorMotor } from '../engine/tipos';

const parsear = <T,>(v: unknown): T | null => {
  try {
    return v ? (JSON.parse(v as string) as T) : null;
  } catch {
    return null;
  }
};

/** El celular de cada jugador. Muestra solo lo que el Dios publica para él. */
export function Jugador(p: { codigo: string; jid: string; nombre: string; onSalir: () => void }) {
  const red = laRed();
  const base = rutaSala(p.codigo);
  const [pub, setPub] = useState<VistaPublica | null>(null);
  const [priv, setPriv] = useState<VistaPrivada | null>(null);
  const [lobby, setLobby] = useState<Record<string, JugadorLobby>>({});
  const [verRoles, setVerRoles] = useState(false);

  useEffect(() => red.escuchar(`${base}/publico`, (v) => setPub(parsear<VistaPublica>(v))), [base]);
  useEffect(() => red.escuchar(`${base}/privado/${p.jid}`, (v) => setPriv(parsear<VistaPrivada>(v))), [base, p.jid]);
  useEffect(() => red.escuchar(`${base}/lobby`, (v) => setLobby((v as Record<string, JugadorLobby>) ?? {})), [base]);
  useEffect(() => {
    // Volver a marcarse como conectado (por ejemplo después de recargar)
    red.update(`${base}/lobby/${p.jid}`, { nombre: p.nombre, conectado: true });
    red.alDesconectar(`${base}/lobby/${p.jid}/conectado`, false);
  }, [base, p.jid]);

  const salir = () => {
    const empezada = pub && pub.fase !== 'LOBBY' && pub.fase !== 'FIN';
    if (empezada && !window.confirm('¿Salir de la partida? Podés volver a entrar con el mismo código.')) return;
    p.onSalir();
  };
  const enviar = (a: AccionJugador) => red.push(`${base}/acciones`, JSON.stringify(a));
  const fase = pub?.fase ?? 'LOBBY';

  // Guía de todos los roles (no de noche: ahí la pantalla queda negra)
  if (verRoles && fase !== 'NOCHE') {
    return (
      <div className="pantalla">
        <Cabecera codigo={p.codigo} nombre={p.nombre} />
        <h1 className="medio">Todos los roles</h1>
        <GuiaRoles />
        <div className="pie">
          <button className="btn claro" onClick={() => setVerRoles(false)}>Volver</button>
        </div>
      </div>
    );
  }
  const botonRoles = (
    <button className="btn fantasma chico" style={{ alignSelf: 'center' }} onClick={() => setVerRoles(true)}>
      Ver todos los roles y cómo funcionan
    </button>
  );
  const yo = priv && pub ? pub.jugadores.find((j) => j.id === priv.miId) : null;

  // ── Esperando a que el Dios reparta ──
  if (!priv || !pub || fase === 'LOBBY') {
    const nombres = Object.values(lobby).map((j) => j.nombre);
    return (
      <div className="pantalla">
        <Cabecera codigo={p.codigo} nombre={p.nombre} />
        <h1 className="grande">Esperando al Dios</h1>
        <p className="suave">Cuando reparta las cartas, vas a ver la tuya acá.</p>
        <div className="chips">
          {nombres.map((n) => (
            <span key={n} className="chip">{n}</span>
          ))}
        </div>
        <div className="pie">
          {botonRoles}
          <button className="btn fantasma" onClick={salir}>Salir de la sala</button>
        </div>
      </div>
    );
  }

  // ── Noche: pantalla negra; manteniendo presionado, la ayuda en tonos muy oscuros ──
  if (fase === 'NOCHE') return <NocheJugador priv={priv} vivo={!!yo?.vivo} />;

  // ── Fin ──
  if (fase === 'FIN' && pub.victoria) {
    const nombre = (id: string) => pub.jugadores.find((j) => j.id === id)?.nombre ?? '?';
    const gane = pub.victoria.ganadores.includes(priv.miId);
    return (
      <div className="pantalla">
        <Cabecera codigo={p.codigo} nombre={p.nombre} />
        <div className="eti">Fin de la partida</div>
        <h1 className="grande" style={{ color: '#e8613c' }}>{pub.victoria.titulo}</h1>
        <p>{pub.victoria.motivo}</p>
        <div className={gane ? 'panel ok' : 'panel'} style={{ fontWeight: 700 }}>{gane ? '¡Ganaste!' : 'Perdiste esta vez.'}</div>
        <div className="lista">
          {(pub.roles ?? []).map((r) => (
            <div key={r.id} className="renglon">
              <span className="nom">{nombre(r.id)}</span>
              <span className="nota">{r.rol}</span>
            </div>
          ))}
        </div>
        <div className="pie">
          <button className="btn fantasma" onClick={salir}>Salir de la sala</button>
        </div>
      </div>
    );
  }

  const muerto = yo && !yo.vivo;
  return (
    <div className="pantalla">
      <Cabecera codigo={p.codigo} nombre={p.nombre} />
      {muerto && (
        <div className="alerta">
          Estás muerto. {yo!.fantasma ? 'Te queda tu voto fantasma: usalo en una sola votación.' : 'Ya usaste tu voto fantasma.'}
        </div>
      )}

      {fase === 'REVELACION' && (
        <>
          <p className="suave" style={{ textAlign: 'center' }}>Mirá tu carta sin que nadie vea. Después esperá a que el Dios empiece la noche.</p>
          <Naipe rol={priv.rol} numeroNoche={priv.numeroNoche} descripcion={priv.descripcion} objetivos={priv.objetivos?.map((o) => o.nombre)} />
          {botonRoles}
        </>
      )}

      {(fase === 'AMANECER' || fase === 'ATARDECER') && (
        <>
          <div className="eti">{fase === 'AMANECER' ? 'Amanece' : 'Cae la noche'}</div>
          <div className="resultado" style={{ minHeight: 160 }}>
            <div className="linea" style={{ fontSize: 22 }}>{pub.resumen ?? 'El Dios va a anunciar lo que pasó.'}</div>
          </div>
          <CartaRapida priv={priv} />
          {botonRoles}
        </>
      )}

      {fase === 'DIA' && pub.dia && <DiaJugador pub={pub} priv={priv} enviar={(a) => enviar({ ...a, jid: p.jid } as AccionJugador)} />}
      {fase === 'DIA' && botonRoles}
    </div>
  );
}

function Cabecera({ codigo, nombre }: { codigo: string; nombre: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <span className="eti">Sala {codigo}</span>
      <span className="suave chico">{nombre}</span>
    </div>
  );
}

/** Botón que muestra tu rol y número solo mientras lo mantenés presionado. */
function CartaRapida({ priv }: { priv: VistaPrivada }) {
  const [ver, setVer] = useState(false);
  const def = ROLES[priv.rol];
  return (
    <button
      type="button"
      className="panel"
      style={{ minHeight: 76, justifyContent: 'center', alignItems: 'center', textAlign: 'center', touchAction: 'none' }}
      onPointerDown={() => setVer(true)}
      onPointerUp={() => setVer(false)}
      onPointerLeave={() => setVer(false)}
      onPointerCancel={() => setVer(false)}
      onContextMenu={(ev) => ev.preventDefault()}
    >
      {ver ? (
        <>
          <span className="chico suave">{cartaDe(priv.rol)}</span>
          <b style={{ fontSize: 22, fontFamily: 'Cinzel, serif' }}>{def.nombre}</b>
          <span className="chico">{priv.numeroNoche > 0 ? `Tu número: N° ${priv.numeroNoche}` : 'No te llaman de noche'}</span>
        </>
      ) : (
        <span className="suave">Mantené presionado para ver tu carta</span>
      )}
    </button>
  );
}

function NocheJugador({ priv, vivo }: { priv: VistaPrivada; vivo: boolean }) {
  const [ver, setVer] = useState(false);
  const a = priv.ayuda;
  return (
    <div
      className="noche-negra"
      onPointerDown={() => setVer(true)}
      onPointerUp={() => setVer(false)}
      onPointerLeave={() => setVer(false)}
      onPointerCancel={() => setVer(false)}
      onContextMenu={(ev) => ev.preventDefault()}
    >
      {!ver ? (
        <div className="noche-tenue">
          <div style={{ fontFamily: 'Cinzel, serif', fontSize: 22 }}>Llegó la noche</div>
          <div style={{ fontSize: 13, marginTop: 8 }}>Cerrá los ojos. Si no te acordás qué hacer, mantené presionada la pantalla.</div>
        </div>
      ) : (
        <div className="noche-ayuda">
          <div style={{ fontSize: 13 }}>
            {ROLES[priv.rol].nombre} · {priv.numeroNoche > 0 ? `N° ${priv.numeroNoche}` : 'sin número'}
            {!vivo && ' · muerto'}
          </div>
          {a?.bloqueo ? (
            <div className="noche-accion">{a.bloqueo}</div>
          ) : (
            <>
              <div className="noche-accion">{a?.accion ?? 'Esperá'}</div>
              {a?.detalle && <div style={{ fontSize: 16 }}>{a.detalle}</div>}
            </>
          )}
          <div style={{ fontSize: 12 }}>Cuando el Dios diga tu número, abrí los ojos y mirá su pantalla.</div>
        </div>
      )}
    </div>
  );
}

function DiaJugador({ pub, priv, enviar }: { pub: VistaPublica; priv: VistaPrivada; enviar: (a: Omit<AccionJugador, 'jid'>) => void }) {
  const dia = pub.dia!;
  const [nominando, setNominando] = useState(false);
  const [sel, setSel] = useState<string[]>([]);
  const yo = pub.jugadores.find((j) => j.id === priv.miId)!;
  const nombre = (id: string) => pub.jugadores.find((j) => j.id === id)?.nombre ?? '?';
  const puedoNominar = yo.vivo && !dia.nominaron.includes(yo.id) && !dia.ejecutado;
  const vivos = pub.jugadores.filter((j) => j.vivo);

  if (nominando) {
    // Grilla con el formato del motor: solo necesita id, nombre y vivo
    const comoJugadores = vivos.map((j) => ({ id: j.id, nombre: j.nombre, vivo: true }) as unknown as JugadorMotor);
    return (
      <>
        <h2>¿A quién nominás?</h2>
        <GrillaJugadores
          jugadores={comoJugadores}
          seleccion={sel}
          max={1}
          onCambio={setSel}
          deshabilitado={(j) => j.id === yo.id || dia.nominados.includes(j.id)}
          nota={(j) => (dia.nominados.includes(j.id) ? 'ya nominado' : '')}
        />
        <div className="pie">
          <button
            className="btn primario"
            disabled={!sel[0]}
            onClick={() => {
              enviar({ tipo: 'NOMINAR', nominadoId: sel[0] } as Omit<AccionJugador, 'jid'>);
              setNominando(false);
              setSel([]);
            }}
          >
            Nominar a {sel[0] ? nombre(sel[0]) : '...'}
          </button>
          <button className="btn fantasma" onClick={() => setNominando(false)}>Volver</button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="eti">Día {pub.numeroDia}</div>
      {dia.avisos.map((a, i) => (
        <div key={i} className="alerta">{a}</div>
      ))}
      <div className="lista">
        {dia.nominaciones.map((n) => {
          const vote = n.votantes.includes(yo.id);
          const puedoVotar = !n.cerrada && (yo.vivo || yo.fantasma || vote);
          return (
            <div key={n.id} className="panel">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 20, fontWeight: 700 }}>{nombre(n.nominadoId)}</div>
                  <div className="suave chico">nominado por {nombre(n.nominadorId)} · {n.cerrada ? 'votación cerrada' : 'votación abierta'}</div>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div className="contador" style={{ fontSize: 28 }}>{n.total}</div>
                  <div className="chico suave">mínimo {dia.minimo}</div>
                </div>
              </div>
              {puedoVotar && (
                <button
                  className={`btn ${vote ? '' : 'primario'}`}
                  onClick={() => enviar({ tipo: 'VOTO', nominacionId: n.id, quiere: !vote } as Omit<AccionJugador, 'jid'>)}
                >
                  {vote ? 'Quitar mi voto' : yo.vivo ? `Votar para ejecutar a ${nombre(n.nominadoId)}` : 'Usar mi voto fantasma'}
                </button>
              )}
              {vote && <span className="chico ok">Votaste en esta nominación.</span>}
            </div>
          );
        })}
        {dia.nominaciones.length === 0 && <p className="suave chico">Todavía no hay nominaciones.</p>}
      </div>
      {puedoNominar && (
        <button className="btn" onClick={() => setNominando(true)}>
          + Nominar a alguien
        </button>
      )}
      <div className="pie">
        <CartaRapida priv={priv} />
        <p className="suave chico" style={{ textAlign: 'center' }}>El Dios cierra cada votación y decide al final del día.</p>
      </div>
    </>
  );
}
