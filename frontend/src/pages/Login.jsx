import { useState } from "react";
import { useNavigate, Navigate, Link } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { toast } from "sonner";
import { ShieldCheck, LogIn, UserPlus } from "lucide-react";

export default function Login() {
  const { user, login, register: doRegister } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login"); // login | register

  // login fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  // register fields
  const [regName, setRegName] = useState("");
  const [regUser, setRegUser] = useState("");
  const [regPass, setRegPass] = useState("");
  const [regPass2, setRegPass2] = useState("");

  const [loading, setLoading] = useState(false);

  if (user) return <Navigate to="/" replace />;

  const submitLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    const res = await login(identifier, password);
    setLoading(false);
    if (res.ok) { toast.success("Bem-vindo ao IDGraph!"); navigate("/"); }
    else toast.error(res.error);
  };

  const submitRegister = async (e) => {
    e.preventDefault();
    if (regUser.length < 3) return toast.error("Usuário muito curto (mínimo 3 caracteres)");
    if (regPass.length < 4) return toast.error("Senha muito curta (mínimo 4 caracteres)");
    if (regPass !== regPass2) return toast.error("As senhas não coincidem");
    setLoading(true);
    const res = await doRegister({ name: regName, username: regUser, password: regPass });
    setLoading(false);
    if (res.ok) { toast.success("Conta criada. Bem-vindo!"); navigate("/"); }
    else toast.error(res.error);
  };

  const loginAsAdmin = async () => {
    setLoading(true);
    const res = await login("admin", "admin123");
    setLoading(false);
    if (res.ok) { toast.success("Modo administrador"); navigate("/"); }
    else toast.error(res.error);
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-white">
      {/* Left: forms */}
      <div className="flex flex-col justify-center px-6 md:px-16 py-12">
        <div className="max-w-md w-full mx-auto">
          <Logo />

          {/* Admin quick button */}
          <button
            data-testid="admin-quick-login-btn"
            onClick={loginAsAdmin}
            disabled={loading}
            className="mt-8 w-full flex items-center justify-between gap-3 p-4 rounded-xl border-2 border-[#E00073]/30 bg-gradient-to-r from-[#E00073]/5 to-[#00BFFF]/5 hover:border-[#E00073] transition-colors group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-[#E00073] flex items-center justify-center">
                <ShieldCheck size={20} className="text-white" />
              </div>
              <div className="text-left">
                <div className="text-xs uppercase tracking-widest font-bold text-[#E00073]">Área do Administrador</div>
                <div className="text-sm font-semibold text-zinc-900 mt-0.5">Entrar como admin (admin / admin123)</div>
              </div>
            </div>
            <span className="text-zinc-400 group-hover:text-[#E00073] font-mono text-lg">→</span>
          </button>

          {/* Tabs */}
          <div className="mt-6 flex gap-2 border-b border-zinc-200">
            <button
              data-testid="tab-login"
              onClick={() => setMode("login")}
              className={`px-4 py-3 text-sm font-semibold tracking-wide flex items-center gap-2 border-b-2 -mb-px ${
                mode === "login" ? "border-zinc-950 text-zinc-950" : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              <LogIn size={14} /> Entrar
            </button>
            <button
              data-testid="tab-register"
              onClick={() => setMode("register")}
              className={`px-4 py-3 text-sm font-semibold tracking-wide flex items-center gap-2 border-b-2 -mb-px ${
                mode === "register" ? "border-zinc-950 text-zinc-950" : "border-transparent text-zinc-500 hover:text-zinc-800"
              }`}
            >
              <UserPlus size={14} /> Criar conta
            </button>
          </div>

          {mode === "login" && (
            <form onSubmit={submitLogin} className="mt-6 space-y-4" data-testid="login-form">
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Usuário ou email</Label>
                <Input
                  data-testid="login-identifier-input"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin ou seu@email.com"
                  required
                  className="h-12 border-zinc-300"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Senha</Label>
                <Input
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
                <Link to="/forgot-password" data-testid="forgot-password-link" className="text-sm text-zinc-500 hover:text-zinc-950 underline underline-offset-4">
                  Esqueci minha senha
                </Link>
              </div>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={submitRegister} className="mt-6 space-y-4" data-testid="register-form">
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Seu nome</Label>
                <Input
                  data-testid="register-name-input"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Nome completo"
                  required
                  className="h-12 border-zinc-300"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Usuário</Label>
                <Input
                  data-testid="register-username-input"
                  value={regUser}
                  onChange={(e) => setRegUser(e.target.value)}
                  placeholder="somente letras, números e . _ -"
                  required
                  minLength={3}
                  className="h-12 border-zinc-300 font-mono"
                />
                <div className="text-xs text-zinc-500">Sem necessidade de email. Use este usuário para entrar.</div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Senha</Label>
                  <Input
                    data-testid="register-password-input"
                    type="password"
                    value={regPass}
                    onChange={(e) => setRegPass(e.target.value)}
                    required
                    minLength={4}
                    className="h-12 border-zinc-300"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs uppercase tracking-widest font-bold text-zinc-600">Confirmar</Label>
                  <Input
                    data-testid="register-password2-input"
                    type="password"
                    value={regPass2}
                    onChange={(e) => setRegPass2(e.target.value)}
                    required
                    className="h-12 border-zinc-300"
                  />
                </div>
              </div>
              <Button
                data-testid="register-submit-btn"
                type="submit"
                disabled={loading}
                className="w-full h-12 bg-zinc-950 hover:bg-zinc-800 text-white rounded-full text-sm font-semibold tracking-wide"
              >
                {loading ? "Criando..." : "Criar minha conta"}
              </Button>
            </form>
          )}

          <p className="text-xs text-zinc-400 mt-8">
            © 2026 IDGraph — Sistema de Gestão para Gráficas
          </p>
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
