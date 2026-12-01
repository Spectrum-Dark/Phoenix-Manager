// Mantiene el nombre de usuario compatible con las cuentas ya guardadas.
export function limpiarUsuario(valor) {
  return valor.replace(/[^a-zA-Z0-9_.]/g, '').slice(0, 20)
}

// Valida el acceso con el usuario y la contraseña requeridos por el servicio.
export function validarAcceso(datos) {
  const errores = {}
  if (!datos.usuario.trim()) errores.usuario = 'Escribe tu nombre de usuario.'
  if (!datos.contrasena) errores.contrasena = 'Escribe tu contraseña.'
  if (new TextEncoder().encode(datos.contrasena).length > 72) errores.contrasena = 'La contraseña supera el límite permitido.'
  return errores
}

// Revisa los datos del registro antes de llamar al servicio de Realtime Database.
export function validarRegistro(datos) {
  const errores = {}
  const partesNombre = datos.nombre.trim().split(/\s+/).filter(Boolean)
  if (partesNombre.length < 2) errores.nombre = 'Escribe tu nombre y al menos un apellido.'
  if (!/^[a-zA-Z0-9_.]{4,20}$/.test(datos.usuario.trim())) errores.usuario = 'Usa entre 4 y 20 letras, números, puntos o guiones bajos.'
  if (datos.contrasena.length < 8) errores.contrasena = 'Usa al menos 8 caracteres.'
  else if (new TextEncoder().encode(datos.contrasena).length > 72) errores.contrasena = 'La contraseña supera el límite permitido.'
  if (datos.confirmarContrasena !== datos.contrasena) errores.confirmarContrasena = 'Las contraseñas no coinciden.'
  return errores
}

// Comprueba el cambio de contraseña antes de consultar o modificar Firebase.
export function validarCambioContrasena(datos) {
  const errores = {}
  const bytesActuales = new TextEncoder().encode(datos.contrasenaActual).length
  const bytesNuevos = new TextEncoder().encode(datos.nuevaContrasena).length
  if (!datos.contrasenaActual) errores.contrasenaActual = 'Escribe tu contraseña actual.'
  else if (bytesActuales > 72) errores.contrasenaActual = 'La contraseña supera el límite permitido.'
  if (!datos.nuevaContrasena) errores.nuevaContrasena = 'Escribe una nueva contraseña.'
  else if (datos.nuevaContrasena.length < 8) errores.nuevaContrasena = 'Usa al menos 8 caracteres.'
  else if (bytesNuevos > 72) errores.nuevaContrasena = 'La contraseña supera el límite permitido por el cifrado.'
  else if (datos.nuevaContrasena === datos.contrasenaActual) errores.nuevaContrasena = 'La nueva contraseña debe ser diferente a la actual.'
  if (!datos.confirmarContrasena) errores.confirmarContrasena = 'Confirma la nueva contraseña.'
  else if (datos.confirmarContrasena !== datos.nuevaContrasena) errores.confirmarContrasena = 'Las contraseñas no coinciden.'
  return errores
}
