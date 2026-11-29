// Recompensas del pase de nivel de Free Fire.
export const NIVELES_PASE_FREE_FIRE = [
  { nivel: 6, diamantes: 120, costoCordobas: 11, precioCordobas: 17.68 },
  { nivel: 8, diamantes: 200, costoCordobas: 18, precioCordobas: 28.93 },
  { nivel: 15, diamantes: 200, costoCordobas: 18, precioCordobas: 28.93 },
  { nivel: 20, diamantes: 200, costoCordobas: 18, precioCordobas: 28.93 },
  { nivel: 25, diamantes: 200, costoCordobas: 18, precioCordobas: 28.93 },
  { nivel: 30, diamantes: 350, costoCordobas: 29, precioCordobas: 46.60 },
]

export function resumirPaseFreeFire(niveles = []) {
  const elegidos = NIVELES_PASE_FREE_FIRE.filter((item) => niveles.includes(item.nivel))
  return {
    niveles: elegidos.map((item) => item.nivel),
    diamantes: elegidos.reduce((total, item) => total + item.diamantes, 0),
    costoCordobas: Number(elegidos.reduce((total, item) => total + item.costoCordobas, 0).toFixed(2)),
    precioCordobas: Number(elegidos.reduce((total, item) => total + item.precioCordobas, 0).toFixed(2)),
  }
}
