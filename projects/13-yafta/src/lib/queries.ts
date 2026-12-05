import { asc, and, eq, sql, type SQL } from "drizzle-orm";
import { db } from "../db";
import { accounts, budgets, categories, goals, userSettings } from "../db/schema";
import { monthRange, shiftMonth } from "./format";

async function rows<T>(query: SQL): Promise<T[]> {
  const result = await db.execute(query);
  return (result as unknown as { rows: T[] }).rows ?? [];
}

/* --------------------------------- settings -------------------------------- */

export type AppSettings = {
  displayName: string;
  currency: string;
  locale: string;
  homeLocation: string | null;
  seeded: boolean;
};

export async function getSettings(uid: number): Promise<AppSettings> {
  const existing = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, uid))
    .limit(1);
  const row = existing[0];
  if (row) {
    return {
      displayName: row.displayName,
      currency: row.currency,
      locale: row.locale,
      homeLocation: row.homeLocation ?? null,
      seeded: row.seeded,
    };
  }
  await db
    .insert(userSettings)
    .values({ userId: uid })
    .onConflictDoNothing({ target: userSettings.userId });
  return { displayName: "Tú", currency: "EUR", locale: "es-ES", homeLocation: null, seeded: false };
}

/* --------------------------------- accounts -------------------------------- */

export type AccountWithBalance = {
  id: number;
  name: string;
  type: string;
  institution: string | null;
  currency: string;
  color: string;
  archived: boolean;
  startingBalance: number;
  balance: number;
  movements: number;
};

function accountSelect(uid: number, extra: SQL = sql`true`) {
  return sql`
    select a.id, a.name, a.type, a.institution, a.currency, a.color, a.archived,
           a.starting_balance::float8 as "startingBalance",
           (a.starting_balance::float8 + coalesce(sum(
              case
                when t.account_id = a.id and t.type = 'income' then t.amount::float8
                when t.account_id = a.id and t.type = 'transfer' and t.goal_flow = 'out' then t.amount::float8
                when t.account_id = a.id and t.type in ('expense', 'transfer') then -t.amount::float8
                when t.transfer_account_id = a.id and t.type = 'transfer' then t.amount::float8
                else 0
              end), 0))::float8 as balance,
           count(t.id)::int as movements
    from accounts a
    left join transactions t
      on t.user_id = a.user_id
     and (t.account_id = a.id or (t.type = 'transfer' and t.transfer_account_id = a.id))
    where a.user_id = ${uid} and ${extra}
    group by a.id
  `;
}

export async function getAccounts(uid: number, opts: { includeArchived?: boolean } = {}) {
  const list = await rows<AccountWithBalance>(
    sql`${accountSelect(uid)} order by a.archived asc, a.id asc`,
  );
  const normalized = list.map((a) => ({ ...a, archived: Boolean(a.archived) }));
  return opts.includeArchived ? normalized : normalized.filter((a) => !a.archived);
}

export async function getAccount(uid: number, id: number) {
  const list = await rows<AccountWithBalance>(accountSelect(uid, sql`a.id = ${id}`));
  const account = list[0];
  return account ? { ...account, archived: Boolean(account.archived) } : null;
}

export async function getAccountMonthFlows(uid: number, accountId: number, month: string) {
  const { from, to } = monthRange(month);
  const list = await rows<{
    income: number;
    expense: number;
    transfersIn: number;
    transfersOut: number;
    count: number;
  }>(sql`
    select
      coalesce(sum(case when t.account_id = ${accountId} and t.type = 'income' then t.amount::float8 end), 0) as income,
      coalesce(sum(case when t.account_id = ${accountId} and t.type = 'expense' then t.amount::float8 end), 0) as expense,
      coalesce(sum(case
        when t.transfer_account_id = ${accountId} and t.type = 'transfer' then t.amount::float8
        when t.account_id = ${accountId} and t.type = 'transfer' and t.goal_flow = 'out' then t.amount::float8
      end), 0) as "transfersIn",
      coalesce(sum(case when t.account_id = ${accountId} and t.type = 'transfer' and coalesce(t.goal_flow, '') <> 'out' then t.amount::float8 end), 0) as "transfersOut",
      count(*)::int as count
    from transactions t
    where t.user_id = ${uid}
      and (t.account_id = ${accountId} or t.transfer_account_id = ${accountId})
      and t.date between ${from}::date and ${to}::date
  `);
  return list[0] ?? { income: 0, expense: 0, transfersIn: 0, transfersOut: 0, count: 0 };
}

/* -------------------------------- categories ------------------------------- */

export type CategoryRow = {
  id: number;
  name: string;
  kind: string;
  color: string;
  icon: string;
  usage: number;
};

export async function getCategories(uid: number) {
  return rows<CategoryRow>(sql`
    select c.id, c.name, c.kind, c.color, c.icon,
           (select count(*)::int from transactions t where t.category_id = c.id) as usage
    from categories c
    where c.user_id = ${uid}
    order by c.kind asc, c.name asc
  `);
}

export async function getCategoryStats(uid: number, categoryId: number, month: string) {
  const { from, to } = monthRange(month);
  const prev = monthRange(shiftMonth(month, -1));
  const list = await rows<{
    total: number;
    count: number;
    prevTotal: number;
    allTime: number;
    allCount: number;
    firstDate: string | null;
  }>(sql`
    select
      coalesce(sum(case when t.date between ${from}::date and ${to}::date then t.amount::float8 end), 0) as total,
      count(case when t.date between ${from}::date and ${to}::date then 1 end)::int as count,
      coalesce(sum(case when t.date between ${prev.from}::date and ${prev.to}::date then t.amount::float8 end), 0) as "prevTotal",
      coalesce(sum(t.amount::float8), 0) as "allTime",
      count(*)::int as "allCount",
      min(t.date)::text as "firstDate"
    from transactions t
    where t.user_id = ${uid} and t.category_id = ${categoryId}
  `);
  return list[0] ?? { total: 0, count: 0, prevTotal: 0, allTime: 0, allCount: 0, firstDate: null };
}

/* ------------------------------- transactions ------------------------------ */

export type TransactionRow = {
  id: number;
  date: string;
  type: string;
  amount: number;
  description: string;
  merchant: string | null;
  location: string | null;
  latitude: number | null;
  longitude: number | null;
  notes: string | null;
  accountId: number;
  accountName: string;
  accountColor: string | null;
  categoryId: number | null;
  categoryName: string | null;
  categoryIcon: string | null;
  categoryColor: string | null;
  transferAccountId: number | null;
  transferAccountName: string | null;
  goalId: number | null;
  goalFlow: string | null;
  goalName: string | null;
};

export type TransactionFilters = {
  month?: string | null;
  from?: string | null;
  to?: string | null;
  type?: string | null;
  categoryId?: number | null;
  accountId?: number | null;
  search?: string | null;
  limit?: number;
  offset?: number;
  sort?: "date" | "amount";
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function transactionWhere(uid: number, f: TransactionFilters): SQL {
  const clauses: SQL[] = [sql`t.user_id = ${uid}`];
  if (f.month && /^\d{4}-\d{2}$/.test(f.month)) {
    const { from, to } = monthRange(f.month);
    clauses.push(sql`t.date between ${from}::date and ${to}::date`);
  }
  if (f.from && ISO_DATE.test(f.from)) clauses.push(sql`t.date >= ${f.from}::date`);
  if (f.to && ISO_DATE.test(f.to)) clauses.push(sql`t.date <= ${f.to}::date`);
  if (f.type === "income" || f.type === "expense" || f.type === "transfer") {
    clauses.push(sql`t.type = ${f.type}`);
  }
  if (f.categoryId) clauses.push(sql`t.category_id = ${f.categoryId}`);
  if (f.accountId) {
    clauses.push(sql`(t.account_id = ${f.accountId} or t.transfer_account_id = ${f.accountId})`);
  }
  if (f.search && f.search.trim()) {
    const term = `%${f.search.trim().toLowerCase()}%`;
    clauses.push(
      sql`(lower(t.description) like ${term} or lower(coalesce(t.merchant, '')) like ${term} or lower(coalesce(t.location, '')) like ${term} or lower(coalesce(t.notes, '')) like ${term})`,
    );
  }
  return sql.join(clauses, sql` and `);
}

const transactionSelect = (where: SQL) => sql`
  select t.id, t.date::text as date, t.type, t.amount::float8 as amount,
         t.description, t.merchant, t.location,
         t.latitude::float8 as latitude, t.longitude::float8 as longitude, t.notes,
         t.account_id as "accountId", a.name as "accountName", a.color as "accountColor",
         t.category_id as "categoryId", c.name as "categoryName",
         c.icon as "categoryIcon", c.color as "categoryColor",
         t.transfer_account_id as "transferAccountId", ta.name as "transferAccountName",
         t.goal_id as "goalId", t.goal_flow as "goalFlow", g.name as "goalName"
  from transactions t
  left join accounts a on a.id = t.account_id
  left join categories c on c.id = t.category_id
  left join accounts ta on ta.id = t.transfer_account_id
  left join goals g on g.id = t.goal_id
  where ${where}
`;

export async function getTransactions(uid: number, filters: TransactionFilters = {}) {
  const limit = Math.min(Math.max(filters.limit ?? 100, 1), 500);
  const offset = Math.max(filters.offset ?? 0, 0);
  const order =
    filters.sort === "amount" ? sql`t.amount desc, t.date desc` : sql`t.date desc, t.id desc`;
  return rows<TransactionRow>(sql`
    ${transactionSelect(transactionWhere(uid, filters))}
    order by ${order}
    limit ${limit} offset ${offset}
  `);
}

export async function countTransactions(uid: number, filters: TransactionFilters = {}) {
  const list = await rows<{ total: number }>(sql`
    select count(*)::int as total from transactions t where ${transactionWhere(uid, filters)}
  `);
  return list[0]?.total ?? 0;
}

export async function sumTransactions(uid: number, filters: TransactionFilters = {}) {
  const list = await rows<{ income: number; expense: number; transfers: number; count: number }>(sql`
    select
      coalesce(sum(case when t.type = 'income' then t.amount::float8 end), 0) as income,
      coalesce(sum(case when t.type = 'expense' then t.amount::float8 end), 0) as expense,
      coalesce(sum(case when t.type = 'transfer' then t.amount::float8 end), 0) as transfers,
      count(*)::int as count
    from transactions t
    where ${transactionWhere(uid, filters)}
  `);
  return list[0] ?? { income: 0, expense: 0, transfers: 0, count: 0 };
}

export async function getTransaction(uid: number, id: number) {
  const list = await rows<TransactionRow>(
    sql`${transactionSelect(sql`t.user_id = ${uid} and t.id = ${id}`)} limit 1`,
  );
  return list[0] ?? null;
}

export async function getSimilarTransactions(
  uid: number,
  tx: { id: number; merchant: string | null; description: string },
  limit = 5,
) {
  const key = (tx.merchant ?? "").trim() || tx.description.trim();
  if (!key) return [];
  return rows<TransactionRow>(sql`
    ${transactionSelect(
      sql`t.user_id = ${uid} and t.id <> ${tx.id} and (lower(coalesce(t.merchant, '')) = lower(${key}) or lower(t.description) = lower(${key}))`,
    )}
    order by t.date desc, t.id desc
    limit ${limit}
  `);
}

/* ------------------------------ month summaries ---------------------------- */

export type MonthSummary = { income: number; expense: number; net: number; count: number };

export async function getMonthSummary(uid: number, month: string): Promise<MonthSummary> {
  const { from, to } = monthRange(month);
  const list = await rows<MonthSummary>(sql`
    select
      coalesce(sum(case when t.type = 'income' then t.amount::float8 end), 0) as income,
      coalesce(sum(case when t.type = 'expense' then t.amount::float8 end), 0) as expense,
      coalesce(sum(case when t.type = 'income' then t.amount::float8
                        when t.type = 'expense' then -t.amount::float8 end), 0) as net,
      count(*)::int as count
    from transactions t
    where t.user_id = ${uid} and t.date between ${from}::date and ${to}::date and t.type <> 'transfer'
  `);
  return list[0] ?? { income: 0, expense: 0, net: 0, count: 0 };
}

export type MonthPoint = { month: string; income: number; expense: number; net: number };

export async function getMonthlyTrend(
  uid: number,
  endMonth: string,
  months: number,
  scope: { accountId?: number; categoryId?: number } = {},
) {
  const start = monthRange(shiftMonth(endMonth, -(months - 1))).from;
  const end = monthRange(endMonth).to;
  const extra: SQL[] = [];
  if (scope.accountId) extra.push(sql` and t.account_id = ${scope.accountId}`);
  if (scope.categoryId) extra.push(sql` and t.category_id = ${scope.categoryId}`);
  const data = await rows<{ month: string; income: number; expense: number }>(sql`
    select to_char(t.date, 'YYYY-MM') as month,
           coalesce(sum(case when t.type = 'income' then t.amount::float8 end), 0) as income,
           coalesce(sum(case when t.type = 'expense' then t.amount::float8 end), 0) as expense
    from transactions t
    where t.user_id = ${uid}
      and t.date between ${start}::date and ${end}::date
      and t.type <> 'transfer'
      ${sql.join(extra, sql``)}
    group by 1
  `);
  const map = new Map(data.map((d) => [d.month, d]));
  return Array.from({ length: months }, (_, i): MonthPoint => {
    const key = shiftMonth(endMonth, i - (months - 1));
    const point = map.get(key);
    const income = point?.income ?? 0;
    const expense = point?.expense ?? 0;
    return { month: key, income, expense, net: income - expense };
  });
}

export type BalancePoint = { month: string; balance: number };

/** End-of-month balance (all accounts, or a single one), opening flows included. */
export async function getBalanceTrend(
  uid: number,
  endMonth: string,
  months: number,
  accountId?: number,
) {
  const start = monthRange(shiftMonth(endMonth, -(months - 1))).from;
  const end = monthRange(endMonth).to;

  const startingRows = accountId
    ? await rows<{ starting: number }>(
        sql`select coalesce(sum(starting_balance::float8), 0) as starting from accounts where user_id = ${uid} and id = ${accountId}`,
      )
    : await rows<{ starting: number }>(
        sql`select coalesce(sum(starting_balance::float8), 0) as starting from accounts where user_id = ${uid}`,
      );
  const starting = startingRows[0]?.starting ?? 0;

  const flow = accountId
    ? sql`case
        when t.account_id = ${accountId} and t.type = 'income' then t.amount::float8
        when t.account_id = ${accountId} and t.type = 'transfer' and t.goal_flow = 'out' then t.amount::float8
        when t.account_id = ${accountId} and t.type in ('expense', 'transfer') then -t.amount::float8
        when t.transfer_account_id = ${accountId} and t.type = 'transfer' then t.amount::float8
        else 0 end`
    : sql`case
        when t.type = 'income' then t.amount::float8
        when t.type = 'expense' then -t.amount::float8
        when t.type = 'transfer' and t.goal_flow = 'out' then t.amount::float8
        when t.type = 'transfer' and t.transfer_account_id is null then -t.amount::float8
        else 0 end`;
  const scope = accountId
    ? sql` and (t.account_id = ${accountId} or t.transfer_account_id = ${accountId})`
    : sql``;

  const openingRows = await rows<{ opening: number }>(sql`
    select coalesce(sum(${flow}), 0) as opening
    from transactions t
    where t.user_id = ${uid} and t.date < ${start}::date ${scope}
  `);
  const flows = await rows<{ month: string; net: number }>(sql`
    select to_char(t.date, 'YYYY-MM') as month, coalesce(sum(${flow}), 0) as net
    from transactions t
    where t.user_id = ${uid} and t.date between ${start}::date and ${end}::date ${scope}
    group by 1
  `);

  const map = new Map(flows.map((f) => [f.month, f.net]));
  let running = starting + (openingRows[0]?.opening ?? 0);
  const points: BalancePoint[] = [];
  for (let i = 0; i < months; i += 1) {
    const key = shiftMonth(endMonth, i - (months - 1));
    running += map.get(key) ?? 0;
    points.push({ month: key, balance: Math.round(running * 100) / 100 });
  }
  return { starting, points };
}

/* ------------------------------ breakdowns -------------------------------- */

export type CategorySlice = {
  id: number | null;
  name: string;
  color: string;
  icon: string;
  total: number;
  count: number;
  share: number;
};

export async function getCategoryBreakdown(
  uid: number,
  from: string,
  to: string,
  kind: "expense" | "income" = "expense",
  scope: { accountId?: number } = {},
): Promise<CategorySlice[]> {
  const extra = scope.accountId ? sql` and t.account_id = ${scope.accountId}` : sql``;
  const data = await rows<{
    id: number | null;
    name: string | null;
    color: string | null;
    icon: string | null;
    total: number;
    count: number;
  }>(sql`
    select t.category_id as id,
           coalesce(c.name, 'Sin categoría') as name,
           coalesce(c.color, '#64748b') as color,
           coalesce(c.icon, '❓') as icon,
           sum(t.amount::float8) as total,
           count(*)::int as count
    from transactions t
    left join categories c on c.id = t.category_id
    where t.user_id = ${uid} and t.date between ${from}::date and ${to}::date and t.type = ${kind} ${extra}
    group by t.category_id, c.name, c.color, c.icon
    order by total desc
  `);
  const grand = data.reduce((acc, d) => acc + d.total, 0);
  return data.map((d) => ({
    id: d.id,
    name: d.name ?? "Sin categoría",
    color: d.color ?? "#64748b",
    icon: d.icon ?? "❓",
    total: d.total,
    count: d.count,
    share: grand > 0 ? d.total / grand : 0,
  }));
}

export async function getTopMerchants(
  uid: number,
  from: string,
  to: string,
  limit = 6,
  scope: { categoryId?: number; accountId?: number } = {},
) {
  const extra: SQL[] = [];
  if (scope.categoryId) extra.push(sql` and t.category_id = ${scope.categoryId}`);
  if (scope.accountId) extra.push(sql` and t.account_id = ${scope.accountId}`);
  return rows<{ merchant: string; total: number; count: number }>(sql`
    select coalesce(nullif(trim(t.merchant), ''), nullif(trim(t.description), ''), 'Varios') as merchant,
           sum(t.amount::float8) as total,
           count(*)::int as count
    from transactions t
    where t.user_id = ${uid} and t.date between ${from}::date and ${to}::date and t.type = 'expense'
    ${sql.join(extra, sql``)}
    group by 1
    order by total desc
    limit ${limit}
  `);
}

export async function getDailySpend(uid: number, month: string) {
  const { from, to } = monthRange(month);
  const data = await rows<{ day: string; total: number }>(sql`
    select to_char(t.date, 'YYYY-MM-DD') as day, coalesce(sum(t.amount::float8), 0) as total
    from transactions t
    where t.user_id = ${uid} and t.date between ${from}::date and ${to}::date and t.type = 'expense'
    group by 1
  `);
  const map = new Map(data.map((d) => [d.day, d.total]));
  const out: { day: string; total: number }[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (cursor <= end) {
    const key = cursor.toISOString().slice(0, 10);
    out.push({ day: key, total: map.get(key) ?? 0 });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

/* --------------------------------- budgets --------------------------------- */

export type BudgetWithSpending = {
  id: number;
  categoryId: number;
  month: string;
  amount: number;
  spent: number;
  categoryName: string;
  categoryColor: string;
  categoryIcon: string;
};

export async function getBudgets(uid: number, month: string): Promise<BudgetWithSpending[]> {
  const { from, to } = monthRange(month);
  return rows<BudgetWithSpending>(sql`
    select b.id, b.category_id as "categoryId", b.month, b.amount::float8 as amount,
           coalesce(s.spent, 0)::float8 as spent,
           c.name as "categoryName", c.color as "categoryColor", c.icon as "categoryIcon"
    from budgets b
    join categories c on c.id = b.category_id
    left join (
      select t.category_id, sum(t.amount::float8) as spent
      from transactions t
      where t.user_id = ${uid} and t.type = 'expense' and t.date between ${from}::date and ${to}::date
      group by t.category_id
    ) s on s.category_id = b.category_id
    where b.user_id = ${uid} and b.month = ${month}
    order by (coalesce(s.spent, 0) / nullif(b.amount::float8, 0)) desc nulls last, c.name asc
  `);
}

export async function getBudgetForCategory(uid: number, categoryId: number, month: string) {
  const { from, to } = monthRange(month);
  const list = await rows<{ id: number; amount: number; spent: number }>(sql`
    select b.id, b.amount::float8 as amount,
           coalesce((
             select sum(t.amount::float8) from transactions t
             where t.user_id = ${uid} and t.category_id = b.category_id and t.type = 'expense'
               and t.date between ${from}::date and ${to}::date
           ), 0)::float8 as spent
    from budgets b
    where b.user_id = ${uid} and b.category_id = ${categoryId} and b.month = ${month}
    limit 1
  `);
  return list[0] ?? null;
}

export async function getPreviousMonthBudgets(uid: number, month: string) {
  return rows<{ categoryId: number; amount: number }>(sql`
    select b.category_id as "categoryId", b.amount::float8 as amount
    from budgets b
    where b.user_id = ${uid} and b.month = ${shiftMonth(month, -1)}
  `);
}

export async function getBudgetById(uid: number, id: number) {
  const list = await db
    .select()
    .from(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.userId, uid)))
    .limit(1);
  return list[0] ?? null;
}

/* ---------------------------------- goals ---------------------------------- */

export type GoalView = {
  id: number;
  name: string;
  targetAmount: number;
  savedAmount: number;
  targetDate: string | null;
  color: string;
};

function toGoalView(g: typeof goals.$inferSelect): GoalView {
  return {
    id: g.id,
    name: g.name,
    targetAmount: Number(g.targetAmount),
    savedAmount: Number(g.savedAmount),
    targetDate: g.targetDate,
    color: g.color,
  };
}

export async function getGoalList(uid: number) {
  const list = await db
    .select()
    .from(goals)
    .where(eq(goals.userId, uid))
    .orderBy(asc(goals.createdAt), asc(goals.id));
  return list.map(toGoalView);
}

export async function getGoal(uid: number, id: number) {
  const list = await db
    .select()
    .from(goals)
    .where(and(eq(goals.id, id), eq(goals.userId, uid)))
    .limit(1);
  return list[0] ? toGoalView(list[0]) : null;
}

/* ---------------------------------- misc ----------------------------------- */

export async function getAccountById(uid: number, id: number) {
  const list = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, uid)))
    .limit(1);
  return list[0] ?? null;
}

export async function getCategoryById(uid: number, id: number) {
  const list = await db
    .select()
    .from(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, uid)))
    .limit(1);
  return list[0] ?? null;
}

export async function countRows(uid: number) {
  const list = await rows<{
    accounts: number;
    categories: number;
    transactions: number;
    budgets: number;
    goals: number;
  }>(sql`
    select
      (select count(*)::int from accounts where user_id = ${uid}) as accounts,
      (select count(*)::int from categories where user_id = ${uid}) as categories,
      (select count(*)::int from transactions where user_id = ${uid}) as transactions,
      (select count(*)::int from budgets where user_id = ${uid}) as budgets,
      (select count(*)::int from goals where user_id = ${uid}) as goals
  `);
  return list[0] ?? { accounts: 0, categories: 0, transactions: 0, budgets: 0, goals: 0 };
}

/** Same merchant + same amount in 3 of the last 4 months → probably a subscription. */
/** Full transaction dump for statistical profiling (capped for safety). */
export async function getAllTransactionsForProfile(uid: number, limit = 5000) {
  return rows<TransactionRow>(sql`
    ${transactionSelect(sql`t.user_id = ${uid}`)}
    order by t.date desc, t.id desc
    limit ${limit}
  `);
}

export async function getUpcomingRecurring(uid: number, month: string) {
  const start = monthRange(shiftMonth(month, -3)).from;
  const end = monthRange(month).to;
  return rows<{ label: string; amount: number; hits: number; lastDate: string; icon: string | null }>(sql`
    select label, avg(amount::float8) as amount, count(distinct m)::int as hits,
           max(day)::text as "lastDate", max(icon) as icon
    from (
      select coalesce(nullif(trim(t.merchant), ''), nullif(trim(t.description), ''), 'Varios') as label,
             t.amount, to_char(t.date, 'YYYY-MM') as m, t.date::text as day, c.icon
      from transactions t
      left join categories c on c.id = t.category_id
      where t.user_id = ${uid} and t.type = 'expense' and t.date between ${start}::date and ${end}::date
    ) x
    group by label, x.amount
    having count(distinct m) >= 3
    order by amount desc
    limit 6
  `);
}
