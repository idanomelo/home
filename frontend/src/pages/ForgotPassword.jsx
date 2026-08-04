import { useState } from "react";
import { Link } from "react-router-dom";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";
import { ArrowLeft, Mail } from "lucide-react";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!email) return;
    setLoading(true);
    try {
      await api.post("/auth/forgot-password", { email });
      setSent(true);
      toast.success("Se o email existir, um link foi enviado");
    } catch {
      toast.error("Erro ao processar solicitação");
    } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-6">
      <Card className="max-w-md w-full p-10 bg-white border-zinc-200 shadow-none">
        <Logo />
        <div className="mt-8">
          <div className="text-xs uppercase tracking-[0.25em] text-zinc-500 font-bold">Recuperar acesso</div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tighter mt-3" style={{ fontFamily: "Outfit, sans-serif" }}>
            Esqueci minha senha
          </h1>
          <p className="text-zinc-500 mt-3 text-sm">
            Informe seu email e enviaremos um link para redefinir sua senha.
          </p>
        </div>
        {sent ? (
          <div className="mt-8 border border-emerald-200 bg-emerald-50 rounded-md p-4 text-sm text-emerald-800 flex gap-3">
            <Mail size={20} className="shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Verifique seu email</div>
              <div className="mt-1 text-emerald-700">Se o endereço estiver cadastrado, você receberá o link em instantes. O link expira em 60 minutos.</div>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Email</Label>
              <Input data-testid="forgot-email-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="seu@email.com" className="h-12" />
            </div>
            <Button data-testid="forgot-submit-btn" type="submit" disabled={loading} className="w-full h-12 bg-zinc-950 hover:bg-zinc-800 rounded-full">
              {loading ? "Enviando..." : "Enviar link de redefinição"}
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
