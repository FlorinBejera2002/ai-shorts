import { notFound } from 'next/navigation'
import { GUIDE_IDS, isGuideId } from '@/content/guides'
import { guideMetadata } from '@/lib/page-metadata'
import { GuidePage } from '@/views/guide-page'

type Props = { params: Promise<{ guide: string }> }

export const dynamicParams = false

export function generateStaticParams() {
  return GUIDE_IDS.map((guide) => ({ guide }))
}

export async function generateMetadata({ params }: Props) {
  const { guide } = await params
  return isGuideId(guide) ? guideMetadata('en', guide) : {}
}

export default async function Page({ params }: Props) {
  const { guide } = await params
  if (!isGuideId(guide)) notFound()
  return <GuidePage locale="en" id={guide} />
}
