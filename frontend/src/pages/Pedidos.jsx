import { useEffect, useState } from "react";
import api, { brl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Trash2, X, CreditCard, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const emptyItem = { descricao: "", quantidade: 1, valor_unitario: 0 };
const prodStatuses = ["aguardando", "imprimindo", "acabamento", "finalizado"];
const pagStatuses = ["pendente", "parcial", "pago"];

export default function Pedidos() {
  const [list, setList] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [open, setOpen] = useState(false);
  const [clienteId, setClienteId] = useState("");
  const [itens, setItens] = useState([{ ...emptyItem }]);
  const [desconto, setDesconto] = useState(0);
  const [prazo, setPrazo] = useState("");
  const [obs, setObs] = useState("");

  const load = async () => {
    const [p, c] = await Promise.all([api.get("/pedidos"), api.get("/clientes")]);
    setList(p.data); setClientes(c.data);
  };
  useEffect(() => { load(); }, []);

  const subtotal = itens.reduce((s, i) => s + (i.quantidade || 0) * (i.valor_unitario || 0), 0);
  const total = Math.max(0, subtotal - (desconto || 0));

  const salvar = async () => {
    if (!clienteId) return toast.error("Selecione um cliente");
    if (itens.some((i) => !i.descricao)) return toast.error("Itens inválidos");
    try {
      await api.post("/pedidos", { cliente_id: clienteId, itens, desconto, prazo_entrega: prazo, observacoes: obs });
      toast.success("Pedido criado");
      setOpen(false); setClienteId(""); setItens([{ ...emptyItem }]); setDesconto(0); setPrazo(""); setObs("");
      load();
    } catch { toast.error("Erro ao criar"); }
  };

  const alterarStatus = async (id, field, value) => {
    await api.put(`/pedidos/${id}/status`, { [field]: value });
    load();
  };
  const remove = async (id) => {
    if (!window.confirm("Excluir pedido?")) return;
    await api.delete(`/pedidos/${id}`);
    load();
  };

  const pagarStripe = async (id) => {
    try {
      const { data } = await api.post("/payments/checkout", {
        pedido_id: id,
        origin_url: window.location.origin,
      });
      window.location.href = data.checkout_url;
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro ao iniciar pagamento");
    }
  };

  const badgeProd = (s) => ({
    aguardando: "bg-zinc-100 text-zinc-700",
    imprimindo: "bg-cyan-100 text-cyan-800",
    acabamento: "bg-amber-100 text-amber-800",
    finalizado: "bg-emerald-100 text-emerald-800",
  })[s];

  const badgePag = (s) => ({
    pendente: "bg-red-100 text-red-700",
    parcial: "bg-amber-100 text-amber-700",
    pago: "bg-emerald-100 text-emerald-700",
  })[s];

  return (
    <div className="space-y-6" data-testid="pedidos-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Operação</div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Pedidos / OS</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-pedido-btn" className="bg-zinc-950 hover:bg-zinc-800 rounded-full h-11 px-5"><Plus size={16} className="mr-2" /> Novo Pedido</Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Novo Pedido / OS</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Cliente</Label>
                <Select value={clienteId} onValueChange={setClienteId}>
                  <SelectTrigger><SelectValue placeholder="Selecione" /></SelectTrigger>
                  <SelectContent>{clientes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="border rounded-md p-3 space-y-2">
                {itens.map((it, i) => (
                  <div key={i} className="grid grid-cols-12 gap-2">
                    <Input className="col-span-6" placeholder="Descrição" value={it.descricao} onChange={(e) => { const c = [...itens]; c[i].descricao = e.target.value; setItens(c); }} />
                    <Input className="col-span-2" type="number" placeholder="Qtd" value={it.quantidade} onChange={(e) => { const c = [...itens]; c[i].quantidade = parseFloat(e.target.value || 0); setItens(c); }} />
                    <Input className="col-span-3" type="number" placeholder="Vlr Unit." value={it.valor_unitario} onChange={(e) => { const c = [...itens]; c[i].valor_unitario = parseFloat(e.target.value || 0); setItens(c); }} />
                    <button className="col-span-1 text-red-600" onClick={() => setItens(itens.filter((_, x) => x !== i))}><X size={14} /></button>
                  </div>
                ))}
                <Button size="sm" variant="outline" onClick={() => setItens([...itens, { ...emptyItem }])}><Plus size={14} className="mr-1" /> Item</Button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div><Label>Desconto</Label><Input type="number" value={desconto} onChange={(e) => setDesconto(parseFloat(e.target.value || 0))} /></div>
                <div><Label>Prazo de entrega</Label><Input type="date" value={prazo} onChange={(e) => setPrazo(e.target.value)} /></div>
              </div>
              <div><Label>Observações</Label><Textarea value={obs} onChange={(e) => setObs(e.target.value)} /></div>
              <div className="flex justify-between border-t pt-3">
                <span className="text-sm text-zinc-500">Subtotal: {brl(subtotal)}</span>
                <span className="text-lg font-bold" style={{ fontFamily: "Outfit, sans-serif" }}>Total: {brl(total)}</span>
              </div>
              <Button data-testid="save-pedido-btn" onClick={salvar} className="w-full bg-zinc-950 hover:bg-zinc-800 rounded-full">Salvar Pedido</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="p-0 bg-white border-zinc-200 shadow-none overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead><TableHead>Cliente</TableHead><TableHead>Total</TableHead><TableHead>Produção</TableHead><TableHead>Pagamento</TableHead><TableHead>Prazo</TableHead><TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 && <TableRow><TableCell colSpan={7} className="text-center py-10 text-zinc-500">Nenhum pedido</TableCell></TableRow>}
              {list.map((p) => (
                <TableRow key={p.id} className="hover:bg-zinc-50">
                  <TableCell className="font-mono text-xs">{p.numero}</TableCell>
                  <TableCell className="font-medium">{p.cliente_nome}</TableCell>
                  <TableCell className="font-semibold">{brl(p.total)}</TableCell>
                  <TableCell>
                    <Select value={p.status_producao} onValueChange={(v) => alterarStatus(p.id, "status_producao", v)}>
                      <SelectTrigger className="h-8 w-36"><Badge className={`${badgeProd(p.status_producao)} capitalize`}>{p.status_producao}</Badge></SelectTrigger>
                      <SelectContent>{prodStatuses.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <Select value={p.status_pagamento} onValueChange={(v) => alterarStatus(p.id, "status_pagamento", v)}>
                      <SelectTrigger className="h-8 w-32"><Badge className={`${badgePag(p.status_pagamento)} capitalize`}>{p.status_pagamento}</Badge></SelectTrigger>
                      <SelectContent>{pagStatuses.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-xs text-zinc-600">{p.prazo_entrega}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <button
                      data-testid={`print-os-${p.id}`}
                      onClick={() => window.open(`/os/${p.id}/imprimir`, "_blank")}
                      className="p-1.5 hover:bg-zinc-100 rounded inline-block align-middle"
                      title="Imprimir OS"
                    >
                      <Printer size={14} />
                    </button>
                    {p.status_pagamento !== "pago" && (
                      <Button
                        size="sm"
                        data-testid={`pay-pedido-${p.id}`}
                        onClick={() => pagarStripe(p.id)}
                        className="bg-[#635BFF] hover:bg-[#4d47cc] text-white h-8"
                      >
                        <CreditCard size={12} className="mr-1" /> Pagar
                      </Button>
                    )}
                    <button onClick={() => remove(p.id)} className="p-1.5 hover:bg-red-50 text-red-600 rounded inline-block align-middle"><Trash2 size={14} /></button>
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
