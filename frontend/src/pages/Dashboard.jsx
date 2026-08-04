import { useEffect, useState } from "react";
import api, { brl } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Users, ShoppingCart, FileText, TrendingUp, TrendingDown, Package, Layers } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, LineChart, Line, PieChart, Pie, Cell, CartesianGrid } from "recharts";

const CMYK = ["#00BFFF", "#E00073", "#FFC107", "#18181B"];

function Kpi({ label, value, icon: Icon, accent, testid }) {
  return (
    <Card className="p-5 bg-white border-zinc-200 shadow-none hover:shadow-sm hover:border-zinc-300" data-testid={testid}>
      <div className="flex items-center justify-between">
        <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">{label}</div>
        <div className="w-9 h-9 rounded-md flex items-center justify-center" style={{ background: accent + "22" }}>
          <Icon size={18} style={{ color: accent }} strokeWidth={1.75} />
        </div>
      </div>
      <div className="mt-4 text-3xl font-bold tracking-tighter text-zinc-950" style={{ fontFamily: "Outfit, sans-serif" }}>
        {value}
      </div>
    </Card>
  );
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api.get("/dashboard/stats").then((r) => setStats(r.data)).catch(() => {});
  }, []);

  if (!stats) {
    return <div className="text-zinc-500 text-sm">Carregando dashboard...</div>;
  }

  return (
    <div className="space-y-8" data-testid="dashboard-page">
      <div>
        <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Visão Geral</div>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-zinc-950 mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>
          Dashboard
        </h1>
        <p className="text-zinc-500 mt-2">Métricas em tempo real da sua gráfica</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi label="Clientes" value={stats.total_clientes} icon={Users} accent="#18181B" testid="kpi-clientes" />
        <Kpi label="Pedidos" value={stats.total_pedidos} icon={ShoppingCart} accent="#00BFFF" testid="kpi-pedidos" />
        <Kpi label="Em Produção" value={stats.pedidos_producao} icon={Layers} accent="#FFC107" testid="kpi-producao" />
        <Kpi label="Orçamentos Pendentes" value={stats.orcamentos_pendentes} icon={FileText} accent="#E00073" testid="kpi-orcamentos" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Kpi label="A Receber" value={brl(stats.total_receber)} icon={TrendingUp} accent="#10B981" testid="kpi-receber" />
        <Kpi label="A Pagar" value={brl(stats.total_pagar)} icon={TrendingDown} accent="#EF4444" testid="kpi-pagar" />
        <Kpi label="Recebido" value={brl(stats.total_recebido)} icon={TrendingUp} accent="#00BFFF" testid="kpi-recebido" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-6 lg:col-span-2 bg-white border-zinc-200 shadow-none">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Faturamento</div>
              <h3 className="text-xl md:text-2xl font-semibold tracking-tight mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>Últimos 6 meses</h3>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stats.receitas_mes}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                <XAxis dataKey="mes" stroke="#71717a" fontSize={12} />
                <YAxis stroke="#71717a" fontSize={12} />
                <Tooltip formatter={(v) => brl(v)} contentStyle={{ border: "1px solid #e4e4e7", borderRadius: 6 }} />
                <Line type="monotone" dataKey="valor" stroke="#E00073" strokeWidth={2.5} dot={{ r: 4, fill: "#E00073" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 bg-white border-zinc-200 shadow-none">
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Produção</div>
          <h3 className="text-xl md:text-2xl font-semibold tracking-tight mt-1" style={{ fontFamily: "Outfit, sans-serif" }}>Por Status</h3>
          <div className="h-56 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stats.producao_por_status} dataKey="total" nameKey="status" cx="50%" cy="50%" outerRadius={70} innerRadius={45}>
                  {stats.producao_por_status.map((_, i) => (
                    <Cell key={i} fill={CMYK[i % CMYK.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ border: "1px solid #e4e4e7", borderRadius: 6 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="space-y-2 mt-2">
            {stats.producao_por_status.map((s, i) => (
              <div key={s.status} className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: CMYK[i % CMYK.length] }}></span>
                  <span className="capitalize text-zinc-700">{s.status}</span>
                </span>
                <span className="font-mono font-semibold text-zinc-950">{s.total}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {stats.estoque_baixo?.length > 0 && (
        <Card className="p-6 bg-white border-zinc-200 shadow-none">
          <div className="flex items-center gap-2 mb-4">
            <Package size={18} className="text-[#FFC107]" />
            <h3 className="text-xl font-semibold tracking-tight" style={{ fontFamily: "Outfit, sans-serif" }}>Estoque baixo</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {stats.estoque_baixo.map((p) => (
              <div key={p.id} className="border border-zinc-200 rounded-md p-3">
                <div className="text-sm font-medium">{p.nome}</div>
                <div className="text-xs text-zinc-500 mt-1">
                  {p.quantidade} {p.unidade} (mín. {p.quantidade_minima})
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
