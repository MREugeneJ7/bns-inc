import { Field, Overlay } from "./ui";
import { formatMoney } from "@/lib/format";

export type ModalAccount = {
  id: number;
  name: string;
  type: string;
  institution: string | null;
  balance: number;
};

/**
 * "¿De dónde sale el dinero?" — one form, the button you press picks the
 * account (or "fuera de yafta"). Works without JavaScript, like the rest of the app.
 */
export function GoalModal({
  goal,
  accounts,
  amount,
  back,
  currency,
  locale,
}: {
  goal: { id: number; name: string; savedAmount: number; targetAmount: number };
  accounts: ModalAccount[];
  amount: number | null;
  back: string;
  currency: string;
  locale: string;
}) {
  const money = (value: number) => formatMoney(value, currency, locale);
  const usable = accounts.filter((a) => a.type !== "credit");
  const credit = accounts.filter((a) => a.type === "credit");

  return (
    <Overlay
      title={`Aportar a «${goal.name}»`}
      subtitle={`Llevas ${money(goal.savedAmount)} de ${money(goal.targetAmount)}. Yafta no crea dinero de la nada.`}
      backHref={back}
    >
      <form method="post" action="/api/m/goal-contribute" className="space-y-5">
        <input type="hidden" name="id" value={goal.id} />
        <input type="hidden" name="back" value={back} />

        <Field
          label="Importe"
          hint="Positivo = aportar. Negativo = retirar de tu objetivo y devolverlo a la cuenta que elijas."
        >
          <input
            name="amount"
            type="number"
            step="0.01"
            required
            defaultValue={amount ?? ""}
            placeholder="ej. 50 o -20"
            className="field num"
          />
        </Field>

        <div>
          <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.12em] text-white/45">
            ¿De qué cuenta sale (o a cuál vuelve)?
          </p>
          {usable.length === 0 && (
            <p className="mb-2 text-xs text-amber-200/90">
              No tienes cuentas que sirvan para ahorrar. Crea una antes de decir que ahorras.
            </p>
          )}
          <div className="grid gap-2">
            {usable.map((account) => (
              <button
                key={account.id}
                type="submit"
                name="account"
                value={String(account.id)}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-left transition hover:border-brand-400/50 hover:bg-brand-500/10"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white/10 text-xs font-bold">
                  {account.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-white/90">{account.name}</span>
                  <span className="block truncate text-[11px] text-white/40">
                    {account.institution ?? "Sin banco"} · saldo {money(account.balance)}
                  </span>
                </span>
              </button>
            ))}

            <button
              type="submit"
              name="account"
              value="outside"
              className="flex items-center gap-3 rounded-xl border border-dashed border-amber-400/35 bg-amber-500/8 px-3 py-2.5 text-left transition hover:bg-amber-500/15"
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-500/20 text-base">🕳️</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-amber-100">Fuera de yafta</span>
                <span className="block text-[11px] text-amber-100/60">
                  No apunto de dónde sale. No me voy a meter en tus negocios turbios.
                </span>
              </span>
            </button>
          </div>
          {credit.length > 0 && (
            <p className="mt-2 text-[11px] text-white/35">
              Tarjetas de crédito ocultas: no ahorran, te endeudan.
            </p>
          )}
        </div>
      </form>
    </Overlay>
  );
}
