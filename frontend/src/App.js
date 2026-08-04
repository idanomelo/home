import "@/App.css";
import { useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/context/AuthContext";
import { AdminConfirmProvider, useAdminConfirm } from "@/context/AdminConfirmContext";
import { setAdminConfirmationHandler } from "@/lib/api";
import { Toaster } from "@/components/ui/sonner";
import Login from "@/pages/Login";
import Layout from "@/components/Layout";
import { ProtectedRoute, AdminRoute } from "@/components/ProtectedRoute";
import Dashboard from "@/pages/Dashboard";
import Clientes from "@/pages/Clientes";
import Orcamentos from "@/pages/Orcamentos";
import Pedidos from "@/pages/Pedidos";
import Producao from "@/pages/Producao";
import Estoque from "@/pages/Estoque";
import Financeiro from "@/pages/Financeiro";
import Relatorios from "@/pages/Relatorios";
import Usuarios from "@/pages/Usuarios";
import Auditoria from "@/pages/Auditoria";
import PrintOS from "@/pages/PrintOS";
import PaymentSuccess, { PaymentCancel } from "@/pages/Payment";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";

function ApiInterceptorBridge() {
  const { request } = useAdminConfirm();
  useEffect(() => { setAdminConfirmationHandler(request); }, [request]);
  return null;
}

function App() {
  return (
    <div className="App">
      <AuthProvider>
        <AdminConfirmProvider>
          <ApiInterceptorBridge />
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/os/:pedidoId/imprimir" element={<ProtectedRoute><PrintOS /></ProtectedRoute>} />
              <Route path="/payment/success" element={<PaymentSuccess />} />
              <Route path="/payment/cancel" element={<PaymentCancel />} />
              <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
                <Route index element={<Dashboard />} />
                <Route path="/clientes" element={<Clientes />} />
                <Route path="/orcamentos" element={<Orcamentos />} />
                <Route path="/pedidos" element={<Pedidos />} />
                <Route path="/producao" element={<Producao />} />
                <Route path="/estoque" element={<Estoque />} />
                <Route path="/financeiro" element={<AdminRoute><Financeiro /></AdminRoute>} />
                <Route path="/relatorios" element={<AdminRoute><Relatorios /></AdminRoute>} />
                <Route path="/usuarios" element={<AdminRoute><Usuarios /></AdminRoute>} />
                <Route path="/auditoria" element={<AdminRoute><Auditoria /></AdminRoute>} />
              </Route>
            </Routes>
          </BrowserRouter>
          <Toaster position="top-right" richColors />
        </AdminConfirmProvider>
      </AuthProvider>
    </div>
  );
}

export default App;
