import { useState } from "react";
import api from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function MyAccountDialog({ open, onOpenChange, user }) {
  const [cur, setCur] = useState("");
  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [loading, setLoading] = useState(false);

  const reset = () => { setCur(""); setPw1(""); setPw2(""); };

  const submit = async () => {
    if (pw1.length < 4) return toast.error("Nova senha muito curta");
    if (pw1 !== pw2) return toast.error("As senhas não coincidem");
    setLoading(true);
    try {
      await api.put("/auth/password", { current_password: cur, new_password: pw1 });
      toast.success("Senha alterada com sucesso");
      onOpenChange(false); reset();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro ao alterar senha");
    } finally { setLoading(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { onOpenChange(v); if (!v) reset(); }}>
      <DialogContent data-testid="my-account-dialog">
        <DialogHeader>
          <DialogTitle>Minha conta</DialogTitle>
          <DialogDescription>{user?.name} — {user?.email}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Senha atual</Label>
            <Input data-testid="current-password-input" type="password" value={cur} onChange={(e) => setCur(e.target.value)} />
          </div>
          <div>
            <Label>Nova senha</Label>
            <Input data-testid="new-password-input" type="password" value={pw1} onChange={(e) => setPw1(e.target.value)} />
          </div>
          <div>
            <Label>Confirmar nova senha</Label>
            <Input data-testid="confirm-password-input" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
          </div>
        </div>
        <Button data-testid="save-my-password-btn" onClick={submit} disabled={loading} className="w-full bg-zinc-950 hover:bg-zinc-800 rounded-full">
          {loading ? "Salvando..." : "Alterar senha"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
