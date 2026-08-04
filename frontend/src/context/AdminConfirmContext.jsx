import { createContext, useContext, useState, useCallback } from "react";
import api from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const CONF_KEY = "idgraph_admin_confirmation";
const AdminConfirmContext = createContext(null);

export function AdminConfirmProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [pending, setPending] = useState(null); // { resolve, reject }

  const clearToken = useCallback(() => localStorage.removeItem(CONF_KEY), []);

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
      localStorage.setItem(CONF_KEY, data.confirmation_token);
      toast.success("Confirmação de administrador concedida por 15 min");
      setOpen(false);
      pending?.resolve(data.confirmation_token);
      setPending(null);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Senha incorreta");
      pending?.reject(e);
    } finally {
      setLoading(false);
    }
  };

  const cancel = () => {
    setOpen(false);
    pending?.reject(new Error("cancelled"));
    setPending(null);
  };

  return (
    <AdminConfirmContext.Provider value={{ request, clearToken }}>
      {children}
      <Dialog open={open} onOpenChange={(v) => { if (!v) cancel(); }}>
        <DialogContent data-testid="admin-confirm-dialog">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck size={20} className="text-[#E00073]" />
              Confirmação do administrador
            </DialogTitle>
            <DialogDescription>
              Esta operação exige a senha do administrador para prosseguir. A confirmação será válida por 15 minutos.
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
export const CONFIRMATION_KEY = CONF_KEY;
