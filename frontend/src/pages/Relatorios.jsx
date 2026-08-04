import { useEffect, useState } from "react";
import api, { brl } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Printer, FileText } from "lucide-react";
import { Logo } from "@/components/Logo";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, Cell } from "recharts";

const REPORTS = [
  { key: "vendas", label: "Vendas por Cliente" },
  { key: "producao", label: "Produção Detalhada" },
  { key: "financeiro", label: "Fluxo de Caixa" },
  { key: "estoque", label: "Posição de Estoque" },
];

const CMYK = ["#00BFFF", "#E00073", "#FFC107", "#18181B"];

export default function Relatorios() {
  const [active, setActive] = useState("vendas");
  const [pedidos, setPedidos] = useState([]);
  const [financeiro, setFinanceiro] = useState([]);
  const [estoque, setEstoque] = useState([]);
  const [clientes, setClientes] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get("/pedidos"), api.get("/financeiro"),
      api.get("/estoque"), api.get("/clientes"),
    ]).then(([p, f, e, c]) => {
      setPedidos(p.data); setFinanceiro(f.data); setEstoque(e.data); setClientes(c.data);
    });
  }, []);

  const vendasPorCliente = clientes.map((c) => ({
    nome: c.nome,
    total: pedidos.filter((p) => p.cliente_id === c.id).reduce((s, p) => s + p.total, 0),
    qtd: pedidos.filter((p) => p.cliente_id === c.id).length,
  })).filter((v) => v.qtd > 0).sort((a, b) => b.total - a.total);

  const totalReceber = financeiro.filter((f) => f.tipo === "receber" && !f.pago).reduce((s, f) => s + f.valor, 0);
  const totalPagar = financeiro.filter((f) => f.tipo === "pagar" && !f.pago).reduce((s, f) => s + f.valor, 0);
  const totalRecebido = financeiro.filter((f) => f.tipo === "receber" && f.pago).reduce((s, f) => s + f.valor, 0);
  const totalPago = financeiro.filter((f) => f.tipo === "pagar" && f.pago).reduce((s, f) => s + f.valor, 0);

  const imprimir = () => window.print();

  return (
    <div className="space-y-6" data-testid="relatorios-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 no-print">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Análises</div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Relatórios</h1>
        </div>
        <Button data-testid="print-report-btn" onClick={imprimir} className="bg-zinc-950 hover:bg-zinc-800 rounded-full h-11 px-5">
          <Printer size={16} className="mr-2" /> Imprimir / Salvar PDF
        </Button>
      </div>

      <div className="flex gap-2 flex-wrap no-print">
        {REPORTS.map((r) => (
          <button
            key={r.key}
            data-testid={`report-tab-${r.key}`}
            onClick={() => setActive(r.key)}
            className={`px-4 py-2 rounded-full text-sm font-semibold ${active === r.key ? "bg-zinc-950 text-white" : "bg-white border border-zinc-200 text-zinc-700 hover:bg-zinc-50"}`}
          >
            <FileText size={14} className="inline mr-2" /> {r.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-zinc-200 rounded-md p-8 print-area">
        <div className="flex items-center justify-between border-b border-zinc-200 pb-6 mb-6">
          <Logo />
          <div className="text-right">
            <div className="text-xs uppercase tracking-widest font-bold text-zinc-500">Relatório</div>
            <div className="text-2xl font-bold tracking-tighter" style={{ fontFamily: "Outfit, sans-serif" }}>
              {REPORTS.find((r) => r.key === active)?.label}
            </div>
            <div className="text-xs text-zinc-500 mt-1">Gerado em {new Date().toLocaleDateString("pt-BR")}</div>
          </div>
        </div>

        {active === "vendas" && (
          <div>
            <div className="h-72 mb-6">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={vendasPorCliente.slice(0, 10)}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
                  <XAxis dataKey="nome" stroke="#71717a" fontSize={11} />
                  <YAxis stroke="#71717a" fontSize={11} />
                  <Tooltip formatter={(v) => brl(v)} />
                  <Bar dataKey="total" fill="#E00073">
                    {vendasPorCliente.slice(0, 10).map((_, i) => <Cell key={i} fill={CMYK[i % CMYK.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Cliente</TableHead><TableHead>Pedidos</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
              <TableBody>
                {vendasPorCliente.map((v) => (
                  <TableRow key={v.nome}><TableCell>{v.nome}</TableCell><TableCell>{v.qtd}</TableCell><TableCell className="text-right font-semibold">{brl(v.total)}</TableCell></TableRow>
                ))}
                {vendasPorCliente.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-zinc-500 py-6">Sem dados</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}

        {active === "producao" && (
          <Table>
            <TableHeader><TableRow><TableHead>Nº</TableHead><TableHead>Cliente</TableHead><TableHead>Status</TableHead><TableHead>Prazo</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
            <TableBody>
              {pedidos.map((p) => (
                <TableRow key={p.id}><TableCell className="font-mono text-xs">{p.numero}</TableCell><TableCell>{p.cliente_nome}</TableCell><TableCell className="capitalize">{p.status_producao}</TableCell><TableCell>{p.prazo_entrega}</TableCell><TableCell className="text-right font-semibold">{brl(p.total)}</TableCell></TableRow>
              ))}
              {pedidos.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-zinc-500">Sem pedidos</TableCell></TableRow>}
            </TableBody>
          </Table>
        )}

        {active === "financeiro" && (
          <div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
              <Card className="p-4 border-zinc-200 shadow-none"><div className="text-xs uppercase font-bold text-zinc-500">A Receber</div><div className="text-xl font-bold mt-1">{brl(totalReceber)}</div></Card>
              <Card className="p-4 border-zinc-200 shadow-none"><div className="text-xs uppercase font-bold text-zinc-500">A Pagar</div><div className="text-xl font-bold mt-1">{brl(totalPagar)}</div></Card>
              <Card className="p-4 border-zinc-200 shadow-none"><div className="text-xs uppercase font-bold text-emerald-600">Recebido</div><div className="text-xl font-bold mt-1">{brl(totalRecebido)}</div></Card>
              <Card className="p-4 border-zinc-200 shadow-none"><div className="text-xs uppercase font-bold text-red-600">Pago</div><div className="text-xl font-bold mt-1">{brl(totalPago)}</div></Card>
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Descrição</TableHead><TableHead>Tipo</TableHead><TableHead>Vencimento</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Valor</TableHead></TableRow></TableHeader>
              <TableBody>
                {financeiro.map((f) => (
                  <TableRow key={f.id}><TableCell>{f.descricao}</TableCell><TableCell className="capitalize">{f.tipo}</TableCell><TableCell>{f.vencimento}</TableCell><TableCell>{f.pago ? "Pago" : "Pendente"}</TableCell><TableCell className="text-right font-semibold">{brl(f.valor)}</TableCell></TableRow>
                ))}
                {financeiro.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-zinc-500">Sem lançamentos</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}

        {active === "estoque" && (
          <Table>
            <TableHeader><TableRow><TableHead>Produto</TableHead><TableHead>Categoria</TableHead><TableHead>Estoque</TableHead><TableHead>Mín.</TableHead><TableHead className="text-right">Valor Total</TableHead></TableRow></TableHeader>
            <TableBody>
              {estoque.map((p) => (
                <TableRow key={p.id}><TableCell>{p.nome}</TableCell><TableCell className="capitalize">{p.categoria}</TableCell><TableCell>{p.quantidade} {p.unidade}</TableCell><TableCell>{p.quantidade_minima}</TableCell><TableCell className="text-right font-semibold">{brl(p.quantidade * p.custo)}</TableCell></TableRow>
              ))}
              {estoque.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-zinc-500">Sem produtos</TableCell></TableRow>}
            </TableBody>
          </Table>
        )}

        <div className="mt-8 pt-4 border-t border-zinc-200 text-xs text-zinc-500 text-center">
          IDGraph — Sistema de Gestão para Gráficas · Relatório gerado automaticamente
        </div>
      </div>
    </div>
  );
}
