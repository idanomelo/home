import { useEffect, useState } from "react";
import api, { brl } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

const COLS = [
  { key: "aguardando", label: "Aguardando", color: "#71717a" },
  { key: "imprimindo", label: "Imprimindo", color: "#00BFFF" },
  { key: "acabamento", label: "Acabamento", color: "#FFC107" },
  { key: "finalizado", label: "Finalizado", color: "#10B981" },
];

export default function Producao() {
  const [pedidos, setPedidos] = useState([]);
  const [dragId, setDragId] = useState(null);

  const load = async () => {
    const { data } = await api.get("/pedidos");
    setPedidos(data);
  };
  useEffect(() => { load(); }, []);

  const move = async (id, status) => {
    await api.put(`/pedidos/${id}/status`, { status_producao: status });
    toast.success(`Movido para ${status}`);
    load();
  };

  const byStatus = (s) => pedidos.filter((p) => p.status_producao === s);

  return (
    <div className="space-y-6" data-testid="producao-page">
      <div>
        <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Kanban</div>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Produção</h1>
        <p className="text-zinc-500 mt-2">Arraste os cartões entre colunas para atualizar o status</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {COLS.map((col) => (
          <div
            key={col.key}
            data-testid={`producao-col-${col.key}`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (dragId) move(dragId, col.key); setDragId(null); }}
            className="bg-white border border-zinc-200 rounded-md min-h-[300px]"
          >
            <div className="p-3 border-b border-zinc-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full" style={{ background: col.color }}></span>
                <span className="text-xs uppercase tracking-widest font-bold text-zinc-700">{col.label}</span>
              </div>
              <span className="text-xs font-mono text-zinc-500">{byStatus(col.key).length}</span>
            </div>
            <div className="p-3 space-y-2">
              {byStatus(col.key).map((p) => (
                <Card
                  key={p.id}
                  draggable
                  onDragStart={() => setDragId(p.id)}
                  data-testid={`producao-card-${p.id}`}
                  className="p-3 cursor-move border-zinc-200 hover:border-zinc-400 shadow-none"
                >
                  <div className="text-xs font-mono text-zinc-500">{p.numero}</div>
                  <div className="font-semibold text-sm mt-1">{p.cliente_nome}</div>
                  <div className="text-xs text-zinc-600 mt-2">{p.itens?.length || 0} item(ns)</div>
                  <div className="flex justify-between items-center mt-2 pt-2 border-t border-zinc-100">
                    <span className="text-xs text-zinc-500">{p.prazo_entrega || "sem prazo"}</span>
                    <span className="font-semibold text-sm">{brl(p.total)}</span>
                  </div>
                </Card>
              ))}
              {byStatus(col.key).length === 0 && (
                <div className="text-center text-xs text-zinc-400 py-8">— vazio —</div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
