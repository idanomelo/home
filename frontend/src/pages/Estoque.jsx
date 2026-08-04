import { useEffect, useState } from "react";
import api, { brl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Minus, Trash2, ArrowUp, ArrowDown } from "lucide-react";
import { toast } from "sonner";

const empty = { nome: "", categoria: "papel", unidade: "un", quantidade: 0, quantidade_minima: 0, custo: 0, preco_venda: 0 };

export default function Estoque() {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [movOpen, setMovOpen] = useState(null);
  const [movQtd, setMovQtd] = useState(0);
  const [movTipo, setMovTipo] = useState("entrada");

  const load = async () => setList((await api.get("/estoque")).data);
  useEffect(() => { load(); }, []);

  const salvar = async () => {
    if (!form.nome) return toast.error("Nome é obrigatório");
    try {
      if (editId) await api.put(`/estoque/${editId}`, form);
      else await api.post("/estoque", form);
      toast.success("Produto salvo");
      setOpen(false); setForm(empty); setEditId(null); load();
    } catch { toast.error("Erro"); }
  };

  const remove = async (id) => {
    if (!window.confirm("Excluir produto?")) return;
    await api.delete(`/estoque/${id}`); load();
  };

  const movimentar = async () => {
    try {
      await api.post(`/estoque/${movOpen}/movimento`, { tipo: movTipo, quantidade: parseFloat(movQtd) || 0 });
      toast.success("Movimento registrado");
      setMovOpen(null); setMovQtd(0); load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro");
    }
  };

  return (
    <div className="space-y-6" data-testid="estoque-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Insumos</div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Estoque</h1>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setForm(empty); setEditId(null); } }}>
          <DialogTrigger asChild>
            <Button data-testid="add-produto-btn" className="bg-zinc-950 hover:bg-zinc-800 rounded-full h-11 px-5"><Plus size={16} className="mr-2" /> Novo Produto</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>{editId ? "Editar" : "Novo"} Produto</DialogTitle></DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label>Nome</Label><Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></div>
              <div><Label>Categoria</Label><Input value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })} /></div>
              <div><Label>Unidade</Label><Input value={form.unidade} onChange={(e) => setForm({ ...form, unidade: e.target.value })} /></div>
              <div><Label>Quantidade</Label><Input type="number" value={form.quantidade} onChange={(e) => setForm({ ...form, quantidade: parseFloat(e.target.value || 0) })} /></div>
              <div><Label>Qtd. Mínima</Label><Input type="number" value={form.quantidade_minima} onChange={(e) => setForm({ ...form, quantidade_minima: parseFloat(e.target.value || 0) })} /></div>
              <div><Label>Custo</Label><Input type="number" value={form.custo} onChange={(e) => setForm({ ...form, custo: parseFloat(e.target.value || 0) })} /></div>
              <div><Label>Preço Venda</Label><Input type="number" value={form.preco_venda} onChange={(e) => setForm({ ...form, preco_venda: parseFloat(e.target.value || 0) })} /></div>
            </div>
            <Button onClick={salvar} className="w-full bg-zinc-950 hover:bg-zinc-800 rounded-full">Salvar</Button>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="bg-white border-zinc-200 shadow-none p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produto</TableHead><TableHead>Categoria</TableHead><TableHead>Estoque</TableHead><TableHead>Custo</TableHead><TableHead>Venda</TableHead><TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.length === 0 && <TableRow><TableCell colSpan={6} className="text-center py-10 text-zinc-500">Nenhum produto</TableCell></TableRow>}
              {list.map((p) => (
                <TableRow key={p.id} className={`hover:bg-zinc-50 ${p.quantidade <= p.quantidade_minima ? "bg-amber-50" : ""}`}>
                  <TableCell className="font-medium">{p.nome}</TableCell>
                  <TableCell className="text-zinc-600 capitalize">{p.categoria}</TableCell>
                  <TableCell className="font-mono">
                    {p.quantidade} {p.unidade}
                    {p.quantidade <= p.quantidade_minima && <span className="text-amber-700 text-xs ml-2">(baixo)</span>}
                  </TableCell>
                  <TableCell>{brl(p.custo)}</TableCell>
                  <TableCell>{brl(p.preco_venda)}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <button onClick={() => { setMovOpen(p.id); setMovTipo("entrada"); }} className="p-1.5 hover:bg-emerald-50 text-emerald-700 rounded" title="Entrada"><ArrowUp size={14} /></button>
                    <button onClick={() => { setMovOpen(p.id); setMovTipo("saida"); }} className="p-1.5 hover:bg-red-50 text-red-700 rounded" title="Saída"><ArrowDown size={14} /></button>
                    <button onClick={() => remove(p.id)} className="p-1.5 hover:bg-red-50 text-red-600 rounded"><Trash2 size={14} /></button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={!!movOpen} onOpenChange={(v) => !v && setMovOpen(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Movimento de Estoque - {movTipo === "entrada" ? "Entrada" : "Saída"}</DialogTitle></DialogHeader>
          <Label>Quantidade</Label>
          <Input type="number" value={movQtd} onChange={(e) => setMovQtd(e.target.value)} />
          <Button onClick={movimentar} className="bg-zinc-950 hover:bg-zinc-800 rounded-full">Registrar</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
