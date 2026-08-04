import { useEffect, useState } from "react";
import api from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Pencil, Trash2, Search } from "lucide-react";
import { toast } from "sonner";

const empty = { nome: "", email: "", telefone: "", documento: "", endereco: "", cidade: "", observacoes: "" };

export default function Clientes() {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [q, setQ] = useState("");

  const load = async () => {
    const { data } = await api.get("/clientes");
    setList(data);
  };
  useEffect(() => { load(); }, []);

  const save = async () => {
    if (!form.nome.trim()) return toast.error("Nome é obrigatório");
    try {
      if (editId) {
        await api.put(`/clientes/${editId}`, form);
        toast.success("Cliente atualizado");
      } else {
        await api.post("/clientes", form);
        toast.success("Cliente criado");
      }
      setOpen(false); setForm(empty); setEditId(null);
      load();
    } catch (e) {
      toast.error("Erro ao salvar");
    }
  };

  const edit = (c) => { setForm(c); setEditId(c.id); setOpen(true); };
  const remove = async (id) => {
    if (!window.confirm("Excluir este cliente?")) return;
    await api.delete(`/clientes/${id}`);
    toast.success("Cliente excluído");
    load();
  };

  const filtered = list.filter((c) =>
    (c.nome + " " + (c.email || "") + " " + (c.documento || "")).toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="space-y-6" data-testid="clientes-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Cadastro</div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter text-zinc-950 mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Clientes</h1>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { setForm(empty); setEditId(null); } }}>
          <DialogTrigger asChild>
            <Button data-testid="add-cliente-btn" className="bg-zinc-950 hover:bg-zinc-800 rounded-full h-11 px-5">
              <Plus size={16} className="mr-2" /> Novo Cliente
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader><DialogTitle>{editId ? "Editar" : "Novo"} Cliente</DialogTitle></DialogHeader>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><Label>Nome</Label><Input data-testid="cliente-nome-input" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></div>
              <div><Label>Email</Label><Input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Telefone</Label><Input value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} /></div>
              <div><Label>CPF/CNPJ</Label><Input value={form.documento} onChange={(e) => setForm({ ...form, documento: e.target.value })} /></div>
              <div><Label>Cidade</Label><Input value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} /></div>
              <div className="col-span-2"><Label>Endereço</Label><Input value={form.endereco} onChange={(e) => setForm({ ...form, endereco: e.target.value })} /></div>
              <div className="col-span-2"><Label>Observações</Label><Textarea value={form.observacoes} onChange={(e) => setForm({ ...form, observacoes: e.target.value })} /></div>
            </div>
            <Button data-testid="save-cliente-btn" onClick={save} className="bg-zinc-950 hover:bg-zinc-800 rounded-full">Salvar</Button>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="p-0 bg-white border-zinc-200 shadow-none overflow-hidden">
        <div className="p-4 border-b border-zinc-200 flex items-center gap-2">
          <Search size={16} className="text-zinc-400" />
          <Input placeholder="Buscar cliente..." value={q} onChange={(e) => setQ(e.target.value)} className="border-0 focus-visible:ring-0" />
        </div>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead><TableHead>Email</TableHead><TableHead>Telefone</TableHead><TableHead>Doc.</TableHead><TableHead>Cidade</TableHead><TableHead className="w-24 text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center py-10 text-zinc-500">Nenhum cliente encontrado</TableCell></TableRow>
              )}
              {filtered.map((c) => (
                <TableRow key={c.id} className="hover:bg-zinc-50">
                  <TableCell className="font-medium">{c.nome}</TableCell>
                  <TableCell className="text-zinc-600">{c.email}</TableCell>
                  <TableCell className="text-zinc-600">{c.telefone}</TableCell>
                  <TableCell className="text-zinc-600 font-mono text-xs">{c.documento}</TableCell>
                  <TableCell className="text-zinc-600">{c.cidade}</TableCell>
                  <TableCell className="text-right">
                    <button data-testid={`edit-cliente-${c.id}`} onClick={() => edit(c)} className="p-1.5 hover:bg-zinc-100 rounded"><Pencil size={14} /></button>
                    <button data-testid={`delete-cliente-${c.id}`} onClick={() => remove(c.id)} className="p-1.5 hover:bg-red-50 text-red-600 rounded ml-1"><Trash2 size={14} /></button>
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
