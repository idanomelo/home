import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api, { brl } from "@/lib/api";

export default function PrintOS() {
  const { pedidoId } = useParams();
  const [pedido, setPedido] = useState(null);
  const [cliente, setCliente] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const { data: pedidos } = await api.get("/pedidos");
        const p = pedidos.find((x) => x.id === pedidoId);
        setPedido(p);
        if (p) {
          const { data: clientes } = await api.get("/clientes");
          const c = clientes.find((x) => x.id === p.cliente_id);
          setCliente(c);
        }
      } catch { /* noop */ }
    })();
  }, [pedidoId]);

  useEffect(() => {
    if (pedido) {
      const t = setTimeout(() => window.print(), 500);
      return () => clearTimeout(t);
    }
  }, [pedido]);

  if (!pedido) return <div className="p-10 text-zinc-500">Carregando OS...</div>;

  const dataStr = new Date(pedido.created_at).toLocaleDateString("pt-BR");

  return (
    <div className="min-h-screen bg-white p-8 md:p-12 print:p-0" data-testid="os-print-page">
      <style>{`
        @media print {
          @page { size: A4; margin: 12mm; }
          body { background: white !important; }
        }
      `}</style>
      <div className="max-w-3xl mx-auto">
        {/* CMYK Header */}
        <div className="relative overflow-hidden rounded-lg" style={{ background: "#18181B" }}>
          <div className="flex">
            <div className="flex-1 h-2" style={{ background: "#00BFFF" }} />
            <div className="flex-1 h-2" style={{ background: "#E00073" }} />
            <div className="flex-1 h-2" style={{ background: "#FFC107" }} />
            <div className="flex-1 h-2" style={{ background: "#18181B" }} />
          </div>
          <div className="p-8 text-white flex items-center justify-between">
            <div>
              <div className="text-4xl font-bold tracking-tighter" style={{ fontFamily: "Outfit, sans-serif" }}>
                ID<span style={{ color: "#E00073" }}>Graph</span>
              </div>
              <div className="text-[10px] uppercase tracking-[0.25em] text-zinc-400 mt-1">Ordem de Serviço</div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-widest text-zinc-400">Nº OS</div>
              <div className="text-3xl font-bold font-mono">{pedido.numero}</div>
              <div className="text-xs text-zinc-400 mt-1">{dataStr}</div>
            </div>
          </div>
        </div>

        {/* Client */}
        <div className="mt-8 grid grid-cols-2 gap-6">
          <div className="border border-zinc-200 rounded-md p-5">
            <div className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Cliente</div>
            <div className="text-xl font-semibold mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>{pedido.cliente_nome}</div>
            {cliente && (
              <div className="mt-2 text-sm text-zinc-600 space-y-1">
                {cliente.documento && <div><span className="text-zinc-400">Doc:</span> {cliente.documento}</div>}
                {cliente.telefone && <div><span className="text-zinc-400">Tel:</span> {cliente.telefone}</div>}
                {cliente.email && <div><span className="text-zinc-400">Email:</span> {cliente.email}</div>}
                {cliente.endereco && <div><span className="text-zinc-400">End:</span> {cliente.endereco}</div>}
                {cliente.cidade && <div><span className="text-zinc-400">Cidade:</span> {cliente.cidade}</div>}
              </div>
            )}
          </div>
          <div className="border border-zinc-200 rounded-md p-5">
            <div className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Entrega e Status</div>
            <div className="mt-2 text-sm text-zinc-700 space-y-1">
              <div><span className="text-zinc-400">Prazo:</span> {pedido.prazo_entrega || "—"}</div>
              <div><span className="text-zinc-400">Produção:</span> <span className="capitalize font-medium">{pedido.status_producao}</span></div>
              <div><span className="text-zinc-400">Pagamento:</span> <span className="capitalize font-medium">{pedido.status_pagamento}</span></div>
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="mt-8">
          <div className="text-[10px] uppercase tracking-widest font-bold text-zinc-500 mb-3">Itens</div>
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-zinc-900">
                <th className="text-left py-2 font-semibold">Descrição</th>
                <th className="text-right py-2 font-semibold w-24">Qtd.</th>
                <th className="text-right py-2 font-semibold w-32">Vlr Unit.</th>
                <th className="text-right py-2 font-semibold w-32">Total</th>
              </tr>
            </thead>
            <tbody>
              {(pedido.itens || []).map((it, i) => (
                <tr key={i} className="border-b border-zinc-200">
                  <td className="py-3">{it.descricao}</td>
                  <td className="py-3 text-right font-mono">{it.quantidade}</td>
                  <td className="py-3 text-right font-mono">{brl(it.valor_unitario)}</td>
                  <td className="py-3 text-right font-mono font-semibold">{brl(it.quantidade * it.valor_unitario)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-6 flex justify-end">
          <div className="w-72 space-y-2">
            <div className="flex justify-between text-sm text-zinc-600">
              <span>Subtotal</span><span className="font-mono">{brl(pedido.subtotal)}</span>
            </div>
            {pedido.desconto > 0 && (
              <div className="flex justify-between text-sm text-zinc-600">
                <span>Desconto</span><span className="font-mono">- {brl(pedido.desconto)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold border-t-2 border-zinc-900 pt-2" style={{ fontFamily: "Outfit, sans-serif" }}>
              <span>TOTAL</span><span className="font-mono">{brl(pedido.total)}</span>
            </div>
          </div>
        </div>

        {pedido.observacoes && (
          <div className="mt-8 border-t border-zinc-200 pt-4">
            <div className="text-[10px] uppercase tracking-widest font-bold text-zinc-500">Observações</div>
            <div className="text-sm text-zinc-700 mt-2 whitespace-pre-wrap">{pedido.observacoes}</div>
          </div>
        )}

        {/* Signatures */}
        <div className="mt-16 grid grid-cols-2 gap-12 text-center text-xs text-zinc-500">
          <div>
            <div className="border-t border-zinc-400 pt-2">Assinatura do Cliente</div>
          </div>
          <div>
            <div className="border-t border-zinc-400 pt-2">Responsável IDGraph</div>
          </div>
        </div>

        <div className="mt-10 text-center text-[10px] text-zinc-400">
          IDGraph — Sistema de Gestão para Gráficas · Gerado em {new Date().toLocaleString("pt-BR")}
        </div>

        <div className="mt-6 no-print flex gap-2 justify-center">
          <button
            onClick={() => window.print()}
            data-testid="reprint-btn"
            className="px-5 py-2 bg-zinc-950 text-white rounded-full text-sm font-semibold"
          >
            Imprimir novamente
          </button>
        </div>
      </div>
    </div>
  );
}
