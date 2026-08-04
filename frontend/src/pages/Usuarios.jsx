import { useEffect, useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2, KeyRound, ShieldCheck } from "lucide-react";
import { toast } from "sonner";

const empty = { name: "", email: "", password: "", role: "user" };

export default function Usuarios() {
  const { user } = useAuth();
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [pwdOpen, setPwdOpen] = useState(null);
  const [newPwd, setNewPwd] = useState("");

  const load = async () => setList((await api.get("/users")).data);
  useEffect(() => { load(); }, []);

  const salvar = async () => {
    if (!form.name || !form.email || !form.password) return toast.error("Preencha todos os campos");
    try {
      await api.post("/users", form);
      toast.success("Usuário criado");
      setOpen(false); setForm(empty); load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro ao criar");
    }
  };

  const remover = async (id) => {
    if (!window.confirm("Excluir este usuário?")) return;
    try {
      await api.delete(`/users/${id}`);
      toast.success("Usuário removido"); load();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro");
    }
  };

  const trocarSenha = async () => {
    if (!newPwd || newPwd.length < 4) return toast.error("Senha muito curta");
    try {
      await api.put(`/users/${pwdOpen}/password`, { password: newPwd });
      toast.success("Senha atualizada");
      setPwdOpen(null); setNewPwd("");
    } catch (e) {
      toast.error(e.response?.data?.detail || "Erro");
    }
  };

  return (
    <div className="space-y-6" data-testid="usuarios-page">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <div className="text-xs uppercase tracking-[0.2em] font-bold text-zinc-500">Administração</div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tighter mt-2" style={{ fontFamily: "Outfit, sans-serif" }}>Usuários</h1>
          <p className="text-zinc-500 mt-2">Somente administradores podem gerenciar contas do sistema</p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setForm(empty); }}>
          <DialogTrigger asChild>
            <Button data-testid="add-user-btn" className="bg-zinc-950 hover:bg-zinc-800 rounded-full h-11 px-5">
              <Plus size={16} className="mr-2" /> Novo Usuário
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Novo Usuário</DialogTitle></DialogHeader>
            <div className="space-y-3">
              <div><Label>Nome</Label><Input data-testid="user-name-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
              <div><Label>Email</Label><Input data-testid="user-email-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>Senha</Label><Input data-testid="user-password-input" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
              <div>
                <Label>Papel</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">Operador</SelectItem>
                    <SelectItem value="admin">Administrador</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button data-testid="save-user-btn" onClick={salvar} className="w-full bg-zinc-950 hover:bg-zinc-800 rounded-full">Criar usuário</Button>
          </DialogContent>
        </Dialog>
      </div>

      <Card className="bg-white border-zinc-200 shadow-none p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead><TableHead>Email</TableHead><TableHead>Papel</TableHead><TableHead>Criado</TableHead><TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.map((u) => (
                <TableRow key={u.id} className="hover:bg-zinc-50">
                  <TableCell className="font-medium">
                    {u.name} {u.id === user?.id && <span className="text-xs text-zinc-500 ml-1">(você)</span>}
                  </TableCell>
                  <TableCell className="text-zinc-600">{u.email}</TableCell>
                  <TableCell>
                    {u.role === "admin"
                      ? <Badge className="bg-[#E00073] text-white"><ShieldCheck size={12} className="mr-1" /> Admin</Badge>
                      : <Badge className="bg-zinc-100 text-zinc-700">Operador</Badge>}
                  </TableCell>
                  <TableCell className="text-xs text-zinc-500">{u.created_at?.slice(0, 10)}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <button data-testid={`change-pwd-${u.id}`} onClick={() => setPwdOpen(u.id)} className="p-1.5 hover:bg-zinc-100 rounded" title="Trocar senha"><KeyRound size={14} /></button>
                    {u.id !== user?.id && (
                      <button data-testid={`delete-user-${u.id}`} onClick={() => remover(u.id)} className="p-1.5 hover:bg-red-50 text-red-600 rounded"><Trash2 size={14} /></button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={!!pwdOpen} onOpenChange={(v) => !v && (setPwdOpen(null), setNewPwd(""))}>
        <DialogContent>
          <DialogHeader><DialogTitle>Trocar senha</DialogTitle></DialogHeader>
          <Label>Nova senha</Label>
          <Input type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} />
          <Button onClick={trocarSenha} className="bg-zinc-950 hover:bg-zinc-800 rounded-full">Salvar</Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}
