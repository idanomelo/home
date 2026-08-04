import { useEffect, useMemo, useState } from "react";
import api, { brl } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Printer, FileText, Filter } from "lucide-react";
import { Logo } from "@/components/Logo";
import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, CartesianGrid, Cell } from "recharts";

const REPORTS = [
  { key: "vendas", label: "Vendas por Cliente" },
  { key: "producao", label: "Produção Detalhada" },
  { key: "financeiro", label: "Fluxo de Caixa" },
  { key: "estoque", label: "Posição de Estoque" },
];

const CMYK = ["#00BFFF", "#E00073", "#FFC107", "#18181B"];

function inRange(dateStr, from, to) {
  if (!dateStr) return true;
  const d = dateStr.slice(0, 10);
  if (from && d < from) return false;
  if (to && d > to) return false;
  return true;
}

export default function Relatorios() {
  const [active, setActive] = useState("vendas");
  const [pedidos, setPedidos] = useState([]);
  const [financeiro, setFinanceiro] = useState([]);
  const [estoque, setEstoque] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [clienteId, setClienteId] = useState("todos");

  useEffect(() => {
    Promise.all([
      api.get("/pedidos"), api.get("/financeiro"),
      api.get("/estoque"), api.get("/clientes"),
    ]).then(([p, f, e, c]) => {
      setPedidos(p.data); setFinanceiro(f.data); setEstoque(e.data); setClientes(c.data);
    });
  }, []);

  const setPreset = (preset) => {
    const now = new Date();
    if (preset === "mes") {
      setFrom(new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10));
      setTo(now.toISOString().slice(0, 10));
    } else if (preset === "mes_anterior") {
      const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const last = new Date(now.getFullYear(), now.getMonth(), 0);
      setFrom(first.toISOString().slice(0, 10)); setTo(last.toISOString().slice(0, 10));
    } else if (preset === "30d") {
      const past = new Date(now); past.setDate(past.getDate() - 30);
      setFrom(past.toISOString().slice(0, 10)); setTo(now.toISOString().slice(0, 10));
    } else if (preset === "ano") {
      setFrom(`${now.getFullYear()}-01-01`); setTo(now.toISOString().slice(0, 10));
    } else {
      setFrom(""); setTo("");
    }
  };

  const pedidosFiltrados = useMemo(() => pedidos.filter((p) =>
    inRange(p.created_at, from, to) && (clienteId === "todos" || p.cliente_id === clienteId)
  ), [pedidos, from, to, clienteId]);

  const financeiroFiltrado = useMemo(() => financeiro.filter((f) => {
    if (!inRange(f.vencimento, from, to) && !inRange(f.data_pagamento, from, to)) return false;
    if (clienteId !== "todos" && f.pedido_id) {
      const pedido = pedidos.find((p) => p.id === f.pedido_id);
      if (!pedido || pedido.cliente_id !== clienteId) return false;
    }
    if (clienteId !== "todos" && !f.pedido_id) return false;
    return true;
  }), [financeiro, pedidos, from, to, clienteId]);

  const vendasPorCliente = useMemo(() => {
    const relevantClientes = clienteId === "todos" ? clientes : clientes.filter((c) => c.id === clienteId);
    return relevantClientes.map((c) => ({
      nome: c.nome,
      total: pedidosFiltrados.filter((p) => p.cliente_id === c.id).reduce((s, p) => s + p.total, 0),
      qtd: pedidosFiltrados.filter((p) => p.cliente_id === c.id).length,
    })).filter((v) => v.qtd > 0).sort((a, b) => b.total - a.total);
  }, [clientes, pedidosFiltrados, clienteId]);

  const totalReceber = financeiroFiltrado.filter((f) => f.tipo === "receber" && !f.pago).reduce((s, f) => s + f.valor, 0);
  const totalPagar = financeiroFiltrado.filter((f) => f.tipo === "pagar" && !f.pago).reduce((s, f) => s + f.valor, 0);
  const totalRecebido = financeiroFiltrado.filter((f) => f.tipo === "receber" && f.pago).reduce((s, f) => s + f.valor, 0);
  const totalPago = financeiroFiltrado.filter((f) => f.tipo === "pagar" && f.pago).reduce((s, f) => s + f.valor, 0);

  const clienteAtivo = clienteId === "todos" ? null : clientes.find((c) => c.id === clienteId);
  const rangeLabel = from || to ? `${from || "início"} → ${to || "hoje"}` : "todo o período";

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

      {/* Filters */}
      <Card className="bg-white border-zinc-200 shadow-none p-5 no-print" data-testid="report-filters">
        <div className="flex items-center gap-2 mb-4">
          <Filter size={14} className="text-zinc-500" />
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Filtros</div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <Label className="text-xs">De</Label>
            <Input data-testid="report-date-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Até</Label>
            <Input data-testid="report-date-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
          <div>
            <Label className="text-xs">Cliente</Label>
            <Select value={clienteId} onValueChange={setClienteId}>
              <SelectTrigger data-testid="report-cliente-select"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os clientes</SelectItem>
                {clientes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label className="text-xs">Atalhos</Label>
            <Select onValueChange={setPreset}>
              <SelectTrigger data-testid="report-preset-select"><SelectValue placeholder="Selecionar período" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="mes">Este mês</SelectItem>
                <SelectItem value="mes_anterior">Mês anterior</SelectItem>
                <SelectItem value="30d">Últimos 30 dias</SelectItem>
                <SelectItem value="ano">Este ano</SelectItem>
                <SelectItem value="todos">Todos os períodos</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </Card>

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
            <div className="text-xs text-zinc-600 mt-2">
              Período: <strong>{rangeLabel}</strong>
              {clienteAtivo && <> · Cliente: <strong>{clienteAtivo.nome}</strong></>}
            </div>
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
                  <Bar dataKey="total">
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
                {vendasPorCliente.length === 0 && <TableRow><TableCell colSpan={3} className="text-center text-zinc-500 py-6">Sem dados no período</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}

        {active === "producao" && (
          <Table>
            <TableHeader><TableRow><TableHead>Nº</TableHead><TableHead>Cliente</TableHead><TableHead>Status</TableHead><TableHead>Prazo</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader>
            <TableBody>
              {pedidosFiltrados.map((p) => (
                <TableRow key={p.id}><TableCell className="font-mono text-xs">{p.numero}</TableCell><TableCell>{p.cliente_nome}</TableCell><TableCell className="capitalize">{p.status_producao}</TableCell><TableCell>{p.prazo_entrega}</TableCell><TableCell className="text-right font-semibold">{brl(p.total)}</TableCell></TableRow>
              ))}
              {pedidosFiltrados.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-zinc-500">Sem pedidos no período</TableCell></TableRow>}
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
                {financeiroFiltrado.map((f) => (
                  <TableRow key={f.id}><TableCell>{f.descricao}</TableCell><TableCell className="capitalize">{f.tipo}</TableCell><TableCell>{f.vencimento}</TableCell><TableCell>{f.pago ? "Pago" : "Pendente"}</TableCell><TableCell className="text-right font-semibold">{brl(f.valor)}</TableCell></TableRow>
                ))}
                {financeiroFiltrado.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-6 text-zinc-500">Sem lançamentos no período</TableCell></TableRow>}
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
