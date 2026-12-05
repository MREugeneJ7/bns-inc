import {
  boolean,
  date,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

/** People. The shared demo is just a user flagged with `is_demo`. */
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    /** Lower-cased unique handle. */
    username: text("username").notNull(),
    /**
     * Argon2id PHC string (m = 1 GiB, t = 6, p = 1) sealed with
     * ChaCha20-Poly1305 using a server-side key. Null for the demo user.
     */
    passwordSealed: text("password_sealed"),
    isDemo: boolean("is_demo").notNull().default(false),
    createdAt: createdAt(),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("users_username_key").on(t.username)],
);

/** Server secrets (fallback master key when YAFTA_SECRET is not set). */
export const appSecrets = pgTable("app_secrets", {
  name: text("name").primaryKey(),
  value: text("value").notNull(),
  createdAt: createdAt(),
});

const ownerId = () =>
  integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" });

/** Bank / wallet accounts the user tracks money in. */
export const accounts = pgTable(
  "accounts",
  {
    id: serial("id").primaryKey(),
    userId: ownerId(),
    name: text("name").notNull(),
    /** checking | savings | credit | cash | investment */
    type: text("type").notNull().default("checking"),
    institution: text("institution"),
    currency: text("currency").notNull().default("EUR"),
    startingBalance: numeric("starting_balance", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    color: text("color").notNull().default("#6366f1"),
    archived: boolean("archived").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("accounts_user_idx").on(t.userId)],
);

/** Spending / income categories. */
export const categories = pgTable(
  "categories",
  {
    id: serial("id").primaryKey(),
    userId: ownerId(),
    name: text("name").notNull(),
    /** expense | income */
    kind: text("kind").notNull().default("expense"),
    color: text("color").notNull().default("#64748b"),
    icon: text("icon").notNull().default("💸"),
    createdAt: createdAt(),
  },
  (t) => [index("categories_user_idx").on(t.userId)],
);

/** Every movement of money. Transfers move between two accounts. */
export const transactions = pgTable(
  "transactions",
  {
    id: serial("id").primaryKey(),
    userId: ownerId(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    categoryId: integer("category_id").references(() => categories.id, {
      onDelete: "set null",
    }),
    /** income | expense | transfer */
    type: text("type").notNull().default("expense"),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    description: text("description").notNull().default(""),
    merchant: text("merchant"),
    location: text("location"),
    latitude: numeric("latitude", { precision: 9, scale: 6 }),
    longitude: numeric("longitude", { precision: 9, scale: 6 }),
    notes: text("notes"),
    date: date("date").notNull(),
    transferAccountId: integer("transfer_account_id").references(
      () => accounts.id,
      { onDelete: "set null" },
    ),
    /** Set when the movement is a contribution to / withdrawal from a goal. */
    goalId: integer("goal_id").references(() => goals.id, { onDelete: "set null" }),
    /** in = money leaves the account into the goal · out = money comes back from the goal */
    goalFlow: text("goal_flow"),
    createdAt: createdAt(),
  },
  (t) => [
    index("transactions_user_date_idx").on(t.userId, t.date),
    index("transactions_account_idx").on(t.accountId),
    index("transactions_category_idx").on(t.categoryId),
  ],
);

/** Monthly budget per category, `month` is stored as `YYYY-MM`. */
export const budgets = pgTable(
  "budgets",
  {
    id: serial("id").primaryKey(),
    userId: ownerId(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
    month: text("month").notNull(),
    amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("budgets_category_month_key").on(t.categoryId, t.month),
    index("budgets_user_month_idx").on(t.userId, t.month),
  ],
);

/** Savings goals. */
export const goals = pgTable(
  "goals",
  {
    id: serial("id").primaryKey(),
    userId: ownerId(),
    name: text("name").notNull(),
    targetAmount: numeric("target_amount", { precision: 14, scale: 2 }).notNull(),
    savedAmount: numeric("saved_amount", { precision: 14, scale: 2 })
      .notNull()
      .default("0"),
    targetDate: date("target_date"),
    color: text("color").notNull().default("#22d3ee"),
    createdAt: createdAt(),
  },
  (t) => [index("goals_user_idx").on(t.userId)],
);

/** Per-user preferences. */
export const userSettings = pgTable("user_settings", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  displayName: text("display_name").notNull().default("Tú"),
  currency: text("currency").notNull().default("EUR"),
  locale: text("locale").notNull().default("es-ES"),
  homeLocation: text("home_location"),
  seeded: boolean("seeded").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** OAuth2 authorization codes (single-use, short-lived). */
export const oauthCodes = pgTable("oauth_codes", {
  id: serial("id").primaryKey(),
  codeHash: text("code_hash").notNull(),
  userId: integer("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull().default("yafta-web"),
  redirectUri: text("redirect_uri"),
  scope: text("scope").notNull().default("finances"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
}, (t) => [uniqueIndex("oauth_codes_hash_key").on(t.codeHash)]);

/** OAuth2 access & refresh tokens, stored as SHA-256 hashes. */
export const oauthTokens = pgTable(
  "oauth_tokens",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull(),
    /** access | refresh */
    kind: text("kind").notNull(),
    clientId: text("client_id").notNull().default("yafta-web"),
    scope: text("scope").notNull().default("finances"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("oauth_tokens_hash_key").on(t.tokenHash), index("oauth_tokens_user_idx").on(t.userId)],
);

/**
 * Geocoding cache: every place resolved through the public APIs is stored here
 * so we never hammer Nominatim/Photon/Open-Meteo for the same query twice.
 */
export const geocodeCache = pgTable(
  "geocode_cache",
  {
    id: serial("id").primaryKey(),
    /** Normalised lookup key, e.g. "la orotava" */
    queryKey: text("query_key").notNull(),
    displayName: text("display_name").notNull(),
    country: text("country"),
    countryCode: text("country_code"),
    latitude: numeric("latitude", { precision: 9, scale: 6 }).notNull(),
    longitude: numeric("longitude", { precision: 9, scale: 6 }).notNull(),
    /** nominatim | photon | open-meteo | gazetteer */
    source: text("source").notNull(),
    hits: integer("hits").notNull().default(1),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("geocode_cache_query_key").on(t.queryKey)],
);

export type User = typeof users.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type Budget = typeof budgets.$inferSelect;
export type Goal = typeof goals.$inferSelect;
export type UserSettings = typeof userSettings.$inferSelect;
