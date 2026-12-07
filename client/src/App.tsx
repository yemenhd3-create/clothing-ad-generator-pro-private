import NotFound from "@/pages/NotFound";
import React, { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";

const CanvasVisualCheck = lazy(() => import('./components/CanvasVisualCheck'));
const DeveloperConfirmVisualCheck = lazy(() => import('./components/DeveloperConfirmVisualCheck'));
const LoginGateToggleVisualCheck = lazy(() => import('./components/LoginGateToggleVisualCheck'));
const QuickCopyVisualCheck = lazy(() => import('./components/QuickCopyVisualCheck'));
const MarketingToolVisualCheck = lazy(() => import('./components/MarketingToolVisualCheck'));
const HighContrastVisualCheck = lazy(() => import('./components/HighContrastVisualCheck'));
const DataPrivacyVisualCheck = lazy(() => import('./components/DataPrivacyVisualCheck'));
const ImageQualityVisualCheck = lazy(() => import('./components/ImageQualityVisualCheck'));
const CropSuggestionVisualCheck = lazy(() => import('./components/CropSuggestionVisualCheck'));
const ImageEnhanceVisualCheck = lazy(() => import('./components/ImageEnhanceVisualCheck'));
const OverlayUndoVisualCheck = lazy(() => import('./components/OverlayUndoVisualCheck'));
const AdDetailsFormVisualCheck = lazy(() => import('./components/AdDetailsFormVisualCheck'));
const StudioSheetVisualCheck = lazy(() => import('./components/StudioSheetVisualCheck'));
const StoreNavVisualCheck = lazy(() => import('./components/StoreNavVisualCheck'));
const StoreFullVisualCheck = lazy(() => import('./components/StoreFullVisualCheck'));
const EnhanceToastVisualCheck = lazy(() => import('./components/EnhanceToastVisualCheck'));
const SharePanelVisualCheck = lazy(() => import('./components/SharePanelVisualCheck'));
const PersonalAccessGate = lazy(() => import('./components/PersonalAccessGate'));
const AuthenticatedApplication = lazy(() => import('./components/AuthenticatedApplication'));
const DeviceCompatibilityCheck = lazy(() => import('./pages/DeviceCompatibilityCheck'));
const LocalBackgroundVisualCheck = lazy(() => import('./components/LocalBackgroundVisualCheck'));
const ArtworkEditorVisualCheck = lazy(() => import('./components/ArtworkEditorVisualCheck'));
const BatchVisualCheck = lazy(() => import('./components/BatchVisualCheck'));
const DeveloperWorkspace = lazy(() => import('./components/DeveloperWorkspace'));
const VoiceChat = lazy(() => import('./pages/VoiceChat'));
const StartScreen = lazy(() => import('./components/StartScreen'));
const VoiceChatVisualCheck = lazy(() => import('./components/VoiceChatVisualCheck'));
const VoiceAdKeyVisualCheck = lazy(() => import('./components/VoiceAdKeyVisualCheck'));

function Router() {
  return (
    <Switch>
      <Route path={"/"} component={StartScreenHome} />
      <Route path={"/studio"} component={PersonalHome} />
      <Route path={"/device-check"} component={DeviceCheckHome} />
      <Route path={"/voice"} component={VoiceHome} />
      <Route path={"/404"} component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function StartScreenHome() {
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('start-screen-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة البداية…" />}><StartScreen /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('voice-chat-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة المحادثة…" />}><VoiceChatVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('voice-ad-key-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة المفتاح…" />}><VoiceAdKeyVisualCheck /></Suspense>;
  }
  return (
    <Suspense fallback={<LoadingScreen text="جارٍ فتح مساحتك الشخصية…" />}>
      <PersonalAccessGate>
        <Suspense fallback={<LoadingScreen text="جارٍ فتح شاشة البداية…" />}>
          <StartScreen />
        </Suspense>
      </PersonalAccessGate>
    </Suspense>
  );
}

function PersonalHome() {
  if (new URLSearchParams(window.location.search).get('developer') === '1') {
    return <Suspense fallback={<LoadingScreen text="جارٍ فتح لوحة المطور…" />}><DeveloperWorkspace onBack={() => { window.location.href = '/'; }} /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('developer-confirm-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة التأكيد…" />}><DeveloperConfirmVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('login-gate-toggle-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة المفتاح…" />}><LoginGateToggleVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('quick-copy-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة النص السريع…" />}><QuickCopyVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('marketing-tool-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة أداة النص…" />}><MarketingToolVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('high-contrast-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة التباين…" />}><HighContrastVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('data-privacy-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة البيانات…" />}><DataPrivacyVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('overlay-undo-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة التراجع…" />}><OverlayUndoVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('image-enhance-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة التحسين…" />}><ImageEnhanceVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('crop-suggestion-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة القص…" />}><CropSuggestionVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('image-quality-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة الفحص…" />}><ImageQualityVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('store-nav-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة التطبيق…" />}><StoreNavVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('store-full-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة التطبيق…" />}><StoreFullVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('enhance-toast-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة التطبيق…" />}><EnhanceToastVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('studio-sheet-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة أدوات التعديل…" />}><StudioSheetVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('ad-details-form-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة النموذج…" />}><AdDetailsFormVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('share-panel-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة النتيجة…" />}><SharePanelVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('canvas-visual-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز معاينة القالب…" />}><CanvasVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('device-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ فتح فحص توافق الهاتف…" />}><DeviceCompatibilityCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('local-background-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز فحص الإزالة المحلية…" />}><LocalBackgroundVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('artwork-editor-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز محرر الطبقات…" />}><ArtworkEditorVisualCheck /></Suspense>;
  }
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).has('batch-visual-check')) {
    return <Suspense fallback={<LoadingScreen text="جارٍ تجهيز مساحة الدفعة…" />}><BatchVisualCheck /></Suspense>;
  }
  return <ProjectAccessGate />;
}

function ProjectAccessGate() {
  return (
    <Suspense fallback={<LoadingScreen text="جارٍ فتح مساحتك الشخصية…" />}>
      <PersonalAccessGate>
        <Suspense fallback={<LoadingScreen text="جارٍ تجهيز مولد الإعلانات…" />}>
          <AuthenticatedApplication />
        </Suspense>
      </PersonalAccessGate>
    </Suspense>
  );
}

function VoiceHome() {
  return (
    <Suspense fallback={<LoadingScreen text="جارٍ فتح النسخة الصوتية…" />}>
      <PersonalAccessGate>
        <VoiceChat />
      </PersonalAccessGate>
    </Suspense>
  );
}

function DeviceCheckHome() {
  return <Suspense fallback={<LoadingScreen text="جارٍ فتح فحص توافق الهاتف…" />}><PersonalAccessGate><DeviceCompatibilityCheck /></PersonalAccessGate></Suspense>;
}

function LoadingScreen({ text }: { text: string }) {
  return <main className="flex min-h-screen items-center justify-center bg-[#fffdf6] p-6" dir="rtl"><section className="rounded-3xl bg-white px-7 py-6 text-center shadow-[0_12px_32px_rgba(37,35,95,0.08)]"><span className="mx-auto block h-7 w-7 animate-spin rounded-full border-[3px] border-primary/20 border-t-primary" /><p className="mt-3 text-sm font-bold text-primary">{text}</p></section></main>;
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider
        defaultTheme="light"
        switchable
      >
        <Router />
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;
