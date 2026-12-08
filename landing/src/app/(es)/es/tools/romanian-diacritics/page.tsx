import { diacriticsToolMetadata } from '@/lib/page-metadata'
import { DiacriticsToolPage } from '@/views/diacritics-tool-page'

export const metadata = diacriticsToolMetadata('es')

export default function Page() {
  return <DiacriticsToolPage locale="es" />
}
