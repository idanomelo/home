import { useEffect, useMemo, useState } from "react";
import api, { API } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollText, ShieldOff, Unlock, RefreshCw, Download } from "lucide-react";
import { toast } from "sonner";

const ACTION_LABELS = {
  delete_cliente: "Excluir cliente",
  update_orcamento_status: "Alterar status de orçamento",
  delete_orcamento: "Excluir orçamento",
  converter_orcamento: "Converter orçamento em OS",
  update_pedido_status: "Alterar status de pedido",
  delete_pedido: "Excluir pedido",
  movimento_estoque: "Movimento de estoque",
  delete_produto: "Excluir produto",
  create_financeiro: "Criar lançamento financeiro",
  pagar_financeiro: "Marcar como pago",
  delete_financeiro: "Excluir lançamento",
  create_user: "Criar usuário",
  delete_user: "Excluir usuário",
  update_user_password: "Trocar senha de usuário",
  user_unlocked: "Desbloquear conta",
  admin_confirmation_granted: "Confirmação admin concedida",
  admin_confirmation_failed: "Confirmação admin falhou",
  account_locked: "Conta bloqueada",
};

function actionBadgeColor(action) {
  if (action.startsWith("delete_") || action === "account_locked") return "bg-red-100 text-red-700";
  if (action === "admin_confirmation_failed") return "bg-amber-100 text-amber-800";
  if (action.startsWith("create_") || action === "admin_confirmation_granted" || action === "user_unlocked") return "bg-emerald-100 text-emerald-700";
  return "bg-zinc-100 text-zinc-700";
}

export default function Auditoria() {
  const [logs, setLogs] = useState([]);
  const [locked, setLocked] = useState([]);
  const [q, setQ] = useState("");
  const [action, setAction] = useState("todos");
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [l, lk] = await Promise.all([api.get("/audit-logs"), api.get("/users/locked")]);
      setLogs(l.data); setLocked(lk.data);
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const unlock = async (id) => {
    try {
      await api.post(`/users/${id}/unlock`);
      toast.success("Conta desbloqueada");
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro");
    }
  };

  const exportar = async () => {
    try {
      const token = localStorage.getItem("idgraph_token");
      const res = await fetch(`${API}/audit-logs/export`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("fail");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `idgraph-auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("CSV exportado");
    } catch {
      toast.error("Erro ao exportar CSV");
    }
  };

  const actions = useMemo(() => {
    const set = new Set(logs.map((l) => l.action));
    return Array.from(set);
  }, [logs]);

  const filtered = logs.filter((l) => {
    if (action !== "todos" && l.action !== action) return false;
    if (q) {
      const hay = `${l.user_email} ${l.action} ${JSON.stringify(l.details || {})}`.toLowerCase();
      if (!hay.includes(q.toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6" data-testid="auditoria-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Segurança</div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Auditoria</h1>
          <p className="text-zinc-500 mt-2">Registro de operações críticas e contas bloqueadas</p>
        </div>
        <div className="flex gap-2 flex-wrap">
        <Button data-testid="refresh-audit-btn" onClick={load} variant="outline" className="rounded-full h-10">
          <RefreshCw size={14} className="mr-2" /> Atualizar
        </Button>
        <Button data-testid="export-audit-btn" onClick={exportar} className="rounded-full h-10 bg-zinc-950 hover:bg-zinc-800">
          <Download size={14} className="mr-2" /> Exportar CSV
        </Button>
        </div>
      </div>

      {locked.length > 0 && (
        <Card className="p-5 border-red-200 bg-red-50 shadow-none">
          <div className="flex items-center gap-2 mb-3">
            <ShieldOff size={18} className="text-red-600" />
            <h3 className="text-lg font-semibold text-red-800" style={{ fontFamily: "Outfit, sans-serif" }}>
              Contas bloqueadas ({locked.length})
            </h3>
          </div>
          <div className="space-y-2">
            {locked.map((u) => (
              <div key={u.id} className="flex items-center justify-between bg-white border border-red-200 rounded-md p-3">
                <div>
                  <div className="font-medium text-sm">{u.name} <span className="text-zinc-500">— {u.email}</span></div>
                  <div className="text-xs text-zinc-500 mt-0.5">Bloqueado até {new Date(u.locked_until).toLocaleString("pt-BR")}</div>
                </div>
                <Button data-testid={`unlock-user-${u.id}`} size="sm" onClick={() => unlock(u.id)} className="bg-zinc-950 hover:bg-zinc-800 rounded-full">
                  <Unlock size={12} className="mr-1" /> Desbloquear
                </Button>
              </div>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-col md:flex-row gap-3">
        <div className="flex-1">
          <Input placeholder="Buscar por email, ação ou detalhe..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="w-full md:w-64">
          <Select value={action} onValueChange={setAction}>
            <SelectTrigger data-testid="audit-action-filter"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todas as ações</SelectItem>
              {actions.map((a) => (
                <SelectItem key={a} value={a}>{ACTION_LABELS[a] || a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <Card className="bg-white border-zinc-200 shadow-none p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data/Hora</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Ação</TableHead>
                <TableHead>Detalhes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={4} className="text-center py-10 text-zinc-500">
                  {loading ? "Carregando..." : "Nenhum registro"}
                </TableCell></TableRow>
              )}
              {filtered.map((l) => (
                <TableRow key={l.id} className="hover:bg-zinc-50 align-top">
                  <TableCell className="text-xs font-mono text-zinc-500 whitespace-nowrap">
                    {new Date(l.timestamp).toLocaleString("pt-BR")}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium text-sm">{l.user_email}</div>
                    <div className="text-[10px] uppercase font-bold text-zinc-500">{l.user_role}</div>
                  </TableCell>
                  <TableCell>
                    <Badge className={`${actionBadgeColor(l.action)} font-medium`}>
                      {ACTION_LABELS[l.action] || l.action}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <pre className="text-xs text-zinc-600 whitespace-pre-wrap break-words font-mono max-w-md">
                      {Object.keys(l.details || {}).length ? JSON.stringify(l.details, null, 2) : "—"}
                    </pre>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}
