// Root application component with player/admin layouts, protected routes, and lazy pages.
import { Suspense, lazy } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import AdminNav from "./components/AdminNav";
import ErrorBoundary from "./components/ErrorBoundary";
import Loader from "./components/Loader";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./components/ProtectedRoute";

const JoinPage = lazy(() => import("./pages/JoinPage"));
const LobbyPage = lazy(() => import("./pages/LobbyPage"));
const PlayPage = lazy(() => import("./pages/PlayPage"));
const HistoryPage = lazy(() => import("./pages/HistoryPage"));
const ReviewPage = lazy(() => import("./pages/ReviewPage"));
const LeaderboardPage = lazy(() => import("./pages/LeaderboardPage"));
const AdminLoginPage = lazy(() => import("./pages/AdminLoginPage"));
const AdminDashboardPage = lazy(() => import("./pages/AdminDashboardPage"));
const QuizFormPage = lazy(() => import("./pages/QuizFormPage"));
const HostPage = lazy(() => import("./pages/HostPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

// Shared layout shell for public and player pages.
function PlayerLayout() {
  return (
    <div className="app-shell">
      <Navbar />
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

// Shared layout shell for authenticated admin pages.
function AdminLayout() {
  return (
    <div className="app-shell">
      <AdminNav />
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}

// Defines all application routes inside Suspense with Loader fallback.
export default function App() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<Loader />}>
        <Routes>
          <Route element={<PlayerLayout />}>
            <Route path="/" element={<JoinPage />} />
            <Route path="/lobby" element={<LobbyPage />} />
            <Route path="/play" element={<PlayPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/history/:gameId" element={<ReviewPage />} />
            <Route path="/leaderboard" element={<LeaderboardPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          <Route element={<ProtectedRoute />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route path="/admin/quiz/new" element={<QuizFormPage />} />
              <Route path="/admin/quiz/:id" element={<QuizFormPage />} />
              <Route path="/admin/host/:id" element={<HostPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
