import { trpc } from "@/lib/trpc";
import { COOKIE_NAME, UNAUTHED_ERR_MSG } from '@shared/const';
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { httpBatchLink, TRPCClientError } from "@trpc/client";
import { createRoot } from "react-dom/client";
import superjson from "superjson";
import App from "./App";
import { startLogin } from "./const";
import { isNativeApp } from "@/lib/nativeApp";
import { applyHighContrast, loadHighContrast } from "@/lib/highContrast";
import "./index.css";

// تطبيق وضع التباين المرتفع المحفوظ قبل أول رسم حتى لا تومض الشاشة
applyHighContrast(loadHighContrast());

const queryClient = new QueryClient();

const redirectToLoginIfUnauthorized = (error: unknown) => {
  try {
    if (!(error instanceof TRPCClientError)) return;
    if (typeof window === "undefined") return;

    const isUnauthorized = error.message === UNAUTHED_ERR_MSG;

    if (!isUnauthorized) return;

    // محمي بـ try/catch: أي خطأ هنا (مثل بوابة OAuth غير المضبوطة) لا يجوز أن
    // يصل إلى وعد العملية الأصلي ويغطي رسالة الخطأ الحقيقية على الشاشة.
    startLogin();
  } catch {
    // لا شيء: يبقى الخطأ الأصلي هو ما يراه المستخدم.
  }
};

queryClient.getQueryCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.query.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Query Error]", error);
  }
});

queryClient.getMutationCache().subscribe(event => {
  if (event.type === "updated" && event.action.type === "error") {
    const error = event.mutation.state.error;
    redirectToLoginIfUnauthorized(error);
    console.error("[API Mutation Error]", error);
  }
});

function getTrpcBaseUrl(): string {
  // In development mode (Vite dev server), use relative path to allow Vite proxying
  if (import.meta.env.DEV) {
    return "/api/trpc";
  }

  // In Capacitor APK / mobile WebView or standalone local file
  if (isNativeApp()) {
    const remoteUrl = import.meta.env.VITE_API_URL || "https://production-v2-0-0.onrender.com";
    return `${remoteUrl.replace(/\/$/, "")}/api/trpc`;
  }

  return "/api/trpc";
}

const trpcClient = trpc.createClient({
  links: [
    httpBatchLink({
      url: getTrpcBaseUrl(),
      transformer: superjson,
      // Inside the Android app, GET requests are routed by Capacitor through a
      // WebView proxy that does not reliably forward our auth headers, so every
      // request (queries included) is sent as POST through the native HTTP layer.
      ...(isNativeApp() ? { methodOverride: "POST" as const } : {}),
      headers() {
        const headers: Record<string, string> = {};

        // 1. Developer session token (for mobile APK & cross-origin WebView)
        try {
          const devToken = localStorage.getItem("clothing_ad_developer_token");
          if (devToken) {
            headers["x-developer-session"] = devToken;
          }
        } catch {}

        // 2. User session token (saved permanently in localStorage across app restarts)
        try {
          const userToken = localStorage.getItem("clothing_ad_user_token");
          if (userToken) {
            headers["Authorization"] = `Bearer ${userToken}`;
            return headers;
          }

          const raw = sessionStorage.getItem("manus-cookie");
          if (raw) {
            const prefix = `${COOKIE_NAME}=`;
            const pair = raw.split(";").find(s => s.trim().startsWith(prefix));
            const token = pair?.trim().slice(prefix.length);
            if (token) {
              headers["Authorization"] = `Bearer ${token}`;
              return headers;
            }
          }
        } catch {}

        return headers;
      },
      fetch(input, init) {
        return globalThis.fetch(input, {
          ...(init ?? {}),
          credentials: "include",
        });
      },
    }),
  ],
});

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </trpc.Provider>
);
