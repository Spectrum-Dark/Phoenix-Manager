import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ClipboardList, Gamepad2, Plus, Send, Trash2 } from "lucide-react";
import { sileo } from "sileo";
import RotuloModulo from "../../componentes/aplicacion/RotuloModulo.jsx";
import DialogoConfirmacion from "../../componentes/aplicacion/DialogoConfirmacion.jsx";
import { JUEGOS, observarJuegos } from "../../servicios/juegos.js";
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
  const [monto, setMonto] = useState("");
  const [tipoFreeFire, setTipoFreeFire] = useState("diamantes");
  const [nivelesPase, setNivelesPase] = useState([]);
  const [telefono, setTelefono] = useState("");
  const [metodoPago, setMetodoPago] = useState("");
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
          // Si el cliente todavía no tiene datos para este juego, ofrece el ingreso manual.
          if (!lista.some((registro) => registro.juego === juego))
            setOrigen("manual");
        },
        () => {
          if (activa) {
            setError("No se pudo cargar tu catálogo de juegos.");
            setCargandoCatalogo(false);
          }
        },
        usuario.rol,
        usuario.testing,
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
  const incluyeSolicitudQr =
    juego === "Roblox" &&
    destinos.some((destino) => destino.tipoCuenta === "qr");
  const resumenNivelesPase = resumirPaseFreeFire(nivelesPase);

  const montoActual = juego === "Free Fire" && tipoFreeFire === "pase"
    ? resumenNivelesPase.precioCordobas ? String(resumenNivelesPase.precioCordobas) : ""
    : monto;

  // Cambiar el juego limpia datos temporales incompatibles con su formulario.
  function cambiarJuego(valor) {
    setJuego(valor);
    setDestinos([]);
    setOrigen(
      catalogo.some((registro) => registro.juego === valor)
        ? "guardado"
        : "manual",
    );
    setRegistroElegido("");
    setIdentificadorManual("");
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
    const esSolicitudQr = juego === "Roblox" && origen === "manual";
    const identificador = esSolicitudQr
      ? "Solicitud de QR"
      : origen === "guardado"
        ? registroActual?.tipoDato === "cuenta"
          ? registroActual.usuarioRoblox
          : registroActual?.idJugador
        : identificadorManual.trim();
    if (
      !identificador ||
      (esSolicitudQr && identificadorManual !== "Solicitud de QR")
    ) {
      setError(
        origen === "guardado"
          ? "Selecciona una cuenta guardada."
          : "Selecciona la solicitud de QR.",
      );
      return;
    }
    if (esSolicitudQr && !telefono.trim()) {
      setError("Escribe el teléfono para coordinar la solicitud de QR.");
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
        ...(juego === "Roblox" && registroActual?.tipoDato === "cuenta"
          ? {
              usuarioRoblox: registroActual.usuarioRoblox,
              contrasenaRoblox: registroActual.contrasenaRoblox,
            }
          : {}),
        ...(esSolicitudQr ? { telefono: telefono.trim() } : {}),
      },
    ]);
    setRegistroElegido("");
    setIdentificadorManual("");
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
        telefono: incluyeSolicitudQr ? telefono.trim() : "",
      });
      if (!usuario.testing) sileo.success({ title: "Solicitud enviada", description: "Abriendo Movimientos para que puedas seguir su estado." });
      setDestinos([]);
      setTelefono("");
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
    if (incluyeSolicitudQr && !telefono.trim()) {
      setError(
        "Escribe un número de teléfono para contactarte por la solicitud de QR.",
      );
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

      <form className="client-request-layout" onSubmit={prepararEnvio}>
        <div className="client-request-main">
          <section className="panel-card client-request-section">
            <header>
              <span className="client-request-step">1</span>
              <div>
                <h2>Juego y destinos</h2>
                <p>Una solicitud puede incluir varios jugadores.</p>
              </div>
            </header>
            <label className="game-field">
              Juego
              <select
                value={juego}
                onChange={(evento) => cambiarJuego(evento.target.value)}
              >
                {JUEGOS.map((item) => (
                  <option key={item.carpeta} value={item.nombre}>
                    {item.nombre}
                  </option>
                ))}
              </select>
            </label>
            <div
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
                Mis datos guardados
              </button>
              <button
                type="button"
                className={origen === "manual" ? "is-selected" : ""}
                onClick={() => {
                  setOrigen("manual");
                  setRegistroElegido("");
                }}
              >
                Ingresar manualmente
              </button>
            </div>
            <div className="client-request-add-grid">
              {juego === "Roblox" && origen === "manual" ? (
                <label className="game-field">
                  Tipo de solicitud
                  <select
                    value={identificadorManual}
                    onChange={(evento) =>
                      setIdentificadorManual(evento.target.value)
                    }
                  >
                    <option value="">Selecciona el tipo</option>
                    <option value="Solicitud de QR">Solicitud de QR</option>
                  </select>
                </label>
              ) : origen === "guardado" ? (
                <label className="game-field">
                  {opcionJuego?.tipoDato === "cuenta"
                    ? "Cuenta de Roblox"
                    : "ID guardado"}
                  <select
                    value={registroElegido}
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
                        {registro.tipoDato === "cuenta"
                          ? `${registro.usuarioRoblox}${registro.cacheIncompleto ? " · sincronizando" : ""}`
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
                    onChange={(evento) =>
                      setIdentificadorManual(evento.target.value)
                    }
                    autoComplete="off"
                    inputMode="numeric"
                    placeholder="Escribe el ID del jugador"
                  />
                </label>
              )}
              <label className="game-field">
                Monto en córdobas
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="0.01"
                  value={montoActual}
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
              </label>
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
              {juego === "Roblox" && origen === "manual" && (
                <label className="game-field client-request-phone">
                  Teléfono para contactarte
                  <input
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={telefono}
                    onChange={(evento) => setTelefono(evento.target.value)}
                    placeholder="Ej. +505 8888 8888"
                  />
                  <small>
                    Te contactaremos para coordinar la solicitud del QR.
                  </small>
                </label>
              )}
            </div>
            <button
              className="button button-outline client-request-add"
              type="button"
              onClick={(evento) => agregarDestino(evento)}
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
                <p>Selecciona el destino de tu transferencia.</p>
              </div>
            </header>
            <label className="game-field">
              Método de pago
              <select
                value={metodoPago}
                onChange={(evento) => setMetodoPago(evento.target.value)}
              >
                <option value="">Selecciona un método</option>
                {PAGOS.map((pago) => (
                  <option key={pago.nombre} value={pago.nombre}>
                    {pago.nombre}
                  </option>
                ))}
              </select>
            </label>
            {metodoPago && (
              <div className="client-payment-account">
                {metodoPago === "Efectivo" ? (
                  <>
                    <strong>Efectivo</strong>
                    <span>
                      Coordina la entrega del pago con el administrador.
                    </span>
                  </>
                ) : (
                  <>
                    <span>Titular de la cuenta</span>
                    <strong className="client-payment-holder">
                      {TITULAR_CUENTAS}
                    </strong>
                    <span>Deposita o transfiere a</span>
                    <strong>{cuentaPago}</strong>
                    <small>{metodoPago}</small>
                  </>
                )}
              </div>
            )}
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
              disabled={enviando || destinos.length === 0 || !metodoPago}
            >
              <Send size={18} />
              Enviar solicitud
            </button>
            <p className="client-request-note">
              El administrador revisará tu solicitud y confirmará el pago.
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
