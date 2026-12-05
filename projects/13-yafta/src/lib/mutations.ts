import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../db";
import {
  accounts,
  budgets,
  categories,
  goals,
  transactions,
  userSettings,
  users,
} from "../db/schema";
import { formatMoney, parseAmount, shiftMonth, todayISO } from "./format";
import { resolvePlace } from "./geo";
import { geocodePlace } from "./geocode";
import { flashRoastForAccount, flashRoastForTransaction } from "./profiler";
import { getAccount, getSettings } from "./queries";
import { clearUserData, seedDemoData } from "./seed";

export type MutationResult = { ok?: string; error?: string; redirect?: string };

/* --------------------------------- helpers --------------------------------- */

export function safePath(value: FormDataEntryValue | null, fallback: string) {
  if (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
  ) {
    return value;
  }
  return fallback;
}

function str(fd: FormData, key: string) {
  const value = fd.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function int(fd: FormData, key: string): number | null {
  const value = fd.get(key);
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function money2(value: number) {
  return (Math.round(value * 100) / 100).toFixed(2);
}

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayISO();
}

function validColor(value: string, fallback: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function stripQuery(path: string) {
  return path.split("?")[0];
}

async function ownedAccountIds(userId: number, ids: number[]) {
  if (ids.length === 0) return new Set<number>();
  const list = await db
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), inArray(accounts.id, ids)));
  return new Set(list.map((row) => row.id));
}

async function ownedCategory(userId: number, id: number | null) {
  if (!id) return null;
  const found = await db
    .select({ id: categories.id, kind: categories.kind })
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, userId)))
    .limit(1);
  return found[0] ?? null;
}

/* ------------------------------- transactions ------------------------------ */

export async function saveTransaction(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/transacciones");
  const id = int(fd, "id");
  const rawType = str(fd, "type");
  const type = rawType === "income" || rawType === "transfer" ? rawType : "expense";
  const isTransfer = type === "transfer";
  const amount = parseAmount(fd.get("amount"));
  const accountId = int(fd, "accountId");
  const transferAccountId = int(fd, "transferAccountId");
  const description = str(fd, "description").slice(0, 160);
  const merchant = str(fd, "merchant").slice(0, 120) || null;
  // Any place the user types ("La Orotava", "Williston, Dakota del Norte"…):
  // offline gazetteer → DB cache → Nominatim/Photon/Open-Meteo.
  const rawLocation = isTransfer ? "" : str(fd, "location").slice(0, 80);
  const place = rawLocation ? await geocodePlace(rawLocation).catch(() => resolvePlace(rawLocation)) : null;
  const notes = str(fd, "notes").slice(0, 500) || null;
  const date = validDate(str(fd, "date"));

  if (!accountId) return { error: "Selecciona una cuenta." };
  if (amount === null || amount <= 0) return { error: "El importe debe ser mayor que 0." };
  if (amount > 1_000_000_000) return { error: "Ese importe es demasiado grande, incluso para yafta." };
  if (isTransfer && !transferAccountId) return { error: "Las transferencias necesitan una cuenta de destino." };
  if (isTransfer && transferAccountId === accountId) {
    return { error: "El origen y el destino no pueden ser la misma cuenta." };
  }

  const owned = await ownedAccountIds(
    userId,
    isTransfer && transferAccountId ? [accountId, transferAccountId] : [accountId],
  );
  if (!owned.has(accountId)) return { error: "Esa cuenta no existe." };
  if (isTransfer && transferAccountId && !owned.has(transferAccountId)) {
    return { error: "La cuenta de destino no existe." };
  }
  const category = isTransfer ? null : await ownedCategory(userId, int(fd, "categoryId"));

  const values = {
    accountId,
    categoryId: category?.id ?? null,
    type,
    amount: money2(amount),
    description: description || (isTransfer ? "Transferencia" : "Movimiento"),
    merchant,
    location: place?.name ?? null,
    latitude: place?.lat !== null && place?.lat !== undefined ? place.lat.toFixed(6) : null,
    longitude: place?.lon !== null && place?.lon !== undefined ? place.lon.toFixed(6) : null,
    notes,
    date,
    transferAccountId: isTransfer ? transferAccountId : null,
  };

  if (id) {
    const [existing] = await db
      .select({ goalId: transactions.goalId })
      .from(transactions)
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
      .limit(1);
    if (existing?.goalId) {
      return { error: "Este movimiento pertenece a un objetivo. Bórralo para deshacer la aportación; no lo reescribas." };
    }
    const updated = await db
      .update(transactions)
      .set(values)
      .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
      .returning({ id: transactions.id });
    if (updated.length === 0) return { error: "Ese movimiento ya no existe." };
    const quip = await flashRoastForTransaction(userId, {
      type,
      amount,
      date,
      location: values.location,
      categoryId: values.categoryId,
      description: values.description,
    }).catch(() => "");
    return { ok: quip ? `Movimiento actualizado. ${quip}` : "Movimiento actualizado." };
  }

  await db.insert(transactions).values({ ...values, userId });
  const quip = await flashRoastForTransaction(userId, {
    type,
    amount,
    date,
    location: values.location,
    categoryId: values.categoryId,
    description: values.description,
  }).catch(() => "");
  return { ok: quip ? `Movimiento añadido. ${quip}` : "Movimiento añadido." };
}

export async function deleteTransaction(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/transacciones");
  const id = int(fd, "id");
  if (!id) return { error: "No se indicó qué movimiento borrar." };
  const [row] = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .limit(1);
  if (!row) return { error: "Ese movimiento ya no existía." };
  await db.delete(transactions).where(and(eq(transactions.id, id), eq(transactions.userId, userId)));

  // Undo the goal side too, so the goal never claims money that isn't there.
  if (row.goalId && row.goalFlow) {
    const delta = row.goalFlow === "in" ? -Number(row.amount) : Number(row.amount);
    await db
      .update(goals)
      .set({ savedAmount: sql`greatest(0, ${goals.savedAmount} + ${money2(delta)}::numeric)` })
      .where(and(eq(goals.id, row.goalId), eq(goals.userId, userId)));
    return {
      ok: "Aportación borrada: el dinero vuelve a su cuenta y el objetivo se recalcula. Qué poco compromiso.",
      redirect: back,
    };
  }
  const extra =
    row.type === "expense" ? " (Borrar el registro no devuelve el dinero al banco, genio.)" : "";
  return { ok: `Movimiento «${row.description}» eliminado.${extra}`, redirect: back };
}

export async function duplicateTransaction(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/transacciones");
  const id = int(fd, "id");
  if (!id) return { redirect: back };
  const found = await db
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)))
    .limit(1);
  const original = found[0];
  if (!original) return { error: "Ese movimiento ya no existe." };
  if (original.goalId) {
    return { error: "Las aportaciones a objetivos no se duplican. Aporta de nuevo desde el objetivo, que así lo sientes más." };
  }
  const [copy] = await db
    .insert(transactions)
    .values({
      userId,
      accountId: original.accountId,
      categoryId: original.categoryId,
      type: original.type,
      amount: original.amount,
      description: original.description,
      merchant: original.merchant,
      location: original.location,
      latitude: original.latitude,
      longitude: original.longitude,
      notes: original.notes,
      date: todayISO(),
      transferAccountId: original.transferAccountId,
    })
    .returning({ id: transactions.id });
  return {
    ok:
      original.type === "expense"
        ? "Movimiento duplicado. Porque cometer el mismo error una sola vez era poco."
        : "Movimiento duplicado con fecha de hoy.",
    redirect: `/transacciones/${copy.id}`,
  };
}

/* --------------------------------- accounts -------------------------------- */

const ACCOUNT_TYPES = new Set(["checking", "savings", "credit", "cash", "investment"]);

export async function saveAccount(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/cuentas");
  const id = int(fd, "id");
  const name = str(fd, "name").slice(0, 80);
  const type = str(fd, "type");
  const institution = str(fd, "institution").slice(0, 80) || null;
  const currency = (str(fd, "currency") || "EUR").toUpperCase();
  const starting = parseAmount(fd.get("startingBalance")) ?? 0;
  const color = validColor(str(fd, "color"), "#6366f1");

  if (!name) return { error: "La cuenta necesita un nombre." };
  if (!ACCOUNT_TYPES.has(type)) return { error: "Tipo de cuenta no válido." };
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "La moneda debe ser un código de 3 letras (EUR, USD…)." };

  const values = { name, type, institution, currency, startingBalance: money2(starting), color };

  if (id) {
    const updated = await db
      .update(accounts)
      .set(values)
      .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
      .returning({ id: accounts.id });
    if (updated.length === 0) return { error: "Esa cuenta ya no existe." };
    return { ok: "Cuenta actualizada." };
  }

  const [created] = await db
    .insert(accounts)
    .values({ ...values, userId })
    .returning({ id: accounts.id });
  const quip = await flashRoastForAccount(userId).catch(() => "");
  return {
    ok: quip ? `Cuenta creada. ${quip}` : "Cuenta creada. Esta es su página.",
    redirect: `/cuentas/${created.id}`,
  };
}

export async function deleteAccount(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/cuentas");
  const id = int(fd, "id");
  if (!id) return { error: "No se indicó qué cuenta borrar." };
  const moves = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), eq(transactions.accountId, id)));
  const deleted = await db
    .delete(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning({ name: accounts.name });
  if (deleted.length === 0) return { error: "Esa cuenta ya no existía." };
  return { ok: `Cuenta «${deleted[0].name}» eliminada junto con ${moves[0]?.n ?? 0} movimientos.`, redirect: back };
}

export async function toggleAccountArchived(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/cuentas");
  const id = int(fd, "id");
  if (!id) return { redirect: back };
  const updated = await db
    .update(accounts)
    .set({ archived: sql`not ${accounts.archived}` })
    .where(and(eq(accounts.id, id), eq(accounts.userId, userId)))
    .returning({ archived: accounts.archived, name: accounts.name });
  if (updated.length === 0) return { error: "Esa cuenta ya no existe." };
  return {
    ok: updated[0].archived ? `«${updated[0].name}» archivada.` : `«${updated[0].name}» restaurada.`,
    redirect: back,
  };
}

/* -------------------------------- categories ------------------------------- */

export async function saveCategory(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/categorias");
  const id = int(fd, "id");
  const name = str(fd, "name").slice(0, 60);
  const kind = str(fd, "kind") === "income" ? "income" : "expense";
  const icon =
    Array.from(str(fd, "iconCustom") || str(fd, "icon")).slice(0, 2).join("") ||
    (kind === "income" ? "💰" : "💸");
  const color = validColor(str(fd, "color"), kind === "income" ? "#10b981" : "#64748b");

  if (!name) return { error: "La categoría necesita un nombre." };

  if (id) {
    const updated = await db
      .update(categories)
      .set({ name, kind, icon, color })
      .where(and(eq(categories.id, id), eq(categories.userId, userId)))
      .returning({ id: categories.id });
    if (updated.length === 0) return { error: "Esa categoría ya no existe." };
    return { ok: "Categoría actualizada." };
  }

  const [created] = await db
    .insert(categories)
    .values({ userId, name, kind, icon, color })
    .returning({ id: categories.id });
  return { ok: "Categoría creada.", redirect: `/categorias/${created.id}` };
}

export async function deleteCategory(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/categorias");
  const id = int(fd, "id");
  if (!id) return { error: "No se indicó qué categoría borrar." };
  const deleted = await db
    .delete(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, userId)))
    .returning({ name: categories.name });
  if (deleted.length === 0) return { error: "Esa categoría ya no existía." };
  return { ok: `Categoría «${deleted[0].name}» eliminada. Sus movimientos quedan sin categoría.`, redirect: back };
}

/* --------------------------------- budgets --------------------------------- */

export async function saveBudget(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/presupuestos");
  const id = int(fd, "id");
  const month = str(fd, "month");
  const amount = parseAmount(fd.get("amount"));
  const category = await ownedCategory(userId, int(fd, "categoryId"));

  if (!category) return { error: "Elige una categoría." };
  if (category.kind !== "expense") return { error: "Los presupuestos son para categorías de gasto." };
  if (!/^\d{4}-\d{2}$/.test(month)) return { error: "Mes no válido." };
  if (amount === null || amount <= 0) return { error: "El límite debe ser mayor que 0." };

  const values = { categoryId: category.id, month, amount: money2(amount) };
  let conflict = false;
  let missing = false;
  try {
    if (id) {
      const updated = await db
        .update(budgets)
        .set(values)
        .where(and(eq(budgets.id, id), eq(budgets.userId, userId)))
        .returning({ id: budgets.id });
      missing = updated.length === 0;
    } else {
      await db
        .insert(budgets)
        .values({ ...values, userId })
        .onConflictDoUpdate({
          target: [budgets.categoryId, budgets.month],
          set: { amount: values.amount },
        });
    }
  } catch {
    conflict = true;
  }
  if (conflict) return { error: "Ya existe un presupuesto para esa categoría en ese mes." };
  if (missing) return { error: "Ese presupuesto ya no existe." };
  return { ok: "Presupuesto guardado.", redirect: `${stripQuery(back)}?m=${month}` };
}

export async function deleteBudget(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/presupuestos");
  const id = int(fd, "id");
  if (!id) return { error: "No se indicó qué presupuesto borrar." };
  const deleted = await db
    .delete(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.userId, userId)))
    .returning({ id: budgets.id });
  if (deleted.length === 0) return { error: "Ese presupuesto ya no existía." };
  return { ok: "Presupuesto eliminado.", redirect: back };
}

export async function copyPreviousBudgets(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/presupuestos");
  const month = str(fd, "month");
  if (!/^\d{4}-\d{2}$/.test(month)) return { error: "Mes no válido." };
  const source = await db
    .select()
    .from(budgets)
    .where(and(eq(budgets.userId, userId), eq(budgets.month, shiftMonth(month, -1))));
  if (source.length === 0) return { error: "El mes anterior no tiene presupuestos que copiar." };
  await db
    .insert(budgets)
    .values(source.map((row) => ({ userId, categoryId: row.categoryId, month, amount: row.amount })))
    .onConflictDoUpdate({
      target: [budgets.categoryId, budgets.month],
      set: { amount: sql`excluded.amount` },
    });
  return { ok: `${source.length} presupuestos copiados.`, redirect: back };
}

/* ---------------------------------- goals ---------------------------------- */

export async function saveGoal(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/objetivos");
  const id = int(fd, "id");
  const name = str(fd, "name").slice(0, 80);
  const targetAmount = parseAmount(fd.get("targetAmount"));
  const savedAmount = parseAmount(fd.get("savedAmount")) ?? 0;
  const rawDate = str(fd, "targetDate");
  const color = validColor(str(fd, "color"), "#22d3ee");

  if (!name) return { error: "El objetivo necesita un nombre." };
  if (targetAmount === null || targetAmount <= 0) return { error: "El importe objetivo debe ser mayor que 0." };

  const values = {
    name,
    targetAmount: money2(targetAmount),
    savedAmount: money2(Math.max(savedAmount, 0)),
    targetDate: /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : null,
    color,
  };

  if (id) {
    const updated = await db
      .update(goals)
      .set(values)
      .where(and(eq(goals.id, id), eq(goals.userId, userId)))
      .returning({ id: goals.id });
    if (updated.length === 0) return { error: "Ese objetivo ya no existe." };
    return { ok: "Objetivo actualizado." };
  }

  const [created] = await db
    .insert(goals)
    .values({ ...values, userId })
    .returning({ id: goals.id });
  return { ok: "Objetivo creado. ¡A por él!", redirect: `/objetivos/${created.id}` };
}

/**
 * Goal money always moves through a real account (or "fuera de yafta", which
 * leaves no trace on purpose). A positive amount leaves the chosen account and
 * lands in the goal; a negative one returns from the goal to the chosen account.
 */
export async function contributeGoal(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/objetivos");
  const id = int(fd, "id");
  const amount = parseAmount(fd.get("amount"));
  const source = str(fd, "account");
  if (!id) return { error: "No se indicó a qué objetivo aportar." };
  if (amount === null || !Number.isFinite(amount) || amount === 0) {
    return { error: "Indica un importe distinto de 0. El cero no ahorra nada, ni siquiera tu autoestima." };
  }

  const settings = await getSettings(userId);
  const fm = (v: number) => formatMoney(v, settings.currency, settings.locale);
  const [goal] = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, id), eq(goals.userId, userId)))
    .limit(1);
  if (!goal) return { error: "Ese objetivo ya no existe." };

  const name = goal.name;
  const saved = Number(goal.savedAmount);
  const target = Number(goal.targetAmount);
  const abs = Math.round(Math.abs(amount) * 100) / 100;
  const incoming = amount > 0;
  const outside = source === "outside";

  if (!incoming && abs > saved + 1e-9) {
    return {
      error: `Solo hay ${fm(saved)} en «${name}». Retirar ${fm(abs)} es atracar tu propio sueño, y ni eso se te da bien.`,
    };
  }

  if (outside) {
    await db
      .update(goals)
      .set({ savedAmount: sql`greatest(0, ${goals.savedAmount} + ${money2(incoming ? abs : -abs)}::numeric)` })
      .where(eq(goals.id, goal.id));
    if (incoming) {
      return {
        ok: `${fm(abs)} a «${name}» desde fuera de yafta. No me voy a meter en tus negocios turbios.`,
        redirect: back,
      };
    }
    return {
      ok: `${fm(abs)} retirados de «${name}» fuera de yafta. No me voy a meter en tus negocios turbios. Y además: usas una app de finanzas y no tienes fuerza de voluntad ni para ahorrar para «${name}». Das pena.`,
      redirect: back,
    };
  }

  const accountId = Number(source);
  if (!Number.isInteger(accountId) || accountId <= 0) return { error: "Elige una cuenta o «Fuera de yafta»." };
  const account = await getAccount(userId, accountId);
  if (!account) return { error: "Esa cuenta no existe." };
  if (account.type === "credit") {
    return { error: "Las tarjetas de crédito no ahorran, te endeudan. Elige otra cuenta para tu objetivo." };
  }
  if (incoming && account.balance < abs - 1e-9) {
    return {
      error: `«${account.name}» tiene ${fm(account.balance)}. No puedes aportar ${fm(abs)} que no tienes: ni en tus sueños.`,
    };
  }

  await db.insert(transactions).values({
    userId,
    accountId,
    categoryId: null,
    type: "transfer",
    amount: money2(abs),
    description: incoming ? `Aportación a «${name}»` : `Retirada de «${name}»`,
    merchant: null,
    location: null,
    latitude: null,
    longitude: null,
    notes: null,
    date: todayISO(),
    transferAccountId: null,
    goalId: goal.id,
    goalFlow: incoming ? "in" : "out",
  });
  await db
    .update(goals)
    .set({ savedAmount: sql`greatest(0, ${goals.savedAmount} + ${money2(incoming ? abs : -abs)}::numeric)` })
    .where(eq(goals.id, goal.id));

  if (!incoming) {
    return {
      ok: `Retirados ${fm(abs)} de «${name}» hacia «${account.name}». Usas una app de finanzas y no tienes fuerza de voluntad ni para ahorrar para «${name}». Das pena.`,
      redirect: back,
    };
  }

  const newSaved = Math.max(0, saved + abs);
  const remaining = Math.max(target - newSaved, 0);
  const months = remaining > 0 ? Math.ceil(remaining / abs) : 0;
  let quip: string;
  if (remaining === 0) {
    quip = `«${name}» cumplido desde «${account.name}». ¿Lo dejas para presumir o te lo fundes el viernes?`;
  } else if (abs < 25) {
    quip = `Qué generosidad: a este ritmo lo cumples en ${months} meses. Paga ya, cobarde.`;
  } else if (months > 120) {
    quip = `Te faltan ${fm(remaining)}: a este ritmo lo tendrás en ${new Date().getFullYear() + Math.floor(months / 12)}. Tus nietos lo disfrutarán.`;
  } else if (months <= 2) {
    quip = `Te faltan ${fm(remaining)} y lo cierras en ${months} meses. No te relajes, que es cuando la gente se compra una cena «que lo merece».`;
  } else {
    quip = `¿Ahorrando? ¿A quién quieres impresionar? Quedan ~${months} meses a este ritmo.`;
  }
  return { ok: `${fm(abs)} desde «${account.name}» a «${name}». ${quip}`, redirect: back };
}

export async function deleteGoal(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/objetivos");
  const id = int(fd, "id");
  if (!id) return { error: "No se indicó qué objetivo borrar." };
  const deleted = await db
    .delete(goals)
    .where(and(eq(goals.id, id), eq(goals.userId, userId)))
    .returning({ name: goals.name });
  if (deleted.length === 0) return { error: "Ese objetivo ya no existía." };
  return { ok: `Objetivo «${deleted[0].name}» eliminado.`, redirect: back };
}

/* --------------------------------- settings -------------------------------- */

export async function saveSettings(userId: number, fd: FormData): Promise<MutationResult> {
  const back = safePath(fd.get("back"), "/ajustes");
  const displayName = str(fd, "displayName").slice(0, 40) || "Tú";
  const currency = str(fd, "currency").toUpperCase();
  const locale = str(fd, "locale") || "es-ES";
  const rawHome = str(fd, "homeLocation").slice(0, 80);
  const homeGeo = rawHome ? await geocodePlace(rawHome).catch(() => null) : null;
  const homeLocation = rawHome ? (homeGeo?.name ?? resolvePlace(rawHome)?.name ?? rawHome) : null;
  const homeCoordsOk = Boolean(homeGeo && homeGeo.lat !== null && homeGeo.lon !== null);
  if (!/^[A-Z]{3}$/.test(currency)) return { error: "La moneda debe ser un código de 3 letras." };
  if (!/^[a-z]{2}-[A-Z]{2}$/.test(locale)) return { error: "Formato regional no válido." };
  await db
    .insert(userSettings)
    .values({ userId, displayName, currency, locale, homeLocation, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { displayName, currency, locale, homeLocation, updatedAt: new Date() },
    });
  return {
    ok: homeLocation
      ? homeCoordsOk
        ? `Preferencias guardadas. Hábitat natural fijado en ${homeLocation} (${homeGeo!.lat!.toFixed(2)}°, ${homeGeo!.lon!.toFixed(2)}°): tu zona común se calcula con tu propio percentil 80 de distancias, no con un número inventado.`
        : `Preferencias guardadas, pero no he podido geocodificar «${rawHome}» (¿sin internet?). Guardo el nombre; añade coordenadas probando otra escritura.`
      : "Preferencias guardadas. Seguiré infiriendo tu ciudad base por mediana geográfica de tus gastos.",
    redirect: back,
  };
}

/* ----------------------------------- data ---------------------------------- */

const CONFIRM_WORD = "BORRAR";

/** Irreversible: replacing your real data with the demo requires typing BORRAR. */
export async function loadDemoData(
  userId: number,
  isDemo: boolean,
  fd: FormData,
): Promise<MutationResult> {
  if (!isDemo) {
    const confirm = str(fd, "confirm").toUpperCase();
    if (confirm !== CONFIRM_WORD) {
      return {
        error: `Para reemplazar TUS datos por los de ejemplo tienes que escribir ${CONFIRM_WORD}. Así de dramático, y con razón.`,
        redirect: "/ajustes",
      };
    }
  }
  await seedDemoData(userId, isDemo ? { displayName: "Álex" } : {});
  return {
    ok: isDemo
      ? "Demo restaurada a su estado original."
      : `Hecho: tus datos han sido sustituidos por los de ejemplo. Espero que supieras lo que hacías (escribiste ${CONFIRM_WORD}, así que sí).`,
    redirect: isDemo ? "/?bienvenida=1" : "/ajustes",
  };
}

/** Irreversible: wiping everything requires typing BORRAR. */
export async function wipeEverything(userId: number, fd: FormData): Promise<MutationResult> {
  const confirm = str(fd, "confirm").toUpperCase();
  if (confirm !== CONFIRM_WORD) {
    return {
      error: `Para borrarlo TODO tienes que escribir ${CONFIRM_WORD}. No voy a dejar que un clic accidental te quite el historial.`,
      redirect: "/ajustes",
    };
  }
  await clearUserData(userId);
  return { ok: "Datos borrados. Lienzo en blanco, conciencia limpia y cero historial.", redirect: "/ajustes" };
}

export async function deleteMyAccount(userId: number, isDemo: boolean): Promise<MutationResult> {
  if (isDemo) return { error: "La demo no se puede eliminar. Crea tu cuenta primero 😉", redirect: "/ajustes" };
  await db.delete(users).where(eq(users.id, userId));
  return { redirect: "/?adios=1" };
}
