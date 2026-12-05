import { AppLink as Link } from "@/components/AppLink";
import { ACCOUNT_TYPES } from "@/lib/format";
import { Field } from "./ui";
import { LocationField } from "./LocationField";

type AccountOption = { id: number; name: string };
type CategoryOption = { id: number; name: string; icon: string; kind: string };

function Actions({ submitLabel, cancelHref }: { submitLabel: string; cancelHref?: string }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <button type="submit" className="btn btn-primary flex-1">
        {submitLabel}
      </button>
      {cancelHref && (
        <Link href={cancelHref} className="btn btn-ghost">
          Cancelar
        </Link>
      )}
    </div>
  );
}

function ColorPicker({ colors, value }: { colors: string[]; value: string }) {
  const options = colors.includes(value) ? colors : [value, ...colors];
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((color) => (
        <label key={color} className="cursor-pointer">
          <input type="radio" name="color" value={color} defaultChecked={value === color} className="peer sr-only" />
          <span
            className="block h-8 w-8 rounded-xl ring-1 ring-white/15 transition peer-checked:scale-110 peer-checked:ring-2 peer-checked:ring-white"
            style={{ background: color }}
          />
        </label>
      ))}
    </div>
  );
}

/* ------------------------------- transaction ------------------------------- */

export type TransactionInitial = {
  id?: number;
  type?: string;
  amount?: number | null;
  date?: string;
  accountId?: number | null;
  transferAccountId?: number | null;
  categoryId?: number | null;
  description?: string;
  merchant?: string | null;
  location?: string | null;
  notes?: string | null;
};

export function TransactionForm({
  accounts,
  categories,
  initial = {},
  back,
  submitLabel,
  cancelHref,
}: {
  accounts: AccountOption[];
  categories: CategoryOption[];
  initial?: TransactionInitial;
  back: string;
  submitLabel: string;
  cancelHref?: string;
}) {
  const expense = categories.filter((c) => c.kind === "expense");
  const income = categories.filter((c) => c.kind === "income");
  const type = initial.type ?? "expense";
  return (
    <form method="post" action="/api/m/transaction-save" className="space-y-4">
      {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="back" value={back} />

      <div className="grid grid-cols-3 gap-2">
        {[
          { value: "expense", label: "Gasto", icon: "↓" },
          { value: "income", label: "Ingreso", icon: "↑" },
          { value: "transfer", label: "Transferencia", icon: "⇄" },
        ].map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-sm transition has-checked:border-brand-500/60 has-checked:bg-brand-500/15 has-checked:text-white"
          >
            <input type="radio" name="type" value={option.value} defaultChecked={type === option.value} className="sr-only" />
            <span className="text-xs">{option.icon}</span>
            {option.label}
          </label>
        ))}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Importe">
          <input
            name="amount"
            type="number"
            step="0.01"
            min="0.01"
            required
            defaultValue={initial.amount ?? ""}
            placeholder="0.00"
            className="field num"
          />
        </Field>
        <Field label="Fecha">
          <input name="date" type="date" defaultValue={initial.date ?? ""} required className="field" />
        </Field>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cuenta">
          <select name="accountId" defaultValue={initial.accountId ?? accounts[0]?.id ?? ""} className="field">
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Cuenta destino" hint="Solo para transferencias">
          <select name="transferAccountId" defaultValue={initial.transferAccountId ?? ""} className="field">
            <option value="">—</option>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field label="Categoría" hint="Se ignora en transferencias">
        <select name="categoryId" defaultValue={initial.categoryId ?? ""} className="field">
          <option value="">Sin categoría</option>
          <optgroup label="Gasto">
            {expense.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </optgroup>
          <optgroup label="Ingreso">
            {income.map((c) => (
              <option key={c.id} value={c.id}>
                {c.icon} {c.name}
              </option>
            ))}
          </optgroup>
        </select>
      </Field>

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Concepto">
          <input name="description" defaultValue={initial.description ?? ""} placeholder="Ej. Compra semanal" maxLength={160} className="field" />
        </Field>
        <Field label="Comercio / emisor">
          <input name="merchant" defaultValue={initial.merchant ?? ""} placeholder="Ej. Mercadona" maxLength={120} className="field" />
        </Field>
        <Field label="Ciudad / lugar">
          <LocationField
            name="location"
            defaultValue={initial.location ?? ""}
            placeholder="Ej. La Orotava, Williston, Tokio…"
          />
        </Field>
      </div>

      <Field label="Notas">
        <textarea name="notes" defaultValue={initial.notes ?? ""} rows={2} maxLength={500} className="field resize-none" />
      </Field>

      <Actions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}

/* --------------------------------- account --------------------------------- */

const ACCOUNT_COLORS = ["#6366f1", "#22d3ee", "#10b981", "#f43f5e", "#f59e0b", "#a855f7", "#ec4899"];

export function AccountForm({
  initial,
  back,
  defaultCurrency,
  submitLabel,
  cancelHref,
}: {
  initial?: {
    id: number;
    name: string;
    type: string;
    institution: string | null;
    currency: string;
    startingBalance: number;
    color: string;
  };
  back: string;
  defaultCurrency: string;
  submitLabel: string;
  cancelHref?: string;
}) {
  return (
    <form method="post" action="/api/m/account-save" className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="back" value={back} />
      <Field label="Nombre">
        <input name="name" required maxLength={80} defaultValue={initial?.name ?? ""} placeholder="Ej. Cuenta nómina" className="field" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Tipo">
          <select name="type" defaultValue={initial?.type ?? "checking"} className="field">
            {ACCOUNT_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Moneda">
          <input name="currency" defaultValue={initial?.currency ?? defaultCurrency} maxLength={3} placeholder="EUR" className="field uppercase" />
        </Field>
      </div>
      <Field label="Banco / entidad">
        <input name="institution" maxLength={80} defaultValue={initial?.institution ?? ""} placeholder="Opcional" className="field" />
      </Field>
      <Field label="Saldo inicial" hint="Usa valores negativos para deudas (tarjetas, préstamos…)">
        <input name="startingBalance" type="number" step="0.01" defaultValue={initial?.startingBalance ?? 0} className="field num" />
      </Field>
      <Field label="Color">
        <ColorPicker colors={ACCOUNT_COLORS} value={initial?.color ?? ACCOUNT_COLORS[0]} />
      </Field>
      <Actions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}

/* -------------------------------- category --------------------------------- */

const CATEGORY_COLORS = ["#6366f1", "#22c55e", "#f43f5e", "#38bdf8", "#a855f7", "#eab308", "#14b8a6", "#ec4899", "#f97316", "#64748b"];
const CATEGORY_ICONS = ["🛒", "🍽️", "🏠", "🚗", "🎬", "💊", "📺", "🛍️", "📚", "🐶", "🎁", "✨", "💼", "💻", "📈", "↩️", "☕", "🧾", "✈️", "🎓"];

export function CategoryForm({
  initial,
  back,
  defaultKind = "expense",
  submitLabel,
  cancelHref,
}: {
  initial?: { id: number; name: string; kind: string; icon: string; color: string };
  back: string;
  defaultKind?: string;
  submitLabel: string;
  cancelHref?: string;
}) {
  const currentIcon = initial?.icon ?? CATEGORY_ICONS[0];
  const icons = CATEGORY_ICONS.includes(currentIcon) ? CATEGORY_ICONS : [currentIcon, ...CATEGORY_ICONS];
  return (
    <form method="post" action="/api/m/category-save" className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="back" value={back} />
      <Field label="Nombre">
        <input name="name" required maxLength={60} defaultValue={initial?.name ?? ""} placeholder="Ej. Supermercado" className="field" />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        {[
          { value: "expense", label: "Gasto" },
          { value: "income", label: "Ingreso" },
        ].map((option) => (
          <label
            key={option.value}
            className="flex cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm transition has-checked:border-brand-500/60 has-checked:bg-brand-500/15 has-checked:text-white"
          >
            <input
              type="radio"
              name="kind"
              value={option.value}
              defaultChecked={(initial?.kind ?? defaultKind) === option.value}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
      <Field label="Icono">
        <div className="flex flex-wrap gap-1.5">
          {icons.map((icon) => (
            <label key={icon} className="cursor-pointer">
              <input type="radio" name="icon" value={icon} defaultChecked={currentIcon === icon} className="peer sr-only" />
              <span className="grid h-9 w-9 place-items-center rounded-lg border border-white/8 bg-white/5 text-base transition peer-checked:border-brand-400 peer-checked:bg-brand-500/20">
                {icon}
              </span>
            </label>
          ))}
        </div>
      </Field>
      <Field label="…o escribe otro emoji" hint="Si lo rellenas, gana a la selección de arriba">
        <input name="iconCustom" maxLength={8} placeholder="🦄" className="field" />
      </Field>
      <Field label="Color">
        <ColorPicker colors={CATEGORY_COLORS} value={initial?.color ?? CATEGORY_COLORS[0]} />
      </Field>
      <Actions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}

/* ---------------------------------- goal ----------------------------------- */

const GOAL_COLORS = ["#22d3ee", "#a855f7", "#f59e0b", "#10b981", "#f43f5e", "#6366f1", "#ec4899"];

export function GoalForm({
  initial,
  back,
  submitLabel,
  cancelHref,
}: {
  initial?: { id: number; name: string; targetAmount: number; savedAmount: number; targetDate: string | null; color: string };
  back: string;
  submitLabel: string;
  cancelHref?: string;
}) {
  return (
    <form method="post" action="/api/m/goal-save" className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="back" value={back} />
      <Field label="Nombre">
        <input name="name" required maxLength={80} defaultValue={initial?.name ?? ""} placeholder="Ej. Fondo de emergencia" className="field" />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Importe objetivo">
          <input type="number" step="0.01" min="1" required name="targetAmount" defaultValue={initial?.targetAmount ?? ""} className="field num" />
        </Field>
        <Field label="Ya ahorrado">
          <input type="number" step="0.01" min="0" name="savedAmount" defaultValue={initial?.savedAmount ?? 0} className="field num" />
        </Field>
      </div>
      <Field label="Fecha límite" hint="Opcional, sirve para calcular cuánto ahorrar al mes">
        <input type="date" name="targetDate" defaultValue={initial?.targetDate ?? ""} className="field" />
      </Field>
      <Field label="Color">
        <ColorPicker colors={GOAL_COLORS} value={initial?.color ?? GOAL_COLORS[0]} />
      </Field>
      <Actions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}

/* --------------------------------- budget ---------------------------------- */

export function BudgetForm({
  categories,
  initial,
  month,
  back,
  fixedCategoryId,
  prefillCategoryId,
  submitLabel = "Guardar",
  cancelHref,
}: {
  categories: CategoryOption[];
  initial?: { id: number; categoryId: number; month: string; amount: number };
  month: string;
  back: string;
  fixedCategoryId?: number;
  prefillCategoryId?: number | null;
  submitLabel?: string;
  cancelHref?: string;
}) {
  return (
    <form method="post" action="/api/m/budget-save" className="space-y-4">
      {initial && <input type="hidden" name="id" value={initial.id} />}
      <input type="hidden" name="back" value={back} />
      {fixedCategoryId ? (
        <input type="hidden" name="categoryId" value={fixedCategoryId} />
      ) : (
        <Field label="Categoría">
          <select name="categoryId" defaultValue={initial?.categoryId ?? prefillCategoryId ?? ""} className="field">
            <option value="">Elige una categoría</option>
            {categories
              .filter((c) => c.kind === "expense")
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.icon} {c.name}
                </option>
              ))}
          </select>
        </Field>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Mes">
          <input type="month" name="month" defaultValue={initial?.month ?? month} className="field" />
        </Field>
        <Field label="Límite">
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            name="amount"
            defaultValue={initial ? initial.amount.toFixed(2) : ""}
            className="field num"
          />
        </Field>
      </div>
      <Actions submitLabel={submitLabel} cancelHref={cancelHref} />
    </form>
  );
}
