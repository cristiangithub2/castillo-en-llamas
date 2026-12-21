import { ROLES, TODOS_LOS_ROLES, cartaDe, type Palo, type RolId } from '../engine/roles';
import { COLOR_PALO } from './comunes';

/** Qué le pasa a cada rol si lo bloquean, lo envenenan o es el Borracho. */
const VARIANTES: Partial<Record<RolId, { bloqueado?: string; alterado?: string }>> = {
  TRAMPOSO: { bloqueado: 'Actúa primero: nadie puede bloquearlo antes.' },
  ENVENENADOR: { bloqueado: 'Esa noche nadie queda envenenado.' },
  LIDER: { bloqueado: 'La perforación no funciona y no gasta la carga.' },
  GUARDIAN: { bloqueado: 'Esa noche no protege a nadie.', alterado: 'Protege a alguien al azar en lugar del que eligió.' },
  CAZADOR: { bloqueado: 'Esa noche su disparo no sale.' },
  SUPERVIVIENTE: { bloqueado: 'No ve ni elimina a nadie, y no gasta su habilidad.', alterado: 'Ve roles falsos. La eliminación funciona igual.' },
  ALQUIMISTA: { bloqueado: 'Esa noche no puede revivir.' },
  ESPIA: { bloqueado: 'No averigua nada.', alterado: 'Ve roles falsos.' },
  ADIVINA: { bloqueado: 'No recibe nada.', alterado: 'Recibe la respuesta contraria (SÍ en vez de NO, y al revés).' },
  CRIACUERVOS: { bloqueado: 'No recibe nada.', alterado: 'Ve un rol falso.' },
  ENTERRADOR: { bloqueado: 'No recibe nada.', alterado: 'Ve roles al azar en lugar de los que mataron.' },
  REY: { bloqueado: 'No recibe nada.', alterado: 'Le muestran 2 personas donde al menos una no es buena.' },
  DUQUESA: { bloqueado: 'No recibe nada.', alterado: 'Recibe un número distinto del real.' },
};

const PALOS: { palo: Palo; titulo: string }[] = [
  { palo: 'ESPADAS', titulo: 'Espadas · Asesinos' },
  { palo: 'COPAS', titulo: 'Copas · Pueblo' },
  { palo: 'OROS', titulo: 'Oros · Realeza (juega con el Pueblo)' },
  { palo: 'BASTOS', titulo: 'Bastos · Saboteadores' },
];

function etiquetaAlterado(r: RolId): string {
  const { envenenable, puedeSerBorracho } = ROLES[r];
  if (envenenable && puedeSerBorracho) return 'Si está envenenado o es el Borracho';
  return envenenable ? 'Si está envenenado' : 'Si es el Borracho';
}

/** Todos los roles, cómo funcionan y qué les pasa si los bloquean, envenenan o son el Borracho. */
export function GuiaRoles() {
  return (
    <div className="guia-roles">
      <div className="panel chico" style={{ gap: 6 }}>
        <div><b>Bloqueado</b> (por el Tramposo): esa noche su habilidad no funciona.</div>
        <div><b>Envenenado</b> (por el Envenenador) o <b>Borracho</b>: su información sale falsa. Nadie le avisa: el jugador no sabe si le pasa.</div>
        <div><b>Borracho y envenenado a la vez</b>: los efectos se cancelan y esa noche su habilidad anda bien.</div>
      </div>
      {PALOS.map(({ palo, titulo }) => (
        <section key={palo} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <h3 style={{ color: COLOR_PALO[palo], margin: '10px 0 2px' }}>{titulo}</h3>
          {TODOS_LOS_ROLES.filter((r) => ROLES[r].palo === palo).map((r) => {
            const v = VARIANTES[r];
            return (
              <details key={r}>
                <summary>
                  <span style={{ flex: 1 }}>{ROLES[r].nombre}</span>
                  <span className="suave" style={{ fontSize: 12, fontWeight: 500, marginRight: 8 }}>{cartaDe(r)}</span>
                </summary>
                <p>{ROLES[r].descripcion}</p>
                {v ? (
                  <ul>
                    {v.bloqueado && <li><b>Si lo bloquean:</b> {v.bloqueado}</li>}
                    {v.alterado && <li><b>{etiquetaAlterado(r)}:</b> {v.alterado}</li>}
                  </ul>
                ) : (
                  <p className="suave chico">No tiene habilidad de noche: el bloqueo y el veneno no le afectan.</p>
                )}
              </details>
            );
          })}
        </section>
      ))}
      <details>
        <summary><span style={{ flex: 1 }}>Aldeano</span><span className="suave" style={{ fontSize: 12, fontWeight: 500, marginRight: 8 }}>Sin carta</span></summary>
        <p>{ROLES.ALDEANO.descripcion} Solo aparece con más de 21 jugadores.</p>
      </details>
    </div>
  );
}
