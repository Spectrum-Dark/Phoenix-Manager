# Phoenix Manager

Aplicación React para gestionar solicitudes de recarga, clientes y movimientos. La interfaz y el código están en español; los nombres de campos previstos para persistencia se mantienen en inglés.

## Empezar

```bash
npm install
npm run dev
```

## Organización del código

- `src/paginas/`: vistas independientes de autenticación y de la aplicación.
- `src/componentes/`: piezas visuales reutilizables agrupadas por contexto.
- `src/servicios/`: lógica de acceso a datos y reglas de negocio, independiente de las páginas.
- `src/contexto/`: sesión y estado compartido.
- `src/datos/`: definiciones de navegación y datos estáticos compartidos.

## Acceso y registro

La aplicación usa Realtime Database con las credenciales de `.env.local`. El acceso consulta `Auth/login/{usuario}`; el registro escribe el perfil en `Auth/register/users/{usuario}` y la credencial bcrypt en `Auth/login/{usuario}`. El servicio asigna `rol: "client"` al crear una cuenta. Las cuentas existentes conservan su rol `admin` o `client` al iniciar sesión.

La configuración `.env.local` está excluida del control de versiones. Si se reemplaza, debe incluir las variables `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_DATABASE_URL`, `VITE_FIREBASE_PROJECT_ID` y `VITE_FIREBASE_APP_ID`; reinicia Vite después de cambiarla.

Para conocer las vistas implementadas, rutas de datos, reglas de negocio y trabajo pendiente, consulta [`CONTEXTO-PROYECTO.md`](./CONTEXTO-PROYECTO.md).
