import { useQueryClient } from "@tanstack/react-query";
import { Suspense, useEffect, useState } from "react";
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from "react-router";
import { AppFrame } from "@/components/dashboard/app-shell";
import { Dashboard } from "@/components/dashboard/dashboard";
import { Spinner } from "@/components/dashboard/primitives";
import { RemindersPage } from "@/components/reminders/reminders-page";
import { TransactionsPage } from "@/components/transactions/transactions-page";
import { APP_HOME } from "@/lib/site";
import { LOCAL_USER, useApp } from "./state";
import { ContactScreen } from "./screens/contact";
import { FirstBudgetScreen } from "./screens/first-budget";
import { HelpScreen } from "./screens/help";
import { ImportScreen } from "./screens/import";
import { LeaveSheet } from "./screens/leave";
import { SignInScreen, SignUpScreen } from "./screens/auth";
import { StorageScreen } from "./screens/storage";
import { UploadScreen } from "./screens/upload";
import { WelcomeScreen } from "./screens/welcome";
import { PullToRefresh } from "./pull-to-refresh";
import { preloadApp } from "./preload";
import { LaunchSplash } from "./splash";
import { AppUpdates } from "./updates";
import { TabBar } from "./tab-bar";
import { WidgetSync } from "./widget";
import { LockGate } from "./lock";
import { NotificationsPage } from "./notifications/inbox";
import { NotificationSync } from "./notifications/sync";
import { SettingsScreen } from "./screens/settings";
import { useUnread } from "./settings-store";

const Loading = () => (
  <div className="grid min-h-dvh place-items-center bg-(--p-bg)">
    <Spinner label="Loading paisa" />
  </div>
);

/** Sends people where they belong: the intro first, then the copy/upload flows, then the app. */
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
  const unread = useUnread();
  const { hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [hash]);
  if ((pending && token) || !(mode === "local" || (mode === "remote" && token))) return <Start />;
  return (
    <>
      <PullToRefresh local={mode === "local"}>
        <AppFrame user={mode === "local" ? LOCAL_USER : (user ?? { name: "You", email: "" })}>
          <Outlet />
          <WidgetSync />
          <NotificationSync />
        </AppFrame>
      </PullToRefresh>
      {/* Outside the page, so it stays put while the page is pulled down. */}
      <TabBar unread={unread} />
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
  const queryClient = useQueryClient();
  const [preloaded, setPreloaded] = useState(false);
  useEffect(() => {
    // Behind the launch animation: find out where the data lives, then load it.
    void hydrate()
      .then(() => preloadApp(queryClient))
      .finally(() => setPreloaded(true));
  }, [hydrate, queryClient]);
  useEffect(() => {
    // Native back button and app lifecycle; set up once the router exists.
    void import("./native").then((m) => m.setupNative(navigate));
  }, [navigate]);
  return (
    <>
      {ready ? <Screens /> : <Loading />}
      {/* Plays once over whatever is loading underneath, then fades out onto the loaded page. */}
      <LaunchSplash ready={preloaded} />
      {/* Live updates and Play's update prompt, checked once a day. */}
      <AppUpdates />
    </>
  );
}

function Screens() {
  return (
    <LockGate>
    <Routes>
      <Route path="/" element={<Start />} />
      <Route path="/welcome" element={<WelcomeScreen />} />
      <Route path="/sign-in" element={<SignInScreen />} />
      <Route path="/sign-up" element={<SignUpScreen />} />
      <Route path="/import" element={<ImportScreen />} />
      <Route path="/upload" element={<UploadScreen />} />
      <Route path="/storage" element={<StorageScreen />} />
      <Route path="/settings" element={<SettingsScreen />} />
      <Route path="/contact" element={<ContactScreen />} />
      <Route path="/help" element={<HelpScreen />} />
      <Route path="/first-budget" element={<FirstBudgetScreen />} />
      <Route element={<AppLayout />}>
        <Route path={APP_HOME} element={<Dashboard />} />
        <Route path="/transactions" element={<Page><TransactionsPage /></Page>} />
        <Route path="/reminders" element={<Page><RemindersPage /></Page>} />
        <Route path="/notifications" element={<NotificationsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {/* Asked by "Sign out" in the avatar menu and Storage & backup. */}
    <LeaveSheet />
    </LockGate>
  );
}
