import { Navigate, Outlet, Route, Routes } from "react-router";
import Navbar from "./components/NavBar.jsx";
import OwnerRoute from "./components/OwnerRoute.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import ProtectedRouteAdmin from "./components/ProtectedRouteAdmin.jsx";
import CollectionPage from "./pages/CollectionPage.jsx";
import CreateCollectionPage from "./pages/CreateCollectionPage.jsx";
import CreateSetPage from "./pages/CreateSetPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import LandingPage from "./pages/LandingPage.jsx";
// import LoginPage from "./pages/LoginPage.jsx";
import ContentPage from "./pages/owner/ContentPage.jsx";
import LogsPage from "./pages/owner/LogsPage.jsx";
import OverviewPage from "./pages/owner/OverviewPage.jsx";
import OwnerLayout from "./pages/owner/OwnerLayout.jsx";
import SystemPage from "./pages/owner/SystemPage.jsx";
import UserDetailPage from "./pages/owner/UserDetailPage.jsx";
import UsersPage from "./pages/owner/UsersPage.jsx";
import PracticePage from "./pages/PracticePage.jsx";
import UpdateSetPage from "./pages/UpdateSetPage.jsx";

function Layout() {
  return (
    <>
      <Navbar />
      <main className="pt-24">
        <div className="max-w-6xl mx-auto px-6 lg:px-10 pb-20">
          <Outlet />
        </div>
      </main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/landing" element={<LandingPage />} />
      {/* <Route path="/login" element={<LoginPage />} /> */}
      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route index element={<HomePage />} />
        <Route
          path="collections/new"
          element={
            <ProtectedRouteAdmin>
              <CreateCollectionPage />
            </ProtectedRouteAdmin>
          }
        />
        <Route
          path="collections/:id"
          element={
            <ProtectedRouteAdmin>
              <CollectionPage />
            </ProtectedRouteAdmin>
          }
        />
        <Route
          path="collections/:id/sets/new"
          element={
            <ProtectedRouteAdmin>
              <CreateSetPage />
            </ProtectedRouteAdmin>
          }
        />
        <Route
          path="set/edit/:id"
          element={
            <ProtectedRouteAdmin>
              <UpdateSetPage />
            </ProtectedRouteAdmin>
          }
        />
        <Route path="practice/:id" element={<PracticePage />} />
        <Route path="practice" element={<PracticePage />} />
        <Route path="landing" element={<LandingPage />} />
        <Route
          path="owner"
          element={
            <OwnerRoute>
              <OwnerLayout />
            </OwnerRoute>
          }
        >
          <Route index element={<OverviewPage />} />
          <Route path="users" element={<UsersPage />} />
          <Route path="users/:id" element={<UserDetailPage />} />
          <Route path="content" element={<ContentPage />} />
          <Route path="logs" element={<LogsPage />} />
          <Route path="system" element={<SystemPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
