import { Suspense, useEffect } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router";
import SignInPage from "@/app/(auth)/sign-in/page";
import SignUpPage from "@/app/(auth)/sign-up/page";
import { AppFrame } from "@/components/dashboard/app-shell";
import { Dashboard } from "@/components/dashboard/dashboard";
import { Spinner } from "@/components/dashboard/primitives";
import { RemindersPage } from "@/components/reminders/reminders-page";
import { TransactionsPage } from "@/components/transactions/transactions-page";
import { APP_HOME } from "@/lib/site";
import { LOCAL_USER, useApp } from "./state";
import { ImportScreen } from "./screens/import";
import { BackButton } from "./screens/shell";
import { StorageScreen } from "./screens/storage";
import { UploadScreen } from "./screens/upload";
import { WelcomeScreen } from "./screens/welcome";

const Loading = () => (
  <div className="grid min-h-dvh place-items-center bg-(--p-bg)">
    <Spinner label="Loading paisa" />
  </div>
);

/** Sends people where they belong: choose storage first, then the copy/upload flows, then the app. */
function Start() {
  const { mode, token, pending } = useApp();
  if (pending === "import" && token) return <Navigate to="/import" replace />;
  if (pending === "upload" && token) return <Navigate to="/upload" replace />;
  if (mode === "local" || (mode === "remote" && token)) return <Navigate to={APP_HOME} replace />;
  return <Navigate to="/welcome" replace />;
}

/** The signed-in pages: paisa's header, dialogs and data, exactly as on the website. */
function AppLayout() {
  const { mode, token, user, pending } = useApp();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);
  if ((pending && token) || !(mode === "local" || (mode === "remote" && token))) return <Start />;
  return (
    <AppFrame user={mode === "local" ? LOCAL_USER : (user ?? { name: "You", email: "" })}>
      <Outlet />
    </AppFrame>
  );
}

/** Sign-in and sign-up reuse the website's pages; back returns to wherever the user came from. */
function AuthRoute({ children }: { children: React.ReactNode }) {
  const { mode, pending, token, update } = useApp();
  // Signed in (by these forms): move on.
  if (token && (pending || mode === "remote")) return <Start />;
  const back = mode === "local" ? "/storage" : "/welcome";
  return (
    <>
      {/* Leaving sign-in cancels the copy or upload it was started for. */}
      <BackButton to={back} onBack={() => update({ pending: null })} />
      {children}
    </>
  );
}

const Page = ({ children }: { children: React.ReactNode }) => (
  <Suspense
    fallback={
      <div className="grid place-items-center py-32">
        <Spinner />
      </div>
    }
  >
    {children}
  </Suspense>
);

export function App() {
  const { ready, hydrate } = useApp();
  const navigate = useNavigate();
  useEffect(() => {
    void hydrate();
  }, [hydrate]);
  useEffect(() => {
    // Native back button and app lifecycle; set up once the router exists.
    void import("./native").then((m) => m.setupNative(navigate));
  }, [navigate]);
  if (!ready) return <Loading />;
  return (
    <Routes>
      <Route path="/" element={<Start />} />
      <Route path="/welcome" element={<WelcomeScreen />} />
      <Route path="/sign-in" element={<AuthRoute><SignInPage /></AuthRoute>} />
      <Route path="/sign-up" element={<AuthRoute><SignUpPage /></AuthRoute>} />
      <Route path="/import" element={<ImportScreen />} />
      <Route path="/upload" element={<UploadScreen />} />
      <Route path="/storage" element={<StorageScreen />} />
      <Route element={<AppLayout />}>
        <Route path={APP_HOME} element={<Dashboard />} />
        <Route path="/transactions" element={<Page><TransactionsPage /></Page>} />
        <Route path="/reminders" element={<Page><RemindersPage /></Page>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
