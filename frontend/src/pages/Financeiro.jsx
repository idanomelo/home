import { useEffect, useState } from "react";
import api, { brl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Check, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";

const empty = { descricao: "", tipo: "receber", valor: 0, vencimento: "", categoria: "geral" };

export default function Financeiro() {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [filtro, setFiltro] = useState("todos");

  const load = async () => setList((await api.get("/financeiro")).data);
  useEffect(() => { load(); }, []);

  const salvar = async () => {
    if (!form.descricao || !form.vencimento) return toast.error("Preencha os campos");
    try {
      await api.post("/financeiro", form);
      toast.success("Lançamento criado");
      setOpen(false); setForm(empty); load();
    } catch { toast.error("Erro"); }
  };

  const pagar = async (id) => { await api.put(`/financeiro/${id}/pagar`); load(); toast.success("Marcado como pago"); };
  const remove = async (id) => { if (!window.confirm("Excluir?")) return; await api.delete(`/financeiro/${id}`); load(); };

  const filtrada = list.filter((l) => {
    if (filtro === "receber") return l.tipo === "receber" && !l.pago;
    if (filtro === "pagar") return l.tipo === "pagar" && !l.pago;
    if (filtro === "pagos") return l.pago;
    return true;
  });

  const totalReceber = list.filter((l) => l.tipo === "receber" && !l.pago).reduce((s, l) => s + l.valor, 0);
  const totalPagar = list.filter((l) => l.tipo === "pagar" && !l.pago).reduce((s, l) => s + l.valor, 0);

  return (
    <div className="space-y-6" data-testid="financeiro-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Contas</div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Financeiro</h1>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button data-testid="add-financeiro-btn" className="bg-zinc-950 hover:bg-zinc-800 rounded-full h-11 px-5"><Plus size={16} className="mr-2" /> Novo Lançamento</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Novo Lançamento</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Descrição</Label><Input value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Tipo</Label>
                  <Select value={form.tipo} onValueChange={(v) => setForm({ ...form, tipo: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="receber">A Receber</SelectItem>
                      <SelectItem value="pagar">A Pagar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>Valor</Label><Input type="number" value={form.valor} onChange={(e) => setForm({ ...form, valor: parseFloat(e.target.value || 0) })} /></div>
                <div><Label>Vencimento</Label><Input type="date" value={form.vencimento} onChange={(e) => setForm({ ...form, vencimento: e.target.value })} /></div>
                <div><Label>Categoria</Label><Input value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} /></div>
              </div>
            </div>
            <Button onClick={salvar} className="w-full bg-zinc-950 hover:bg-zinc-800 rounded-full">Salvar</Button>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="p-5 border-zinc-200 shadow-none bg-white">
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-emerald-600">A Receber</div>
          <div className="text-3xl font-bold mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>{brl(totalReceber)}</div>
        </Card>
        <Card className="p-5 border-zinc-200 shadow-none bg-white">
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-red-600">A Pagar</div>
          <div className="text-3xl font-bold mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>{brl(totalPagar)}</div>
        </Card>
      </div>

      <div className="flex gap-2 flex-wrap">
        {[{ k: "todos", l: "Todos" }, { k: "receber", l: "A Receber" }, { k: "pagar", l: "A Pagar" }, { k: "pagos", l: "Pagos" }].map((f) => (
          <button
            key={f.k}
            onClick={() => setFiltro(f.k)}
            data-testid={`filter-${f.k}`}
            className={`px-4 py-1.5 rounded-full text-xs font-semibold ${filtro === f.k ? "bg-zinc-950 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}
          >{f.l}</button>
        ))}
      </div>

      <Card className="bg-white border-zinc-200 shadow-none p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Descrição</TableHead><TableHead>Tipo</TableHead><TableHead>Valor</TableHead><TableHead>Vencimento</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtrada.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-10 text-zinc-500">Nenhum lançamento</TableCell></TableRow>}
              {filtrada.map((l) => (
                <TableRow key={l.id} className="hover:bg-zinc-50">
                  <TableCell className="font-medium">{l.descricao}</TableCell>
                  <TableCell>
                    <Badge className={l.tipo === "receber" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}>
                      {l.tipo === "receber" ? "Receber" : "Pagar"}
                    </Badge>
                  </TableCell>
                  <TableCell className="font-semibold">{brl(l.valor)}</TableCell>
                  <TableCell className="text-zinc-600">{l.vencimento}</TableCell>
                  <TableCell>{l.pago ? <Badge className="bg-emerald-100 text-emerald-700">Pago</Badge> : <Badge className="bg-amber-100 text-amber-700">Pendente</Badge>}</TableCell>
                  <TableCell className="text-right space-x-1">
                    {!l.pago && <button onClick={() => pagar(l.id)} className="p-1.5 hover:bg-emerald-50 text-emerald-700 rounded" title="Marcar pago"><Check size={14} /></button>}
                    <button onClick={() => remove(l.id)} className="p-1.5 hover:bg-red-50 text-red-600 rounded"><Trash2 size={14} /></button>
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
