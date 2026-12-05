import { eq } from "drizzle-orm";
import { db } from "../db";
import {
  accounts,
  budgets,
  categories,
  goals,
  transactions,
  userSettings,
} from "../db/schema";
import { resolvePlace } from "./geo";

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const EXPENSE_CATEGORIES = [
  { name: "Vivienda", icon: "🏠", color: "#f97316" },
  { name: "Supermercado", icon: "🛒", color: "#22c55e" },
  { name: "Restaurante", icon: "🍽️", color: "#f43f5e" },
  { name: "Transporte", icon: "🚗", color: "#38bdf8" },
  { name: "Ocio", icon: "🎬", color: "#a855f7" },
  { name: "Salud", icon: "💊", color: "#14b8a6" },
  { name: "Suscripciones", icon: "📺", color: "#eab308" },
  { name: "Compras", icon: "🛍️", color: "#ec4899" },
  { name: "Educación", icon: "📚", color: "#6366f1" },
  { name: "Mascotas", icon: "🐶", color: "#84cc16" },
  { name: "Regalos", icon: "🎁", color: "#f472b6" },
  { name: "Otros", icon: "✨", color: "#64748b" },
];

export const INCOME_CATEGORIES = [
  { name: "Nómina", icon: "💼", color: "#10b981" },
  { name: "Freelance", icon: "💻", color: "#22d3ee" },
  { name: "Inversiones", icon: "📈", color: "#a3e635" },
  { name: "Reembolso", icon: "↩️", color: "#94a3b8" },
];

/** Removes every financial record owned by `userId` (keeps the user + settings). */
export async function clearUserData(userId: number) {
  await db.delete(transactions).where(eq(transactions.userId, userId));
  await db.delete(budgets).where(eq(budgets.userId, userId));
  await db.delete(goals).where(eq(goals.userId, userId));
  await db.delete(accounts).where(eq(accounts.userId, userId));
  await db.delete(categories).where(eq(categories.userId, userId));
}

export async function seedDefaultCategories(userId: number) {
  const inserted = await db
    .insert(categories)
    .values([
      ...EXPENSE_CATEGORIES.map((c) => ({ ...c, kind: "expense", userId })),
      ...INCOME_CATEGORIES.map((c) => ({ ...c, kind: "income", userId })),
    ])
    .returning({ id: categories.id, name: categories.name });
  return Object.fromEntries(inserted.map((c) => [c.name, c.id])) as Record<string, number>;
}

/** Fresh real account: preferences, default categories and one empty account. */
export async function seedStarterData(userId: number, displayName: string) {
  await db
    .insert(userSettings)
    .values({ userId, displayName, seeded: true })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { displayName, seeded: true, updatedAt: new Date() },
    });
  await seedDefaultCategories(userId);
  const [account] = await db
    .insert(accounts)
    .values({
      userId,
      name: "Cuenta principal",
      type: "checking",
      institution: null,
      currency: "EUR",
      startingBalance: "0",
      color: "#6366f1",
    })
    .returning({ id: accounts.id });
  return account?.id ?? null;
}

export async function seedDemoData(userId: number, opts: { displayName?: string } = {}) {
  await clearUserData(userId);

  const insertedAccounts = await db
    .insert(accounts)
    .values(
      [
        { name: "Cuenta nómina", type: "checking", institution: "Banco Índigo", startingBalance: "2450.00", color: "#6366f1" },
        { name: "Colchón ahorro", type: "savings", institution: "Banco Índigo", startingBalance: "8600.00", color: "#22d3ee" },
        { name: "Tarjeta Oro", type: "credit", institution: "Visa Aurum", startingBalance: "-320.00", color: "#f43f5e" },
        { name: "Efectivo", type: "cash", institution: null, startingBalance: "180.00", color: "#f59e0b" },
        { name: "Broker", type: "investment", institution: "Índigo Invest", startingBalance: "5400.00", color: "#10b981" },
      ].map((a) => ({ ...a, currency: "EUR", userId })),
    )
    .returning({ id: accounts.id, name: accounts.name });

  const cat = await seedDefaultCategories(userId);
  const acc = Object.fromEntries(insertedAccounts.map((a) => [a.name, a.id])) as Record<string, number>;

  const rand = mulberry32(20260214);
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  const between = (min: number, max: number) =>
    Math.round((min + rand() * (max - min)) * 100) / 100;

  const today = new Date();
  const monthsToSeed = 7;

  type NewTx = {
    accountId: number;
    categoryId: number | null;
    type: string;
    amount: string;
    description: string;
    merchant: string | null;
    location?: string | null;
    date: string;
    transferAccountId?: number | null;
  };

  const txs: NewTx[] = [];

  for (let i = monthsToSeed - 1; i >= 0; i -= 1) {
    const ref = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const year = ref.getFullYear();
    const month = ref.getMonth() + 1;
    const mm = String(month).padStart(2, "0");
    const daysInMonth = new Date(year, month, 0).getDate();
    const maxDay = i === 0 ? today.getDate() : daysInMonth;
    const iso = (d: number) => `${year}-${mm}-${String(d).padStart(2, "0")}`;
    const on = (d: number) => d <= maxDay;
    const randomDay = () => 1 + Math.floor(rand() * Math.max(maxDay, 1));
    const isCurrent = i === 0;

    const monthTxs: NewTx[] = [];

    // --- income ---
    if (on(1)) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Nómina"], type: "income", amount: "2480.00", description: "Salario mensual", merchant: "TechNova S.L.", date: iso(1) });
    }
    if (rand() > 0.45) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Freelance"], type: "income", amount: `${between(340, 980)}`, description: "Proyecto de diseño", merchant: pick(["Studio Kraus", "Cliente directo", "Agencia Norte"]), date: iso(randomDay()) });
    }
    if (month % 3 === 0 && on(11)) {
      monthTxs.push({ accountId: acc["Broker"], categoryId: cat["Inversiones"], type: "income", amount: `${between(45, 120)}`, description: "Dividendos ETF", merchant: "Índigo Invest", date: iso(11) });
    }
    if (rand() > 0.82) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Reembolso"], type: "income", amount: `${between(15, 120)}`, description: "Devolución compra", merchant: pick(["Amazon", "Compañía aérea", "Seguro"]), date: iso(randomDay()) });
    }

    // --- fixed expenses ---
    if (on(1)) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Vivienda"], type: "expense", amount: "890.00", description: "Alquiler piso", merchant: "Inmobiliaria Sol", date: iso(1) });
    }
    if (on(14)) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Vivienda"], type: "expense", amount: `${between(58, 118)}`, description: "Luz y agua", merchant: "EnerHome", date: iso(14) });
    }
    const subs: Array<[string, number, number]> = [
      ["Gimnasio Vital", 34.9, 3],
      ["Netflix", 13.99, 5],
      ["Spotify", 10.99, 8],
      ["iCloud 2TB", 3.99, 9],
    ];
    for (const [name, amount, d] of subs) {
      if (!on(d)) continue;
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Suscripciones"], type: "expense", amount: `${amount}`, description: `Suscripción ${name}`, merchant: name, date: iso(d) });
    }
    if (on(17)) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Mascotas"], type: "expense", amount: `${between(28, 52)}`, description: "Piensos y arena", merchant: "PetShop Local", date: iso(17) });
    }

    // --- variable spending ---
    const groceryTrips = isCurrent ? 1 : 5 + Math.floor(rand() * 4);
    for (let g = 0; g < groceryTrips; g += 1) {
      monthTxs.push({ accountId: rand() > 0.35 ? acc["Tarjeta Oro"] : acc["Cuenta nómina"], categoryId: cat["Supermercado"], type: "expense", amount: `${between(22, 96)}`, description: "Compra semanal", merchant: pick(["Mercadona", "Carrefour", "Lidl", "Alcampo"]), date: iso(randomDay()) });
    }
    const meals = isCurrent ? 1 : 4 + Math.floor(rand() * 4);
    for (let m = 0; m < meals; m += 1) {
      const roll = rand();
      monthTxs.push({ accountId: roll > 0.5 ? acc["Tarjeta Oro"] : roll > 0.25 ? acc["Efectivo"] : acc["Cuenta nómina"], categoryId: cat["Restaurante"], type: "expense", amount: `${between(11, 68)}`, description: pick(["Menú del día", "Cena con amigos", "Brunch", "Café y tostada"]), merchant: pick(["La Tasca", "Ramen Ichiban", "Café Botánico", "Sushi Zen"]), date: iso(randomDay()) });
    }
    if (on(9 + Math.floor(rand() * 6))) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Transporte"], type: "expense", amount: `${between(44, 72)}`, description: "Gasolina", merchant: "Gasolinera Ruta 12", date: iso(randomDay()) });
    }
    if (!isCurrent && rand() > 0.4) {
      monthTxs.push({ accountId: acc["Efectivo"], categoryId: cat["Transporte"], type: "expense", amount: `${between(8, 24)}`, description: pick(["Metro recarga", "Taxi", "Bici compartida"]), merchant: null, date: iso(randomDay()) });
    }
    if (!isCurrent && rand() > 0.5) {
      monthTxs.push({ accountId: acc["Tarjeta Oro"], categoryId: cat["Ocio"], type: "expense", amount: `${between(16, 95)}`, description: pick(["Cine", "Concierto", "Teatro", "Plan fin de semana"]), merchant: pick(["CinesLumière", "Sala Razzmatazz", "Teatro Central"]), date: iso(randomDay()) });
    }
    if (!isCurrent && rand() > 0.45) {
      monthTxs.push({ accountId: acc["Tarjeta Oro"], categoryId: cat["Compras"], type: "expense", amount: `${between(28, 190)}`, description: pick(["Ropa", "Zapatillas", "Electrónica", "Hogar"]), merchant: pick(["Zara", "MediaMarkt", "IKEA", "Amazon"]), date: iso(randomDay()) });
    }
    if (!isCurrent && rand() > 0.72) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Salud"], type: "expense", amount: `${between(18, 95)}`, description: pick(["Farmacia", "Fisioterapia", "Dentista"]), merchant: null, date: iso(randomDay()) });
    }
    if (!isCurrent && rand() > 0.78) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Educación"], type: "expense", amount: `${between(29, 149)}`, description: pick(["Curso online", "Libros técnicos", "Workshop"]), merchant: pick(["Coursera", "Casa del Libro", "Platzi"]), date: iso(randomDay()) });
    }
    if (!isCurrent && rand() > 0.6) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: cat["Regalos"], type: "expense", amount: `${between(20, 85)}`, description: "Regalo cumpleaños", merchant: null, date: iso(randomDay()) });
    }

    // --- settle the credit card & top up cash so balances stay believable ---
    const cardSpent = monthTxs.filter((t) => t.accountId === acc["Tarjeta Oro"]).reduce((sum, t) => sum + Number(t.amount), 0);
    const cashSpent = monthTxs.filter((t) => t.accountId === acc["Efectivo"]).reduce((sum, t) => sum + Number(t.amount), 0);
    if (cardSpent > 0) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: null, type: "transfer", amount: `${Math.round(cardSpent * 100) / 100}`, description: "Pago tarjeta de crédito", merchant: null, date: iso(Math.min(23, maxDay)), transferAccountId: acc["Tarjeta Oro"] });
    }
    if (cashSpent > 0) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: null, type: "transfer", amount: `${Math.ceil(cashSpent * 100) / 100}`, description: "Sacar dinero del cajero", merchant: null, date: iso(maxDay), transferAccountId: acc["Efectivo"] });
    }

    // --- savings & investing ---
    if (on(2)) {
      monthTxs.push({ accountId: acc["Cuenta nómina"], categoryId: null, type: "transfer", amount: "320.00", description: "Ahorrar cada mes", merchant: null, date: iso(2), transferAccountId: acc["Colchón ahorro"] });
    }
    if (month % 2 === 0 && on(10)) {
      monthTxs.push({ accountId: acc["Colchón ahorro"], categoryId: null, type: "transfer", amount: "200.00", description: "Aportación al broker", merchant: null, date: iso(10), transferAccountId: acc["Broker"] });
    }

    // --- sneaky out-of-area trips so the geo-roaster has real evidence ---
    if (i === 4) {
      monthTxs.push(
        { accountId: acc["Tarjeta Oro"], categoryId: cat["Ocio"], type: "expense", amount: "289.99", description: "Beach club y copas", merchant: "Ushuaïa Lounge", location: "Ibiza", date: iso(19) },
        { accountId: acc["Tarjeta Oro"], categoryId: cat["Restaurante"], type: "expense", amount: "94.50", description: "Paella sospechosamente cara", merchant: "Chiringuito Cala Comte", location: "Ibiza", date: iso(20) },
      );
    } else if (i === 2) {
      monthTxs.push(
        { accountId: acc["Tarjeta Oro"], categoryId: cat["Restaurante"], type: "expense", amount: "67.80", description: "Cena en Bairro Alto", merchant: "Taberna da Rua", location: "Lisboa", date: iso(12) },
        { accountId: acc["Tarjeta Oro"], categoryId: cat["Transporte"], type: "expense", amount: "148.90", description: "Vuelo escapada finde", merchant: "Iberia Express", location: "Lisboa", date: iso(11) },
      );
    } else if (i === 1) {
      monthTxs.push(
        { accountId: acc["Tarjeta Oro"], categoryId: cat["Compras"], type: "expense", amount: "312.95", description: "Boutique «solo iba a mirar»", merchant: "Le Marais Concept", location: "París", date: iso(16) },
      );
    } else if (i === 0) {
      monthTxs.push(
        { accountId: acc["Tarjeta Oro"], categoryId: cat["Ocio"], type: "expense", amount: "184.99", description: "Escapada relámpago AVE + brunch", merchant: "Hotel Diagonal", location: "Barcelona", date: iso(maxDay) },
      );
    }

    txs.push(...monthTxs);
  }

  const onlineMerchants = new Set(["Netflix", "Spotify", "iCloud 2TB", "Amazon", "Coursera", "Platzi", "Índigo Invest"]);

  await db.insert(transactions).values(
    txs.map((t) => {
      const rawPlace =
        t.location !== undefined
          ? t.location
          : t.type === "transfer"
            ? null
            : t.merchant && onlineMerchants.has(t.merchant)
              ? "Online"
              : "Madrid";
      const place = resolvePlace(rawPlace);
      return {
        userId,
        accountId: t.accountId,
        categoryId: t.categoryId,
        type: t.type,
        amount: t.amount,
        description: t.description,
        merchant: t.merchant,
        location: place?.name ?? null,
        latitude: place?.lat !== null && place?.lat !== undefined ? place.lat.toFixed(6) : null,
        longitude: place?.lon !== null && place?.lon !== undefined ? place.lon.toFixed(6) : null,
        notes: null as string | null,
        date: t.date,
        transferAccountId: t.transferAccountId ?? null,
      };
    }),
  );

  const monthKeyOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const months = [0, 1, 2].map((back) => monthKeyOf(new Date(today.getFullYear(), today.getMonth() - back, 1)));
  const budgetPlan: Array<[string, number]> = [
    ["Vivienda", 1050],
    ["Supermercado", 420],
    ["Restaurante", 220],
    ["Transporte", 160],
    ["Ocio", 140],
    ["Compras", 150],
    ["Suscripciones", 70],
    ["Mascotas", 55],
    ["Salud", 80],
  ];
  await db.insert(budgets).values(
    months.flatMap((month) =>
      budgetPlan.map(([name, amount]) => ({ userId, categoryId: cat[name], month, amount: `${amount}.00` })),
    ),
  );

  const goalTargets = [
    { name: "Fondo de emergencia", target: "12000.00", saved: "7420.00", color: "#22d3ee", months: 14 },
    { name: "Viaje a Japón", target: "4800.00", saved: "1620.00", color: "#a855f7", months: 9 },
    { name: "Portátil nuevo", target: "2400.00", saved: "890.00", color: "#f59e0b", months: 6 },
  ];
  await db.insert(goals).values(
    goalTargets.map((g) => {
      const deadline = new Date(today.getFullYear(), today.getMonth() + g.months, 15);
      return {
        userId,
        name: g.name,
        targetAmount: g.target,
        savedAmount: g.saved,
        targetDate: `${deadline.getFullYear()}-${String(deadline.getMonth() + 1).padStart(2, "0")}-15`,
        color: g.color,
      };
    }),
  );

  await db
    .insert(userSettings)
    .values({ userId, displayName: opts.displayName ?? "Tú", seeded: true })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: {
        seeded: true,
        updatedAt: new Date(),
        ...(opts.displayName ? { displayName: opts.displayName } : {}),
      },
    });

  return { transactions: txs.length };
}
