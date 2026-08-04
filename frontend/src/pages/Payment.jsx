import { useEffect, useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import api, { brl } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Logo } from "@/components/Logo";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";

const MAX_TRIES = 6;

export default function PaymentSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const [status, setStatus] = useState("pending");
  const [tries, setTries] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (!sessionId) return;
    if (status === "paid" || tries >= MAX_TRIES) return;
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get(`/payments/status/${sessionId}`);
        setStatus(data.payment_status);
      } catch { /* ignore */ }
      setTries((n) => n + 1);
    }, 2000);
    return () => clearTimeout(t);
  }, [sessionId, tries, status]);

  const timedOut = tries >= MAX_TRIES && status !== "paid";

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-6">
      <Card className="max-w-md w-full p-10 bg-white border-zinc-200 shadow-none">
        <Logo />
        <div className="mt-10 text-center">
          {status === "paid" ? (
            <>
              <CheckCircle2 size={64} className="mx-auto text-emerald-500" strokeWidth={1.5} />
              <h1 className="text-3xl font-bold tracking-tighter mt-6" style={{ fontFamily: "Outfit, sans-serif" }}>Pagamento aprovado</h1>
              <p className="text-zinc-500 mt-2">O pedido foi marcado como pago no sistema.</p>
            </>
          ) : timedOut ? (
            <>
              <XCircle size={64} className="mx-auto text-amber-500" strokeWidth={1.5} />
              <h1 className="text-3xl font-bold tracking-tighter mt-6" style={{ fontFamily: "Outfit, sans-serif" }}>Aguardando confirmação</h1>
              <p className="text-zinc-500 mt-2">Estamos aguardando a confirmação do Stripe. Verifique o status na tela de Financeiro.</p>
            </>
          ) : (
            <>
              <Loader2 size={64} className="mx-auto text-[#00BFFF] animate-spin" strokeWidth={1.5} />
              <h1 className="text-3xl font-bold tracking-tighter mt-6" style={{ fontFamily: "Outfit, sans-serif" }}>Confirmando pagamento...</h1>
              <p className="text-zinc-500 mt-2">Isso leva apenas alguns segundos.</p>
            </>
          )}
          <Button
            data-testid="back-to-dashboard-btn"
            onClick={() => navigate("/")}
            className="mt-8 bg-zinc-950 hover:bg-zinc-800 rounded-full w-full"
          >
            Voltar ao Dashboard
          </Button>
        </div>
      </Card>
    </div>
  );
}

export function PaymentCancel() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-6">
      <Card className="max-w-md w-full p-10 bg-white border-zinc-200 shadow-none">
        <Logo />
        <div className="mt-10 text-center">
          <XCircle size={64} className="mx-auto text-red-500" strokeWidth={1.5} />
          <h1 className="text-3xl font-bold tracking-tighter mt-6" style={{ fontFamily: "Outfit, sans-serif" }}>Pagamento cancelado</h1>
          <p className="text-zinc-500 mt-2">O pagamento não foi concluído. Você pode tentar novamente pela tela de Pedidos.</p>
          <Link to="/pedidos">
            <Button className="mt-8 bg-zinc-950 hover:bg-zinc-800 rounded-full w-full">Voltar aos pedidos</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
