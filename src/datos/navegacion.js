import { ArrowDownLeft, CircleDollarSign, ClipboardList, Gamepad2, History, LayoutDashboard, LifeBuoy, UsersRound, FlaskConical } from 'lucide-react'

// Definición única de navegación que puede crecer con futuras vistas del negocio.
export const navegacion = [
  { etiqueta: 'Dashboard', ruta: '/app', icono: LayoutDashboard, fin: true },
  { etiqueta: 'Clientes', ruta: '/app/clientes', icono: UsersRound },
  { etiqueta: 'Juegos', ruta: '/app/juegos', icono: Gamepad2 },
  { etiqueta: 'Solicitudes', ruta: '/app/solicitudes', icono: ClipboardList },
  { etiqueta: 'Movimientos', ruta: '/app/movimientos', icono: History },
  { etiqueta: 'Testing', ruta: '/app/testing', icono: FlaskConical, soloAdmin: true },
  { etiqueta: 'Soporte', ruta: '/app/soporte', icono: LifeBuoy, soloCliente: true },
]

// Datos demostrativos para poblar el panel antes de conectar la base Firebase.
export const solicitudesDemo = [
  { iniciales: 'MR', nombre: 'María Rodríguez', servicio: 'Free Fire · 520 diamantes', fecha: 'Hoy, 10:42 a. m.', monto: 'C$ 185.00', estado: 'Pendiente', tono: 'violet' },
  { iniciales: 'JL', nombre: 'José López', servicio: 'Roblox · 800 Robux', fecha: 'Hoy, 10:18 a. m.', monto: 'C$ 320.00', estado: 'Completada', tono: 'blue' },
  { iniciales: 'AS', nombre: 'Ana Sánchez', servicio: 'Blood Strike · 300 Gold', fecha: 'Hoy, 9:56 a. m.', monto: 'C$ 145.00', estado: 'En proceso', tono: 'orange' },
  { iniciales: 'DG', nombre: 'Diego García', servicio: 'Free Fire · 100 diamantes', fecha: 'Ayer, 4:32 p. m.', monto: 'C$ 42.00', estado: 'Completada', tono: 'green' },
]

// Métricas iniciales ilustrativas; el servicio de datos las reemplazará después.
export const metricasDemo = [
  { titulo: 'Ventas del mes', valor: 'C$ 28,450', cambio: '+12.8%', icono: CircleDollarSign, tono: 'lime', pie: 'vs. mes anterior' },
  { titulo: 'Solicitudes', valor: '184', cambio: '+8.2%', icono: ClipboardList, tono: 'blue', pie: 'este mes' },
  { titulo: 'Clientes activos', valor: '96', cambio: '+4.5%', icono: UsersRound, tono: 'purple', pie: 'en total' },
  { titulo: 'Por completar', valor: '08', cambio: '', icono: ArrowDownLeft, tono: 'amber', pie: 'requieren atención' },
]
