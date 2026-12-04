import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, ClipboardList, Copy, Gamepad2, Phone, Plus, QrCode, Send, Trash2 } from "lucide-react";
import { sileo } from "sileo";
import RotuloModulo from "../../componentes/aplicacion/RotuloModulo.jsx";
import DialogoConfirmacion from "../../componentes/aplicacion/DialogoConfirmacion.jsx";
import { JUEGOS, observarJuegos, observarTelefonoRoblox } from "../../servicios/juegos.js";
import { crearSolicitud } from "../../servicios/crearSolicitud.js";
import { NIVELES_PASE_FREE_FIRE, resumirPaseFreeFire } from "../../servicios/paseFreeFire.js";

const PAGOS = [
  { nombre: "Lafise", cuenta: "137014355" },
  { nombre: "Billetera Móvil", cuenta: "57737230" },
  { nombre: "Cuenta Banpro", cuenta: "10020500447433" },
  { nombre: "Efectivo", cuenta: "" },
];
const TITULAR_CUENTAS = "Bryan Antonio Muñoz Quezada";
const formatoNio = new Intl.NumberFormat("es-NI", {
  style: "currency",
  currency: "NIO",
});
const formatoUsd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

// Permite preparar una solicitud de un juego con varios IDs o cuentas.
export default function SolicitudCliente({ usuario }) {
  const navegar = useNavigate();
  const [juego, setJuego] = useState("Free Fire");
  const [catalogo, setCatalogo] = useState([]);
  const [cargandoCatalogo, setCargandoCatalogo] = useState(true);
  const [origen, setOrigen] = useState("guardado");
  const [registroElegido, setRegistroElegido] = useState("");
  const [identificadorManual, setIdentificadorManual] = useState("");
  const [nombreCuentaRoblox, setNombreCuentaRoblox] = useState("");
  const [telefonoRoblox, setTelefonoRoblox] = useState("");
  const [cargandoTelefonoRoblox, setCargandoTelefonoRoblox] = useState(true);
  const [monto, setMonto] = useState("");
  const [tipoFreeFire, setTipoFreeFire] = useState("diamantes");
  const [nivelesPase, setNivelesPase] = useState([]);
  const [metodoPago, setMetodoPago] = useState("");
  const [cuentaCopiada, setCuentaCopiada] = useState("");
  const [destinos, setDestinos] = useState([]);
  const [confirmacion, setConfirmacion] = useState(null);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  // Escucha el catálogo privado del cliente para ofrecer sus datos guardados.
  useEffect(() => {
    let activa = true;
    let detener = () => {};
    try {
      detener = observarJuegos(
        usuario.usuario,
        (lista) => {
          if (!activa) return;
          setCatalogo(lista);
          setCargandoCatalogo(false);
          // Roblox se prepara con nombre de cuenta y teléfono QR guardado en Juegos.
          if (juego === "Roblox") setOrigen("manual");
          else if (!lista.some((registro) => registro.juego === juego)) setOrigen("manual");
        },
        () => {
          if (activa) {
            setError("No se pudo cargar tu catálogo de juegos.");
            setCargandoCatalogo(false);
          }
        },
        usuario.rol,
        usuario.testing,
        true,
      );
    } catch {
      queueMicrotask(() => {
        if (activa) {
          setError("No se pudo conectar con tus juegos guardados.");
          setCargandoCatalogo(false);
        }
      });
    }
    return () => {
      activa = false;
      detener();
    };
  }, [usuario.rol, usuario.usuario, usuario.testing, juego]);

  useEffect(() => {
    let activa = true;
    let detener = () => {};
    try {
      detener = observarTelefonoRoblox(usuario.usuario, (telefono) => {
        if (!activa) return;
        setTelefonoRoblox(telefono);
        setCargandoTelefonoRoblox(false);
      }, () => {
        if (!activa) return;
        setTelefonoRoblox("");
        setCargandoTelefonoRoblox(false);
        setError("No se pudo cargar el teléfono para coordinar códigos QR.");
      }, usuario.testing);
    } catch {
      queueMicrotask(() => {
        if (!activa) return;
        setCargandoTelefonoRoblox(false);
        setError("No se pudo conectar con el teléfono guardado en Juegos.");
      });
    }
    return () => { activa = false; detener(); };
  }, [usuario.usuario, usuario.testing]);

  const opcionJuego = JUEGOS.find((item) => item.nombre === juego);
  const registrosJuego = useMemo(
    () => catalogo.filter((item) => item.juego === juego),
    [catalogo, juego],
  );
  const registroActual = registrosJuego.find(
    (item) => item.id === registroElegido,
  );
  const cuentaPago =
    PAGOS.find((item) => item.nombre === metodoPago)?.cuenta || "";
  const totalCordobas = destinos.reduce(
    (total, item) => total + item.cordobas,
    0,
  );
  const totalDolares = Number((totalCordobas / 50).toFixed(2));
  const resumenNivelesPase = resumirPaseFreeFire(nivelesPase);

  async function copiarCuentaPago() {
    try {
      await navigator.clipboard.writeText(cuentaPago);
      setCuentaCopiada(metodoPago);
      window.setTimeout(() => setCuentaCopiada(""), 1800);
    } catch {
      setError("No se pudo copiar el número. Puedes seleccionarlo y copiarlo manualmente.");
    }
  }

  const montoActual = juego === "Free Fire" && tipoFreeFire === "pase"
    ? resumenNivelesPase.precioCordobas ? String(resumenNivelesPase.precioCordobas) : ""
    : monto;

  // Cambiar el juego limpia datos temporales incompatibles con su formulario.
  function cambiarJuego(valor) {
    setJuego(valor);
    setDestinos([]);
    setOrigen(
      valor !== "Roblox" && catalogo.some((registro) => registro.juego === valor)
        ? "guardado"
        : "manual",
    );
    setRegistroElegido("");
    setIdentificadorManual("");
    setNombreCuentaRoblox("");
    setMonto("");
    setTipoFreeFire("diamantes");
    setNivelesPase([]);
    setError("");
  }

  // Agrega un destino y su monto individual a la solicitud en preparación.
  function agregarDestino(evento) {
    evento.preventDefault();
    setError("");
    const importe = Number(montoActual);
    const esSolicitudQr = juego === "Roblox";
    const identificador = esSolicitudQr
      ? nombreCuentaRoblox.trim()
      : origen === "guardado"
        ? registroActual?.tipoDato === "cuenta"
          ? "Cuenta Roblox"
          : registroActual?.tipoDato === "qr" ? "Solicitud de QR" : registroActual?.idJugador
        : identificadorManual.trim();
    if (!identificador) {
      setError(esSolicitudQr ? "Escribe el nombre de la cuenta Roblox." : origen === "guardado" ? "Selecciona un ID guardado." : "Escribe el ID del jugador.");
      return;
    }
    if (esSolicitudQr && !telefonoRoblox) {
      setError("Agrega primero un teléfono en Juegos para coordinar el envío del código QR.");
      return;
    }
    if (!Number.isFinite(importe) || importe <= 0) {
      setError("Ingresa un monto en córdobas mayor que cero.");
      return;
    }
    if (juego === "Free Fire" && tipoFreeFire === "pase" && !nivelesPase.length) {
      setError("Selecciona al menos un nivel del pase.");
      return;
    }
    if (juego !== "Roblox" && !/^\d+$/.test(identificador)) {
      setError("El ID debe contener solo números.");
      return;
    }
    if (
      !esSolicitudQr &&
      destinos.some(
        (item) =>
          item.identificador.toLowerCase() === identificador.toLowerCase(),
      )
    ) {
      setError("Ese ID o cuenta ya está agregado.");
      return;
    }
    setDestinos((actuales) => [
      ...actuales,
      {
        identificador,
        cordobas: Number(importe.toFixed(2)),
        ...(juego === "Free Fire" ? {
          tipoRecarga: tipoFreeFire,
          ...(tipoFreeFire === "pase" ? { nivelesPase: [...nivelesPase] } : {}),
        } : {}),
        tipoCuenta: esSolicitudQr
          ? "qr"
          : registroActual?.tipoDato === "cuenta"
            ? "guardada"
            : origen,
        ...(esSolicitudQr
          ? { telefono: telefonoRoblox }
          : {}),
      },
    ]);
    setRegistroElegido("");
    setIdentificadorManual("");
    setNombreCuentaRoblox("");
    setMonto("");
    setNivelesPase([]);
  }

  // Envía los datos operativos y su backup después de confirmar el resumen.
  async function enviarSolicitud() {
    setEnviando(true);
    setError("");
    try {
      await crearSolicitud(usuario, {
        juego,
        destinos,
        totalCordobas,
        metodoPago,
        cuentaPago,
      });
      if (!usuario.testing) sileo.success({ title: "Solicitud enviada", description: "Abriendo Movimientos para que puedas seguir su estado." });
      setDestinos([]);
      setMetodoPago("");
      setConfirmacion(null);
      window.setTimeout(() => navegar("/app/movimientos"), 0);
    } catch (errorEnvio) {
      throw new Error(
        errorEnvio.message ||
          "No se pudo enviar la solicitud. Revisa la conexión e inténtalo de nuevo.",
        { cause: errorEnvio },
      );
    } finally {
      setEnviando(false);
    }
  }

  // Valida todos los campos antes de abrir la confirmación de envío.
  function prepararEnvio(evento) {
    evento.preventDefault();
    setError("");
    if (!destinos.length) {
      setError("Agrega al menos un ID o cuenta.");
      return;
    }
    if (!metodoPago) {
      setError("Selecciona el método de pago que utilizarás.");
      return;
    }
    setConfirmacion({
      titulo: "¿Enviar esta solicitud?",
      descripcion: `${juego} · ${destinos.length} ${destinos.length === 1 ? "destino" : "destinos"} · ${formatoNio.format(totalCordobas)} (${formatoUsd.format(totalDolares)}). Pago por ${metodoPago}. Revisa los datos: al confirmar, la solicitud se guardará y abrirá Movimientos.`,
      textoConfirmar: "Enviar solicitud",
      tono: "success",
      confirmar: enviarSolicitud,
    });
  }

  return (
    <section
      className="requests-page client-request-page"
      aria-labelledby="client-request-title"
    >
      <header className="requests-heading">
        <div>
          <RotuloModulo icono={ClipboardList}>SOLICITUDES</RotuloModulo>
          <h1 id="client-request-title">Nueva solicitud</h1>
          <p>Agrega tus IDs o cuentas y elige cómo realizarás el pago.</p>
        </div>
      </header>
      {error && (
        <p className="requests-error" role="alert">
          {error}
        </p>
      )}

      <form className="client-request-layout" aria-labelledby="client-request-title" onSubmit={prepararEnvio}>
        <div className="client-request-main">
          <section className="panel-card client-request-section">
            <header>
              <span className="client-request-step">1</span>
              <div>
                <h2>¿Qué quieres recargar?</h2>
                <p>Elige un juego y agrega uno o más IDs o cuentas.</p>
              </div>
            </header>
            <fieldset className="game-field client-request-games">
              <legend>Juego</legend>
              <div>
                {JUEGOS.map((item) => <label key={item.carpeta} className={juego === item.nombre ? "is-selected" : ""}>
                  <input type="radio" name="juego" value={item.nombre} checked={juego === item.nombre} onChange={() => cambiarJuego(item.nombre)} />
                  <span><strong>{item.nombre}</strong><small>{item.nombre === "Roblox" ? "Recarga por código QR" : item.nombre === "Free Fire" ? "Diamantes o pase" : "ID de jugador"}</small></span>
                </label>)}
              </div>
            </fieldset>
            {registrosJuego.length > 0 && juego !== "Roblox" && <div
              className="client-request-origin"
              role="group"
              aria-label="Origen del ID o cuenta"
            >
              <button
                type="button"
                className={origen === "guardado" ? "is-selected" : ""}
                onClick={() => {
                  setOrigen("guardado");
                  setRegistroElegido("");
                }}
              >
                Usar dato guardado
              </button>
              <button
                type="button"
                className={origen === "manual" ? "is-selected" : ""}
                onClick={() => {
                  setOrigen("manual");
                  setRegistroElegido("");
                }}
              >
                Ingresar otro dato
              </button>
            </div>}
            <div className="client-request-add-grid">
              {juego === "Roblox" ? (
                <article className="client-request-qr-info" aria-labelledby="roblox-qr-card-title">
                  <header className="request-qr-card-header">
                    <span className="request-qr-icon"><QrCode size={19} aria-hidden="true" /></span>
                    <div><h3 id="roblox-qr-card-title">Recarga Roblox por QR</h3><p>Sin compartir la contraseña de tu cuenta.</p></div>
                  </header>
                  <div className="request-qr-phone-line">
                    {cargandoTelefonoRoblox ? <small>Cargando teléfono…</small> : telefonoRoblox ? <><Phone size={15} aria-hidden="true" /><span>Contacto para el QR</span><strong>{telefonoRoblox}</strong></> : <><span>Agrega un teléfono en Juegos</span><button type="button" className="request-qr-add-phone" onClick={() => navegar("/app/juegos")}>Ir a Juegos</button></>}
                  </div>
                  <div className="request-qr-fields">
                    <label className="game-field">Nombre de la cuenta
                      <input type="text" value={nombreCuentaRoblox} name="nombre-cuenta-roblox" onChange={(evento) => setNombreCuentaRoblox(evento.target.value)} autoComplete="off" placeholder="Nombre de Roblox" />
                    </label>
                    <label className="game-field">Monto en córdobas
                      <span className="request-qr-amount-row"><input type="number" inputMode="decimal" min="1" step="0.01" value={montoActual} name="monto-cordobas-roblox" onChange={(evento) => setMonto(evento.target.value)} placeholder="450" /><small className="request-qr-usd-equivalent">{monto && Number(monto) > 0 ? `≈ ${formatoUsd.format(Number((Number(monto) / 50).toFixed(2)))}` : "USD"}</small></span>
                    </label>
                  </div>
                </article>
              ) : origen === "guardado" ? (
                <label className="game-field">
                  {opcionJuego?.tipoDato === "cuenta"
                    ? "Dato de Roblox guardado"
                    : "ID guardado"}
                  <select
                    value={registroElegido}
                    name="dato-guardado"
                    onChange={(evento) =>
                      setRegistroElegido(evento.target.value)
                    }
                    disabled={cargandoCatalogo || !registrosJuego.length}
                  >
                    <option value="">
                      {cargandoCatalogo
                        ? "Cargando datos…"
                        : registrosJuego.length
                          ? "Selecciona un dato"
                          : "No tienes datos guardados"}
                    </option>
                    {registrosJuego.map((registro) => (
                      <option key={registro.id} value={registro.id} disabled={registro.cacheIncompleto}>
                        {registro.tipoDato === "qr"
                          ? `Código QR · ${registro.telefonoContacto || 'sin teléfono'}${registro.cacheIncompleto ? " · sincronizando" : ""}`
                          : registro.tipoDato === "cuenta"
                          ? `Cuenta Roblox${registro.cacheIncompleto ? " · sincronizando" : ""}`
                          : registro.idJugador}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="game-field">
                  ID del jugador
                  <input
                    value={identificadorManual}
                    name="id-jugador"
                    onChange={(evento) =>
                      setIdentificadorManual(evento.target.value)
                    }
                    autoComplete="off"
                    inputMode="numeric"
                    placeholder="Escribe el ID del jugador"
                  />
                </label>
              )}
              {juego !== "Roblox" && <label className="game-field">
                Monto en córdobas
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="0.01"
                  value={montoActual}
                  name="monto-cordobas"
                  onChange={(evento) => setMonto(evento.target.value)}
                  readOnly={juego === "Free Fire" && tipoFreeFire === "pase"}
                  placeholder="Ej. 450"
                />
                <small>
                  {juego === "Free Fire" && tipoFreeFire === "pase"
                    ? "Se calcula automáticamente según los niveles seleccionados."
                    : monto && Number(monto) > 0
                    ? `Equivale a ${formatoUsd.format(Number((Number(monto) / 50).toFixed(2)))}`
                    : "Cambio: 1 USD = 50 córdobas"}
                </small>
              </label>}
              {juego === "Free Fire" && <fieldset className="game-field client-request-pass-types">
                <legend>Tipo de recarga</legend>
                <div>
                  <label className={tipoFreeFire === "diamantes" ? "is-selected" : ""}><input type="radio" name="tipo-freefire" value="diamantes" checked={tipoFreeFire === "diamantes"} onChange={() => { setTipoFreeFire("diamantes"); setNivelesPase([]); }} /> <span><strong>Diamantes</strong><small>Recarga de diamantes</small></span></label>
                  <label className={tipoFreeFire === "pase" ? "is-selected" : ""}><input type="radio" name="tipo-freefire" value="pase" checked={tipoFreeFire === "pase"} onChange={() => setTipoFreeFire("pase")} /> <span><strong>Pase de nivel</strong><small>Elige los niveles que necesitas</small></span></label>
                </div>
              </fieldset>}
              {juego === "Free Fire" && tipoFreeFire === "pase" && <fieldset className="game-field client-request-levels">
                <legend>Selecciona los niveles</legend>
                <div className="client-request-level-grid">{NIVELES_PASE_FREE_FIRE.map((item) => <label className={nivelesPase.includes(item.nivel) ? "is-selected" : ""} key={item.nivel}>
                  <input type="checkbox" checked={nivelesPase.includes(item.nivel)} onChange={(evento) => setNivelesPase((actuales) => evento.target.checked ? [...actuales, item.nivel].sort((a, b) => a - b) : actuales.filter((nivel) => nivel !== item.nivel))} />
                  <span><strong>Nivel {item.nivel}</strong><small>{item.diamantes} diamantes · {formatoNio.format(item.precioCordobas)}</small></span>
                </label>)}</div>
                {nivelesPase.length > 0 && <small className="client-request-level-summary">{nivelesPase.length} {nivelesPase.length === 1 ? "nivel" : "niveles"} · {resumenNivelesPase.diamantes} diamantes · Total {formatoNio.format(resumenNivelesPase.precioCordobas)}</small>}
              </fieldset>}
            </div>
            <button
              className="button button-outline client-request-add"
              type="button"
              onClick={(evento) => agregarDestino(evento)}
              disabled={juego === "Roblox" && (cargandoTelefonoRoblox || !telefonoRoblox)}
            >
              <Plus size={17} />
              Agregar destino
            </button>
            {destinos.length > 0 && (
              <div className="client-request-destinations">
                <h3>
                  Destinos agregados <span>{destinos.length}</span>
                </h3>
                {destinos.map((destino, indice) => (
                  <article key={`${destino.identificador}-${indice}`}>
                    <span className="client-request-destination-icon">
                      <Gamepad2 size={17} />
                    </span>
                    <div>
                      <strong>{destino.identificador}</strong>
                      <small>
                        {formatoNio.format(destino.cordobas)} ·{" "}
                        {formatoUsd.format(
                          Number((destino.cordobas / 50).toFixed(2)),
                        )}
                      </small>
                      {destino.tipoRecarga === "pase" && <small>Pase · Niveles {destino.nivelesPase.join(", ")} · {resumirPaseFreeFire(destino.nivelesPase).diamantes} diamantes</small>}
                    </div>
                    <button
                      type="button"
                      aria-label={`Quitar ${destino.identificador}`}
                      onClick={() =>
                        setDestinos((actuales) =>
                          actuales.filter((_, i) => i !== indice),
                        )
                      }
                    >
                      <Trash2 size={17} />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="client-request-aside">
          <section className="panel-card client-request-section client-payment-section">
            <header>
              <span className="client-request-step">2</span>
              <div>
                <h2>Pago</h2>
                <p>Elige cómo pagarás. Te mostramos los datos aquí.</p>
              </div>
            </header>
            <fieldset className="game-field client-request-payments">
              <legend>Método de pago</legend>
              <div>
                {PAGOS.map((pago) => <label key={pago.nombre} className={metodoPago === pago.nombre ? "is-selected" : ""}>
                  <input type="radio" name="metodo-pago" value={pago.nombre} checked={metodoPago === pago.nombre} onChange={() => { setMetodoPago(pago.nombre); setCuentaCopiada(""); }} />
                  <span><strong>{pago.nombre}</strong>{pago.cuenta ? <small>{pago.cuenta}</small> : <small>Coordina la entrega con el administrador</small>}</span>
                </label>)}
              </div>
              {metodoPago && metodoPago !== "Efectivo" && <div className="client-payment-account">
                <div className="client-payment-detail">
                  <span>Titular</span>
                  <strong className="client-payment-holder">{TITULAR_CUENTAS}</strong>
                </div>
                <div className="client-request-copy-account">
                  <span>Cuenta {metodoPago}</span>
                  <strong>{cuentaPago}</strong>
                  <button className="client-request-copy-icon" type="button" onClick={copiarCuentaPago} aria-label={cuentaCopiada === metodoPago ? "Número de cuenta copiado" : `Copiar número de cuenta de ${metodoPago}`} title={cuentaCopiada === metodoPago ? "Cuenta copiada" : "Copiar cuenta"}>
                    {cuentaCopiada === metodoPago ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
                  </button>
                  <span className="sr-only" role="status" aria-live="polite">{cuentaCopiada === metodoPago ? "Cuenta copiada" : ""}</span>
                </div>
              </div>}
            </fieldset>
            <div className="client-request-total">
              <div>
                <span>Total en córdobas</span>
                <strong>{formatoNio.format(totalCordobas)}</strong>
              </div>
              <div>
                <span>Equivalente en dólares</span>
                <strong>{formatoUsd.format(totalDolares)}</strong>
              </div>
            </div>
            <button
              className="button button-primary client-request-submit"
              type="submit"
              disabled={enviando}
            >
              <Send size={18} />
              {enviando ? "Enviando…" : destinos.length > 0 && metodoPago ? "Revisar y enviar" : "Continuar"}
            </button>
            <p className="client-request-note">
              {destinos.length === 0
                ? "Selecciona tu juego, ID y monto; luego pulsa Agregar destino."
                : !metodoPago
                  ? `${destinos.length} ${destinos.length === 1 ? "destino agregado" : "destinos agregados"}. Elige el método de pago para seguir.`
                  : "Revisa el resumen antes de confirmar. El administrador validará el pago."}
            </p>
          </section>
        </aside>
      </form>
      <DialogoConfirmacion
        confirmacion={confirmacion}
        alCerrar={() => setConfirmacion(null)}
      />
    </section>
  );
}
