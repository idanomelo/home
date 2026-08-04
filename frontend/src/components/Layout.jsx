import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useState } from "react";
import { LayoutDashboard, Users, FileText, ShoppingCart, Layers, Package, DollarSign, BarChart3, LogOut, Menu, X, ShieldCheck, UserCog, ScrollText, Timer, KeyRound } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/context/AuthContext";
import { useAdminConfirm } from "@/context/AdminConfirmContext";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import MyAccountDialog from "@/components/MyAccountDialog";

const baseMenu = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, testid: "nav-dashboard" },
  { to: "/clientes", label: "Clientes", icon: Users, testid: "nav-clientes" },
  { to: "/orcamentos", label: "Orçamentos", icon: FileText, testid: "nav-orcamentos" },
  { to: "/pedidos", label: "Pedidos / OS", icon: ShoppingCart, testid: "nav-pedidos" },
  { to: "/producao", label: "Produção", icon: Layers, testid: "nav-producao" },
  { to: "/estoque", label: "Estoque", icon: Package, testid: "nav-estoque" },
];

const adminMenu = [
  { to: "/financeiro", label: "Financeiro", icon: DollarSign, testid: "nav-financeiro", adminOnly: true },
  { to: "/relatorios", label: "Relatórios", icon: BarChart3, testid: "nav-relatorios", adminOnly: true },
  { to: "/usuarios", label: "Usuários", icon: UserCog, testid: "nav-usuarios", adminOnly: true },
  { to: "/auditoria", label: "Auditoria", icon: ScrollText, testid: "nav-auditoria", adminOnly: true },
];

function fmtTime(s) {
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function AdminSessionBadge() {
  const { active, secondsLeft, revoke } = useAdminConfirm() || {};
  if (!active) return null;
  return (
    <div
      data-testid="admin-session-badge"
      className="mb-3 px-3 py-2 rounded-md border border-[#E00073]/30 bg-[#E00073]/5 flex items-center justify-between gap-2"
    >
      <div className="flex items-center gap-2 min-w-0">
        <ShieldCheck size={14} className="text-[#E00073] shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] uppercase font-bold tracking-widest text-[#E00073]">Sessão Admin</div>
          <div className="flex items-center gap-1 text-xs font-mono text-zinc-800">
            <Timer size={12} /> {fmtTime(secondsLeft)}
          </div>
        </div>
      </div>
      <button
        data-testid="revoke-admin-session"
        onClick={revoke}
        className="text-[10px] uppercase font-bold text-zinc-500 hover:text-zinc-900 tracking-widest"
      >
        Encerrar
      </button>
    </div>
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const isAdmin = user?.role === "admin";
  const menu = isAdmin ? [...baseMenu, ...adminMenu] : baseMenu;

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex bg-[#F8F9FA]">
      <aside className="hidden lg:flex w-64 flex-col border-r border-zinc-200 bg-white sticky top-0 h-screen">
        <div className="px-6 py-6 border-b border-zinc-200">
          <Logo />
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {menu.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              end={m.to === "/"}
              data-testid={m.testid}
              className={({ isActive }) =>
                `sidebar-item flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium ${
                  isActive ? "bg-zinc-950 text-white" : "text-zinc-700 hover:bg-zinc-100"
                }`
              }
            >
              <m.icon size={18} strokeWidth={1.75} />
              <span className="flex-1">{m.label}</span>
              {m.adminOnly && <ShieldCheck size={12} className="opacity-60" />}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-zinc-200">
          <AdminSessionBadge />
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs text-zinc-500 truncate">{user?.email}</div>
            {isAdmin && <Badge className="bg-[#E00073] text-white text-[10px] h-4">ADMIN</Badge>}
          </div>
          <Button data-testid="my-account-btn" variant="outline" className="w-full justify-start mb-2" onClick={() => setAccountOpen(true)}>
            <KeyRound size={14} className="mr-2" /> Minha conta
          </Button>
          <Button data-testid="logout-btn" variant="outline" className="w-full justify-start" onClick={handleLogout}>
            <LogOut size={16} className="mr-2" /> Sair
          </Button>
        </div>
      </aside>

      <MyAccountDialog open={accountOpen} onOpenChange={setAccountOpen} user={user} />

      <div className="lg:hidden fixed top-0 inset-x-0 z-40 bg-white border-b border-zinc-200 app-header">
        <div className="flex items-center justify-between px-4 py-3">
          <Logo size={32} />
          <button data-testid="mobile-menu-btn" className="p-2 rounded-md hover:bg-zinc-100" onClick={() => setOpen((o) => !o)}>
            {open ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-zinc-200 p-3 space-y-1 bg-white">
            <AdminSessionBadge />
            {menu.map((m) => (
              <NavLink
                key={m.to}
                to={m.to}
                end={m.to === "/"}
                onClick={() => setOpen(false)}
                data-testid={`${m.testid}-mobile`}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium ${
                    isActive ? "bg-zinc-950 text-white" : "text-zinc-700 hover:bg-zinc-100"
                  }`
                }
              >
                <m.icon size={18} strokeWidth={1.75} />
                <span className="flex-1">{m.label}</span>
                {m.adminOnly && <ShieldCheck size={12} className="opacity-60" />}
              </NavLink>
            ))}
            <button data-testid="my-account-btn-mobile" onClick={() => { setOpen(false); setAccountOpen(true); }} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-zinc-700 hover:bg-zinc-100">
              <KeyRound size={18} /> Minha conta
            </button>
            <button data-testid="logout-btn-mobile" onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-zinc-700 hover:bg-zinc-100">
              <LogOut size={18} /> Sair
            </button>
          </nav>
        )}
      </div>

      <main className="flex-1 lg:pl-0 pt-16 lg:pt-0 overflow-x-hidden">
        <div className="max-w-7xl mx-auto p-4 md:p-8 print-area">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
