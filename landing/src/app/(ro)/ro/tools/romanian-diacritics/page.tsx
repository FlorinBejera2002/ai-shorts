import { diacriticsToolMetadata } from '@/lib/page-metadata'
import { DiacriticsToolPage } from '@/views/diacritics-tool-page'

export const metadata = diacriticsToolMetadata('ro')

export default function Page() {
  return <DiacriticsToolPage locale="ro" />
}
