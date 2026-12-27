/** The Spanish counterpart of lib/seo/offer-copy.ts: what is free and what costs money. Prices are charged in US dollars. */
import { FREE_CLEAN_EXPORTS_PER_MONTH, PRICE, PROJECT_PASS_DAYS } from '@/lib/billing/offer'

const dollars = (price: string) => `${price.slice(1).replace('.', ',')}\u00a0USD`
const N = FREE_CLEAN_EXPORTS_PER_MONTH

export const PASS_PRICE = dollars(PRICE.projectPass)
export const PRO_PRICE = dollars(PRICE.pro)

export const FREE_TIER =
  `Animar es gratis y no necesitas cuenta. Una cuenta gratuita añade ${N} exportaciones al mes sin marca de agua en cualquier formato: GIF, WebM, Lottie, CSS o SVG animado. Sin cuenta puedes exportar GIF y WebM con una pequeña marca de agua de Reframe.`

export const PAID_OPTIONS =
  `Si necesitas más, un Project Pass de ${PASS_PRICE} da exportaciones ilimitadas de un diseño durante ${PROJECT_PASS_DAYS} días, y Pro, por ${PRO_PRICE} al mes, cubre todo lo que hagas.`

export const IS_IT_FREE = `${FREE_TIER} ${PAID_OPTIONS}`

export const FREE_CELL = `${N} exportaciones al mes con una cuenta gratuita; ilimitadas con Project Pass o Pro`

export const COMMERCIAL_USE =
  'Sí. Conservas todos los derechos sobre los SVG que subes y las animaciones que creas, así que puedes usarlas en trabajos comerciales, proyectos para clientes y productos que vendas, siempre que tengas los derechos del SVG original. Reframe no reclama la propiedad ni pide que lo menciones.'
