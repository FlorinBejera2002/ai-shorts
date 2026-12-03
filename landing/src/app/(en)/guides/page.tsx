import { guidesIndexMetadata } from '@/lib/page-metadata'
import { GuidesIndexPage } from '@/views/guides-index-page'

export const metadata = guidesIndexMetadata('en')

export default function Page() {
  return <GuidesIndexPage locale="en" />
}
