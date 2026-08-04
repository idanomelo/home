import { createContext, useContext, useState, useCallback, useEffect } from "react";
import api from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const CONF_KEY = "idgraph_admin_confirmation";
const CONF_EXP_KEY = "idgraph_admin_confirmation_exp";
const AdminConfirmContext = createContext(null);

function readExpiresAt() {
  const v = localStorage.getItem(CONF_EXP_KEY);
  if (!v) return 0;
  const n = parseInt(v, 10);
  return isNaN(n) ? 0 : n;
}

export function AdminConfirmProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(null);
  const [expiresAt, setExpiresAt] = useState(readExpiresAt());
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (expiresAt && expiresAt <= Date.now()) {
      localStorage.removeItem(CONF_KEY);
      localStorage.removeItem(CONF_EXP_KEY);
      setExpiresAt(0);
    }
  }, [now, expiresAt]);

  const secondsLeft = expiresAt > now ? Math.floor((expiresAt - now) / 1000) : 0;
  const active = secondsLeft > 0;

  const request = useCallback(() => {
    return new Promise((resolve, reject) => {
      setPending({ resolve, reject });
      setPassword("");
      setOpen(true);
    });
  }, []);

  const confirm = async () => {
    if (!password) return toast.error("Digite a senha do administrador");
    setLoading(true);
    try {
      const { data } = await api.post("/auth/verify-admin", { password });
      const exp = Date.now() + (data.expires_in || 900) * 1000;
      localStorage.setItem(CONF_KEY, data.confirmation_token);
      localStorage.setItem(CONF_EXP_KEY, String(exp));
      setExpiresAt(exp);
      toast.success("Confirmação concedida por 15 minutos");
      setOpen(false);
      pending?.resolve(data.confirmation_token);
      setPending(null);
    } catch (e) {
      const status = e.response?.status;
      if (status === 423) {
        toast.error(e.response?.data?.detail || "Conta bloqueada");
      } else {
        toast.error(e.response?.data?.detail || "Senha incorreta");
      }
    } finally {
      setLoading(false);
    }
  };

  const cancel = () => {
    setOpen(false);
    pending?.reject(new Error("cancelled"));
    setPending(null);
  };

  const revoke = () => {
    localStorage.removeItem(CONF_KEY);
    localStorage.removeItem(CONF_EXP_KEY);
    setExpiresAt(0);
    toast.success("Sessão de administrador encerrada");
  };

  const value = { request, active, secondsLeft, revoke };

  return (
    <AdminConfirmContext.Provider value={value}>
      {children}
      <Dialog open={open} onOpenChange={(v) => { if (!v) cancel(); }}>
        <DialogContent data-testid="admin-confirm-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck size={20} className="text-[#E00073]" />
              Confirmação do administrador
            </DialogTitle>
            <DialogDescription>
              Esta operação exige a senha do administrador. Após 5 tentativas erradas em 15 minutos, sua conta será bloqueada.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label>Senha do administrador</Label>
            <Input
              data-testid="admin-confirm-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && confirm()}
              autoFocus
            />
          </div>
          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={cancel}>Cancelar</Button>
            <Button
              data-testid="admin-confirm-submit"
              onClick={confirm}
              disabled={loading}
              className="bg-zinc-950 hover:bg-zinc-800 rounded-full"
            >
              {loading ? "Verificando..." : "Confirmar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </AdminConfirmContext.Provider>
  );
}

export const useAdminConfirm = () => useContext(AdminConfirmContext);
