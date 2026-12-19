import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { rastrear, RUTAS_PUBLICAS } from '@/lib/metaPixel'

/** PageView en cada cambio de ruta, solo en las paginas publicas (nunca dentro del sistema). */
export function useMetaPageView() {
  const { pathname } = useLocation()
  useEffect(() => {
    if (RUTAS_PUBLICAS.includes(pathname)) rastrear('PageView')
  }, [pathname])
}
