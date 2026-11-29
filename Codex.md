# Contexto del proyecto Phoenix Manager

Este documento sirve como punto de partida para continuar el desarrollo. Resume el estado actual, las reglas de negocio conocidas, las rutas de Realtime Database y los pendientes. La interfaz, los archivos y el código se mantienen en español; los nombres de nodos/campos de Firebase se escriben en inglés y sus valores visibles o estados se guardan en español.

## Aplicación y comandos

- Aplicación web de escritorio y móvil construida con React 19, Vite 8 y React Router 7.
- Firebase Realtime Database es el backend.
- `bcryptjs` se usa para verificar y generar los hashes de contraseña.
- Lucide React se usa para iconos. Tailwind v4 y Mantine están instalados, pero la interfaz actual usa principalmente componentes propios y `src/index.css`.
- No existe suite de pruebas automatizadas configurada. La validación disponible son ESLint y el build.

Comandos habituales:

```bash
npm install
npm run dev
npm run lint
npm run build
```

La configuración local de Firebase se lee desde `.env.local`, excluido por `.gitignore`. Debe contener estas variables (sin incluir sus valores en documentación o commits):

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_DATABASE_URL`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_APP_ID`

## Organización del código

- `src/paginas/autenticacion/`: inicio de sesión y registro.
- `src/paginas/aplicacion/`: vistas independientes: Dashboard, DashboardCliente, Clientes, Juegos, Solicitudes, SolicitudCliente, Movimientos y Perfil.
- `src/componentes/aplicacion/`: navegación, diálogos, paginación y elementos reutilizables.
- `src/componentes/interfaz/`: controles genéricos como `Campo` y `Boton`.
- `src/servicios/`: acceso a Firebase y reglas de negocio; mantener aquí la lógica que no pertenece a la presentación.
- `src/esquemas/`: validación de formularios.
- `src/contexto/`: sesión local de la aplicación.
- `src/firebase/config.js`: inicialización de Firebase mediante variables locales.

La referencia visual y de funcionalidades inicial fue la carpeta vecina `Sistema-de-Recargas`; Phoenix Manager tiene su propia implementación.

## Roles y vistas

Solo existen los roles `admin` y `client`. El registro público asigna siempre `client`; las cuentas con rol `admin` son cuentas existentes configuradas en la base.

- **Dashboard admin:** resumen de ventas aprobadas del día, costo original, ganancia calculada y detalle de ventas. Separa los cortes por fecha de Nicaragua. La lista de ventas pagina de diez en diez.
- **Dashboard client:** muestra inversión aprobada, estimación de diamantes de Free Fire y Robux de Roblox, solicitudes en espera, actividad paginada y resumen por juego. Las recompensas son estimaciones calculadas a partir de los importes solicitados.
- **Clientes:** solo admin; lista únicamente perfiles `client`, con filtros, paginación de diez, activación/desactivación y eliminación.
- **Juegos:** cada usuario administra sus propios IDs de Free Fire y Blood Strike y sus cuentas de Roblox.
- **Solicitudes:** el cliente puede enviar una solicitud con varios destinos/jugadores, monto en córdobas y método de pago. El administrador puede revisar los detalles y aprobar, rechazar o dejar en espera.
- **Movimientos:** admin ve solicitudes confirmadas o rechazadas; client consulta sus solicitudes en espera, confirmadas y rechazadas, con filtro por estado y detalle de cada solicitud. En el detalle de client se ocultan estimaciones de diamantes/Robux, paquetes, costos, ganancias y equivalencias en dólares; se conserva el monto en córdobas y el contenido del pase. La vista pagina de diez en diez. El registro continúa en el nodo de solicitudes y se filtra por estado; no se borra ni se mueve físicamente.
- **Mi perfil:** se abre desde el bloque de identidad al pie de la barra lateral. Muestra los datos propios y permite cambiar la contraseña verificando la anterior. El nombre y usuario son de solo lectura por ahora.
- Las acciones destructivas o de cambio de estado deben conservar su diálogo de confirmación.

La interfaz usa fondo oscuro y tipografía clara. Verde se reserva para acciones principales y tonos semánticos para iconos de módulos (clientes azul, juegos morado, movimientos naranja). Las vistas deben seguir adaptándose primero a móvil.

## Datos de Realtime Database

La clave de usuario se normaliza con `encodeURIComponent(usuario.trim().toLowerCase())` y los puntos se sustituyen por `%2E`.

```text
Auth/
  login/{userKey}                     # perfil de acceso más hash bcrypt en `contrasena`
  register/users/{userKey}             # perfil visible: nombre, usuario, userId, rol, estado

App/
  Users/{userKey}/
    Freefire/Ids/{id}                  # idPlayer, createAt
    BloodStrike/Ids/{id}               # idPlayer, createAt
    Roblox/Accounts/{pushId}            # username, password, createAt
  Service/Users/{userKey}/{game}/Data/{requestId}
  Backup/Users/{userKey}/Data/{requestId}
  Dashboard/
    ExchangeRates/{YYYY-MM-DD}
    GameCosts/{FreeFire|Roblox|BloodStrike}
    Daily/{YYYY-MM-DD}
```

Campos persistidos como `status`, `game`, `clientId`, `paymethod`, `payaccount`, `createAt`, `confirmedAt`, `ids`, `nio` y `usd` conservan nombres en inglés. Los estados y métodos guardados se expresan en español, por ejemplo `En espera`, `Confirmada`, `Rechazada`, `Efectivo`, `Lafise`, `Billetera Móvil` y `Cuenta Banpro`.

El creador de solicitudes escribe el nodo de servicio y su respaldo dentro de `App/`. La lectura administrativa también admite datos previos ubicados en `Service/Users`, `App/Service/Users`, `App/Backup/Users` y `Recargas`. La lectura personal escucha las rutas propias del cliente.

## Reglas financieras implementadas

- El cliente paga a una conversión fija de **US$1 = C$50** para calcular su importe en dólares.
- La API gratuita `ExchangeRate.fun` proporciona una referencia USD/NIO con actualización horaria. El Dashboard admin consulta al abrirse y vuelve a consultar cada hora mientras permanece abierto; el botón de actualización manual se quitó. El tipo de cambio se guarda por fecha y se conserva la última tasa si el proveedor falla. Esta tasa es horaria, no cotización bancaria instantánea.
- Free Fire usa paquetes estimados de venta de `src/servicios/diamantes.js` y costos de compra observados en Pagostore en `src/servicios/costosJuegos.js`: 110→C$36, 341→C$108, 572→C$181, 1166→C$364, 2398→C$730, 6160→C$1827. Estos valores están escritos en el código; actualmente no se vuelven a raspar automáticamente.
- Roblox estima Robux desde los paquetes y precios USD proporcionados, usando la tasa USD/NIO para el costo original.
- Blood Strike no tiene tarifa de compra configurada. No se debe mostrar ganancia ficticia para sus ventas.
- Solo solicitudes `Confirmada` cuentan como venta/inversión realizada. El admin Dashboard escribe el corte del día en `App/Dashboard/Daily/{fecha}` cuando el módulo está activo.

## Pendientes recomendados para continuar

### Prioridad alta

1. **Asegurar el acceso a Firebase.** No hay reglas de Realtime Database versionadas en este proyecto. La autenticación actual es propia: compara bcrypt en el navegador y mantiene el perfil en `localStorage`; eso no crea por sí solo una identidad verificable para las reglas de Firebase. Definir reglas por usuario/rol con una identidad backend verificable (por ejemplo Firebase Auth o tokens personalizados emitidos por servidor) antes de usar datos reales o publicar.
2. **Proteger las contraseñas de Roblox.** Actualmente se guardan como texto en `App/Users/.../Roblox/Accounts` y en solicitudes que usan esos datos. Restringir lectura estrictamente y decidir un flujo que no conserve credenciales más tiempo del necesario.
3. **Ejecutar actualizaciones financieras en backend.** La actualización horaria del cambio y el cálculo del corte se ejecutan desde la vista admin. Si nadie abre el Dashboard, no hay un proceso programado que mantenga los nodos al día. Evaluar Cloud Functions/Cloud Scheduler o un backend propio.

### Pendientes de negocio y precisión

4. Obtener y configurar el costo de compra de Blood Strike, y acordar cómo registrar la cantidad real de monedas entregadas.
5. Confirmar si las tarifas de Pagostore deben actualizarse automáticamente; hoy son valores capturados manualmente y guardados como semilla si falta el nodo correspondiente.
6. Guardar la recompensa realmente entregada por jugador (diamantes/Robux), en vez de depender solo de la estimación por monto. Mostrar en perfil e historial estimado frente a entregado cuando exista ese dato.
7. Definir comprobante de pago, operación de efectivo y qué datos necesita el administrador para verificar cada método.
8. Centralizar métodos de pago, tarifas, tasa de cliente y precios en configuración administrativa, en vez de constantes dentro de componentes/servicios.

### Calidad y mantenimiento

9. Añadir pruebas unitarias a conversión monetaria, estimadores de diamantes/Robux, normalización de solicitudes, permisos por rol y actualización de contraseña.
10. Revisar tamaño del bundle de producción: Vite informa un chunk JavaScript mayor de 500 kB. Considerar carga diferida de vistas y ExcelJS si se añade/exporta desde la interfaz.
11. Verificar reglas de nombres y estructura al migrar datos antiguos; evitar duplicados entre servicio, respaldo y `Recargas`.

## Notas para el siguiente agente

- Leer primero este archivo, `README.md` y los servicios relacionados con la tarea.
- Mantener la lógica Firebase y cálculos en `src/servicios/`, validaciones en `src/esquemas/` y páginas/componentes enfocados en presentación e interacción.
- No copiar valores de `.env.local` a logs, documentación ni respuestas.
- Comprobar los cambios con `npm run lint` y `npm run build`. No hay pruebas automatizadas configuradas todavía.
- No asumir que estimaciones de diamantes/Robux equivalen a una entrega confirmada; aún falta persistir esa cantidad real.
