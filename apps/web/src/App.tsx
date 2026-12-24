import { Navigate, Route, Routes } from "react-router-dom";

import { AppProviders } from "./app/providers/AppProviders";
import { LoginPage } from "./features/auth/pages/LoginPage";
import { ChatPage } from "./features/chat/pages/ChatPage";
import { useAuthStore } from "./features/auth/auth.store";
import { RegisterPage } from "./features/chat/pages/RegisterPage";

function AppContent() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return (
    <Routes>
      <Route
        path="/"
        element={
          accessToken ? <ChatPage /> : <LoginPage />
        }
      />

      <Route
        path="/register"
        element={
          accessToken ? <Navigate to="/" replace /> : <RegisterPage />
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AppProviders>
      <AppContent />
    </AppProviders>
  );
}

export default App;