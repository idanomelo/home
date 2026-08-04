import { useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle2 } from "lucide-react";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const navigate = useNavigate();
  const [pw1, setPw1] = useState("");
  const [pw2, setPw2] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (pw1.length < 4) return toast.error("Senha muito curta");
    if (pw1 !== pw2) return toast.error("Senhas não coincidem");
    if (!token) return toast.error("Token ausente");
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, new_password: pw1 });
      setDone(true);
      toast.success("Senha redefinida com sucesso");
      setTimeout(() => navigate("/login"), 1500);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro ao redefinir");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-6">
      <Card className="max-w-md w-full p-10 bg-white border-zinc-200 shadow-none">
        <Logo />
        <div className="mt-8">
          <div className="text-xs uppercase tracking-[0.25em] text-zinc-500 font-bold">Nova senha</div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tighter mt-3" style={{ fontFamily: "Outfit, sans-serif" }}>
            Definir nova senha
          </h1>
        </div>
        {done ? (
          <div className="mt-8 border border-emerald-200 bg-emerald-50 rounded-md p-4 text-sm text-emerald-800 flex gap-3">
            <CheckCircle2 size={20} />
            <div>Senha redefinida. Redirecionando...</div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Nova senha</Label>
              <Input data-testid="reset-pw1-input" type="password" required value={pw1} onChange={(e) => setPw1(e.target.value)} className="h-12" />
            </div>
            <div>
              <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Confirmar senha</Label>
              <Input data-testid="reset-pw2-input" type="password" required value={pw2} onChange={(e) => setPw2(e.target.value)} className="h-12" />
            </div>
            <Button data-testid="reset-submit-btn" type="submit" disabled={loading} className="w-full h-12 bg-zinc-950 hover:bg-zinc-800 rounded-full">
              {loading ? "Salvando..." : "Redefinir senha"}
            </Button>
          </form>
        )}
        <Link to="/login" className="inline-flex items-center gap-2 mt-6 text-sm text-zinc-500 hover:text-zinc-900">
          <ArrowLeft size={14} /> Voltar ao login
        </Link>
      </Card>
    </div>
  );
}
