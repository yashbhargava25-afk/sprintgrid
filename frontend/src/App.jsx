import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { SocketProvider } from "./context/SocketContext";
import { NotificationProvider } from "./context/NotificationContext";
import ProtectedRoute from "./components/common/ProtectedRoute";
import LoginPage from "./pages/auth/LoginPage";
import SignUpPage from "./pages/auth/SignUpPage";
import BoardPage from "./pages/board/BoardPage";
import ExecutiveDashboardPage from "./pages/analytics/ExecutiveDashboardPage";
import AuditLogPage from "./pages/workspace/AuditLogPage";
import MembersRolesPage from "./pages/workspace/MembersRolesPage";

function App() {
  return (
    <AuthProvider>
      <WorkspaceProvider>
        <SocketProvider>
          <NotificationProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignUpPage />} />

                <Route element={<ProtectedRoute />}>
                  <Route path="/board" element={<BoardPage />} />
                  <Route path="/analytics" element={<ExecutiveDashboardPage />} />
                  <Route path="/activity" element={<AuditLogPage />} />
                  <Route path="/members" element={<MembersRolesPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/board" replace />} />
              </Routes>
            </BrowserRouter>
            <Toaster toastOptions={{ style: { fontSize: "13px" } }} />
          </NotificationProvider>
        </SocketProvider>
      </WorkspaceProvider>
    </AuthProvider>
  );
}

export default App;
