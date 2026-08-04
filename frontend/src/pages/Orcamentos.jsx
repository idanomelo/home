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
import { Plus, Trash2, ArrowRight, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const emptyItem = { descricao: "", quantidade: 1, valor_unitario: 0 };

export default function Orcamentos() {
  const [list, setList] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [open, setOpen] = useState(false);
  const [clienteId, setClienteId] = useState("");
  const [itens, setItens] = useState([{ ...emptyItem }]);
  const [desconto, setDesconto] = useState(0);
  const [validade, setValidade] = useState("");
  const [obs, setObs] = useState("");

  const load = async () => {
    const [o, c] = await Promise.all([api.get("/orcamentos"), api.get("/clientes")]);
    setList(o.data); setClientes(c.data);
  };
  useEffect(() => { load(); }, []);

  const addItem = () => setItens([...itens, { ...emptyItem }]);
  const rmItem = (i) => setItens(itens.filter((_, idx) => idx !== i));
  const setItem = (i, field, v) => {
    const copy = [...itens];
    copy[i] = { ...copy[i], [field]: field === "descricao" ? v : parseFloat(v || 0) };
    setItens(copy);
  };

  const subtotal = itens.reduce((s, i) => s + (i.quantidade || 0) * (i.valor_unitario || 0), 0);
  const total = Math.max(0, subtotal - (desconto || 0));

  const salvar = async () => {
    if (!clienteId) return toast.error("Selecione um cliente");
    if (itens.length === 0 || itens.some((i) => !i.descricao)) return toast.error("Adicione itens válidos");
    try {
      await api.post("/orcamentos", {
        cliente_id: clienteId, itens, desconto: desconto || 0, validade, observacoes: obs,
      });
      toast.success("Orçamento criado");
      setOpen(false); setClienteId(""); setItens([{ ...emptyItem }]); setDesconto(0); setValidade(""); setObs("");
      load();
    } catch { toast.error("Erro ao criar"); }
  };

  const alterarStatus = async (id, status) => {
    await api.put(`/orcamentos/${id}/status`, { status });
    load();
  };

  const converter = async (id) => {
    if (!window.confirm("Converter em pedido (OS)?")) return;
    await api.post(`/orcamentos/${id}/converter`);
    toast.success("Orçamento convertido em pedido");
    load();
  };

  const remove = async (id) => {
    if (!window.confirm("Excluir orçamento?")) return;
    await api.delete(`/orcamentos/${id}`);
    load();
  };

  const badgeColor = (s) => s === "aprovado" ? "bg-emerald-100 text-emerald-700"
    : s === "rejeitado" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700";

  return (
    <div className="space-y-6" data-testid="orcamentos-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Vendas</div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Orçamentos</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-orcamento-btn" className="bg-zinc-950 hover:bg-zinc-800 rounded-full h-11 px-5">
              <Plus size={16} className="mr-2" /> Novo Orçamento
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader><DialogTitle>Novo Orçamento</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div>
                <Label>Cliente</Label>
                <Select value={clienteId} onValueChange={setClienteId}>
                  <SelectTrigger data-testid="orcamento-cliente-select"><SelectValue placeholder="Selecione o cliente" /></SelectTrigger>
                  <SelectContent>
                    {clientes.map((c) => <SelectItem key={c.id} value={c.id}>{c.nome}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              <div className="border border-zinc-200 rounded-md">
                <div className="p-3 border-b border-zinc-200 text-xs uppercase tracking-widest font-bold text-zinc-500">Itens</div>
                <div className="p-3 space-y-2">
                  {itens.map((it, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2 items-end">
                      <div className="col-span-6"><Input placeholder="Descrição" value={it.descricao} onChange={(e) => setItem(i, "descricao", e.target.value)} /></div>
                      <div className="col-span-2"><Input type="number" placeholder="Qtd" value={it.quantidade} onChange={(e) => setItem(i, "quantidade", e.target.value)} /></div>
                      <div className="col-span-3"><Input type="number" placeholder="Vlr Unit." value={it.valor_unitario} onChange={(e) => setItem(i, "valor_unitario", e.target.value)} /></div>
                      <div className="col-span-1"><button onClick={() => rmItem(i)} className="p-2 text-red-600 hover:bg-red-50 rounded"><X size={14} /></button></div>
                    </div>
                  ))}
                  <Button variant="outline" size="sm" onClick={addItem}><Plus size={14} className="mr-1" /> Adicionar item</Button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div><Label>Desconto (R$)</Label><Input type="number" value={desconto} onChange={(e) => setDesconto(parseFloat(e.target.value || 0))} /></div>
                <div><Label>Validade</Label><Input type="date" value={validade} onChange={(e) => setValidade(e.target.value)} /></div>
              </div>
              <div><Label>Observações</Label><Textarea value={obs} onChange={(e) => setObs(e.target.value)} /></div>

              <div className="flex justify-between items-center border-t pt-3">
                <div className="text-sm text-zinc-500">Subtotal: <span className="font-semibold text-zinc-900">{brl(subtotal)}</span></div>
                <div className="text-lg font-bold" style={{ fontFamily: "Outfit, sans-serif" }}>Total: {brl(total)}</div>
              </div>
              <Button data-testid="save-orcamento-btn" onClick={salvar} className="w-full bg-zinc-950 hover:bg-zinc-800 rounded-full">Salvar orçamento</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="bg-white border-zinc-200 shadow-none overflow-hidden p-0">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Número</TableHead><TableHead>Cliente</TableHead><TableHead>Total</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 && <TableRow><TableCell colSpan={5} className="text-center py-10 text-zinc-500">Nenhum orçamento</TableCell></TableRow>}
              {list.map((o) => (
                <TableRow key={o.id} className="hover:bg-zinc-50">
                  <TableCell className="font-mono text-xs">{o.numero}</TableCell>
                  <TableCell className="font-medium">{o.cliente_nome}</TableCell>
                  <TableCell className="font-semibold">{brl(o.total)}</TableCell>
                  <TableCell><Badge className={`${badgeColor(o.status)} capitalize font-medium`}>{o.status}</Badge></TableCell>
                  <TableCell className="text-right space-x-1">
                    {o.status === "pendente" && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => alterarStatus(o.id, "aprovado")}>Aprovar</Button>
                        <Button size="sm" variant="outline" onClick={() => alterarStatus(o.id, "rejeitado")}>Rejeitar</Button>
                      </>
                    )}
                    {o.status !== "aprovado" && (
                      <Button size="sm" onClick={() => converter(o.id)} className="bg-[#00BFFF] hover:bg-[#0099cc] text-white">
                        <ArrowRight size={12} className="mr-1" /> Converter
                      </Button>
                    )}
                    <button onClick={() => remove(o.id)} className="p-1.5 hover:bg-red-50 text-red-600 rounded"><Trash2 size={14} /></button>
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
