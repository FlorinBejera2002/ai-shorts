import ActivatePage from '@/app/[locale]/activate/page'
import CreatePage from '@/app/[locale]/dashboard/create/page'
import JobProgressPage from '@/app/[locale]/dashboard/jobs/[id]/page'
import EditPostPage from '@/app/[locale]/dashboard/publish/[id]/edit/page'
import PublishCommentsPage from '@/app/[locale]/dashboard/publish/comments/page'
import NewPostPage from '@/app/[locale]/dashboard/publish/new/page'
import DashboardPage from '@/app/[locale]/dashboard/page'
import ScriptGeneratorPage from '@/app/[locale]/dashboard/script-generator/page'
import FilmingDayPage from '@/app/[locale]/dashboard/script-generator/film/page'
import { StudioRoute } from './pages/studio-route'
import { StudioSessionRoute } from './pages/studio-session-route'
import BrandEditor from '@/components/dashboard/views/brand'
import BrandKitsPage from '@/components/dashboard/brand/kits/brand-kits-page'
import Billing from '@/components/dashboard/views/billing'
import { FeedbackPage } from '@/components/feedback/feedback-page'
import ForgotPasswordPage from '@/app/[locale]/forgot-password/page'
import LoginPage from '@/app/[locale]/login/page'
import RegisterPage from '@/app/[locale]/register/page'
import ResetPasswordPage from '@/app/[locale]/reset-password/page'
import { ThemeProvider } from '@/components/shared/theme-provider'
import { SwipeBackIndicator } from '@/components/shared/swipe-back-indicator'
import { Toaster } from '@/components/ui/toast'
import { NextIntlClientProvider } from 'next-intl'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import enMessages from '../messages/en.json'
import esMessages from '../messages/es.json'
import roMessages from '../messages/ro.json'
import {
  CalendarRoute,
  ClipsRoute,
  DashboardLayout,

  LegacyDashboardRedirect,
  PublishRoute,
  SettingsRoute
} from './pages/dashboard-pages'
import {
  DataDeletionRoute,
  HomeRoute,
  PricingRoute,
  PrivacyRoute,
  TermsRoute
} from './pages/public-pages'
import { QueryProvider } from './query/query-provider'
import { resolveSiteLocale, type SiteLocale } from '@/lib/site-config'
import { PublicSiteRoute } from './routing/public-site-route'
import { RouteEffects } from './routing/route-effects'
import { AdditionalLegalRoute } from './pages/additional-legal-route'
import { additionalLegalPaths } from './routing/legal-documents'

type AppLocale = SiteLocale

function messagesFor(locale: AppLocale) {
  if (locale === 'ro') return roMessages
  if (locale === 'es') return esMessages
  return enMessages
}

/** The first path segment selects the locale; unprefixed paths are English. */
function localeFromPathname(pathname: string): AppLocale {
  return resolveSiteLocale(pathname.split('/')[1])
}

function ApplicationRoutes({ locale }: { locale: AppLocale }) {
  const prefix = locale === 'en' ? '' : `/${locale}`
  const route = (pathname: string) => `${prefix}${pathname}` || '/'

  return (
    <Routes>
      <Route path="/studio-session" element={<StudioSessionRoute />} />
      {additionalLegalPaths.map((page) => (
        <Route key={page} path={route(`/${page}`)} element={<PublicSiteRoute><AdditionalLegalRoute page={page} /></PublicSiteRoute>} />
      ))}
      <Route path={route('/')} element={<PublicSiteRoute><HomeRoute /></PublicSiteRoute>} />
      <Route path={route('/pricing')} element={<PublicSiteRoute><PricingRoute /></PublicSiteRoute>} />
      <Route path={route('/privacy')} element={<PublicSiteRoute><PrivacyRoute /></PublicSiteRoute>} />
      <Route path={route('/terms')} element={<PublicSiteRoute><TermsRoute /></PublicSiteRoute>} />
      <Route path={route('/data-deletion')} element={<PublicSiteRoute><DataDeletionRoute /></PublicSiteRoute>} />
      <Route path={route('/login')} element={<LoginPage />} />
      <Route path={route('/register')} element={<RegisterPage />} />
      <Route path={route('/forgot-password')} element={<ForgotPasswordPage />} />
      <Route path={route('/reset-password')} element={<ResetPasswordPage />} />
      <Route path={route('/activate')} element={<ActivatePage />} />

      <Route path={route('/dashboard')} element={<DashboardLayout />}>
        <Route index={true} element={<DashboardPage />} />
        <Route path="clips" element={<ClipsRoute />} />
        <Route path="clips/:id" element={<StudioRoute />} />
        <Route path="clips/:id/edit" element={<StudioRoute />} />
        <Route path="history" element={<LegacyDashboardRedirect page="projectsLegacy" />} />
        <Route path="calendar" element={<CalendarRoute />} />
        <Route path="publish" element={<PublishRoute />} />
        <Route path="publish/comments" element={<PublishCommentsPage />} />
        <Route path="publish/new" element={<NewPostPage />} />
        <Route path="publish/:id/edit" element={<EditPostPage />} />
        <Route path="create" element={<CreatePage />} />
        <Route path="script-generator" element={<ScriptGeneratorPage />} />
        <Route path="script-generator/film" element={<FilmingDayPage />} />
        <Route path="studio" element={<StudioRoute />} />
        <Route path="settings" element={<SettingsRoute />} />
        <Route path="feedback" element={<FeedbackPage />} />
        <Route
          path="review"
          element={<LegacyDashboardRedirect page="review" />}
        />
        <Route
          path="analytics"
          element={<LegacyDashboardRedirect page="analytics" />}
        />
        <Route path="brand" element={<BrandKitsPage />} />
        <Route path="brand/:kitId" element={<BrandEditor />} />
        <Route path="billing" element={<Billing />} />
        <Route path="project" element={<LegacyDashboardRedirect page="projectsLegacy" />} />
        <Route path="jobs/:id" element={<JobProgressPage />} />
      </Route>

      <Route path="*" element={<Navigate replace={true} to={route('/')} />} />
    </Routes>
  )
}

function App() {
  const location = useLocation()
  const locale = localeFromPathname(location.pathname)
  const messages = messagesFor(locale)

  return (
    <ThemeProvider>
      <NextIntlClientProvider locale={locale} messages={messages}>
        <QueryProvider>
          <RouteEffects locale={locale} />
          <ApplicationRoutes locale={locale} />
          <Toaster />

          <SwipeBackIndicator />
        </QueryProvider>
      </NextIntlClientProvider>
    </ThemeProvider>
  )
}

export default App
