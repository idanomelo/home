import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await login(email, password);
    setLoading(false);
    if (res.ok) {
      toast.success("Bem-vindo ao IDGraph!");
      navigate("/");
    } else {
      toast.error(res.error);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left: form */}
      <div className="flex flex-col justify-center px-6 md:px-16 py-12">
        <div className="max-w-md w-full mx-auto">
          <Logo />
          <div className="mt-16">
            <div className="text-xs uppercase tracking-[0.25em] text-zinc-500 font-bold">
              Acesso ao Sistema
            </div>
            <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-3 text-zinc-950" style={{ fontFamily: "Outfit, sans-serif" }}>
              Entre na sua<br />gráfica digital.
            </h1>
            <p className="text-zinc-500 mt-4 text-base leading-relaxed">
              Gerencie clientes, orçamentos, produção e finanças em um só lugar.
            </p>
          </div>

          <form onSubmit={submit} className="mt-10 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-xs uppercase tracking-widest font-bold text-zinc-600">Email</Label>
              <Input
                id="email"
                data-testid="login-email-input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                required
                className="h-12 border-zinc-300"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" className="text-xs uppercase tracking-widest font-bold text-zinc-600">Senha</Label>
              <Input
                id="password"
                data-testid="login-password-input"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="h-12 border-zinc-300"
              />
            </div>
            <Button
              data-testid="login-submit-btn"
              type="submit"
              disabled={loading}
              className="w-full h-12 bg-zinc-950 hover:bg-zinc-800 text-white rounded-full text-sm font-semibold tracking-wide"
            >
              {loading ? "Entrando..." : "Entrar no IDGraph"}
            </Button>
            <div className="text-center">
              <a href="/forgot-password" data-testid="forgot-password-link" className="text-sm text-zinc-500 hover:text-zinc-950 underline underline-offset-4">
                Esqueci minha senha
              </a>
            </div>
          </form>

          <p className="text-xs text-zinc-400 mt-8">
            © 2026 IDGraph — Sistema de Gestão para Gráficas
          </p>
          <div className="mt-4 text-[11px] text-zinc-500 border border-zinc-200 rounded-md p-3 bg-zinc-50 font-mono">
            <div className="uppercase tracking-widest text-[9px] font-bold text-zinc-500 mb-1">Admin padrão</div>
            <div>admin@idgraph.com · admin123</div>
          </div>
        </div>
      </div>

      {/* Right: hero image */}
      <div className="hidden lg:block relative overflow-hidden">
        <img
          alt="Impressão em alta qualidade"
          src="https://images.unsplash.com/photo-1503694978374-8a2fa686963a?crop=entropy&cs=srgb&fm=jpg&q=85"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-zinc-950/80 via-zinc-950/40 to-transparent" />
        <div className="grain-overlay" />
        <div className="relative z-10 h-full flex flex-col justify-end p-12 text-white">
          <div className="flex gap-2 mb-6">
            <span className="w-3 h-3 rounded-full bg-[#00BFFF]"></span>
            <span className="w-3 h-3 rounded-full bg-[#E00073]"></span>
            <span className="w-3 h-3 rounded-full bg-[#FFC107]"></span>
            <span className="w-3 h-3 rounded-full bg-white"></span>
          </div>
          <h2 className="text-3xl md:text-4xl font-bold tracking-tighter leading-tight max-w-md" style={{ fontFamily: "Outfit, sans-serif" }}>
            Impressão, controle e produtividade em cores vibrantes.
          </h2>
          <p className="mt-4 text-zinc-300 max-w-md">
            Do orçamento ao acabamento, tudo integrado.
          </p>
        </div>
      </div>
    </div>
  );
}
