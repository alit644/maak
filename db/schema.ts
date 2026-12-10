import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ============================================================================
// Enums
// ============================================================================

export const userRoleEnum = pgEnum("user_role", ["caregiver", "admin"]);

export const diabetesTreatmentEnum = pgEnum("diabetes_treatment", [
  "insulin",
  "oral",
  "both",
  "diet_only",
]);

export const ckdStageEnum = pgEnum("ckd_stage", [
  "none",
  "stage_3a",
  "stage_3b",
  "stage_4",
]);

export const limitSourceEnum = pgEnum("limit_source", [
  "reference_default",
  "doctor_custom",
]);

export const foodCategoryEnum = pgEnum("food_category", [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
  "drink",
  "side",
]);

export const mealTypeEnum = pgEnum("meal_type", [
  "breakfast",
  "lunch",
  "dinner",
  "snack",
]);

export const verdictLevelEnum = pgEnum("verdict_level", [
  "green",
  "yellow",
  "red",
]);

export const actorRoleEnum = pgEnum("actor_role", ["patient", "caregiver"]);

export const readingTypeEnum = pgEnum("reading_type", [
  "glucose",
  "blood_pressure",
]);

export const glucoseContextEnum = pgEnum("glucose_context", [
  "fasting",
  "pre_meal",
  "post_meal_2h",
  "bedtime",
  "random",
]);

export const alertLevelEnum = pgEnum("alert_level", [
  "normal",
  "warning",
  "critical_low",
  "critical_high",
]);

// ============================================================================
// Better Auth Core Tables (Caregiver & Admin accounts)
// ============================================================================

export const users = pgTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    role: userRoleEnum("role").notNull().default("caregiver"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("users_email_idx").on(table.email)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export const accounts = pgTable(
  "accounts",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", {
      withTimezone: true,
    }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
      withTimezone: true,
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("accounts_user_id_idx").on(table.userId)],
);

export const verifications = pgTable("verifications", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ============================================================================
// Patient Domain Tables (MVP)
// ============================================================================

export const patients = pgTable(
  "patients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    caregiverId: text("caregiver_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    displayName: text("display_name").notNull(),
    hasDiabetes: boolean("has_diabetes").notNull().default(true),
    diabetesTreatment: diabetesTreatmentEnum("diabetes_treatment")
      .notNull()
      .default("insulin"),
    hasHypertension: boolean("has_hypertension").notNull().default(true),
    hasCkd: boolean("has_ckd").notNull().default(true),
    ckdStage: ckdStageEnum("ckd_stage").notNull().default("stage_4"),
    ckdFunctionPercent: integer("ckd_function_percent"),
    isDialysis: boolean("is_dialysis").notNull().default(false),
    disclaimerAcceptedAt: timestamp("disclaimer_accepted_at", {
      withTimezone: true,
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("patients_caregiver_id_idx").on(table.caregiverId),
    check("patients_v1_no_dialysis_chk", sql`${table.isDialysis} = false`),
    check(
      "patients_ckd_percent_range_chk",
      sql`${table.ckdFunctionPercent} IS NULL OR (${table.ckdFunctionPercent} >= 1 AND ${table.ckdFunctionPercent} <= 100)`,
    ),
  ],
);

export const patientLimits = pgTable(
  "patient_limits",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    patientId: uuid("patient_id")
      .notNull()
      .unique()
      .references(() => patients.id, { onDelete: "cascade" }),
    dailyCarbsG: integer("daily_carbs_g").notNull().default(150),
    mealCarbsG: integer("meal_carbs_g").notNull().default(45),
    dailySodiumMg: integer("daily_sodium_mg").notNull().default(1500),
    dailyPotassiumMg: integer("daily_potassium_mg").notNull().default(2000),
    dailyPhosphorusMg: integer("daily_phosphorus_mg").notNull().default(800),
    dailyProteinG: integer("daily_protein_g").notNull().default(55),
    glucoseLowMgDl: integer("glucose_low_mg_dl").notNull().default(70),
    glucoseHighMgDl: integer("glucose_high_mg_dl").notNull().default(250),
    source: limitSourceEnum("source").notNull().default("reference_default"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "patient_limits_positive_chk",
      sql`${table.dailyCarbsG} > 0 AND ${table.mealCarbsG} > 0 AND ${table.dailySodiumMg} > 0 AND ${table.dailyPotassiumMg} > 0 AND ${table.dailyPhosphorusMg} > 0 AND ${table.dailyProteinG} > 0 AND ${table.glucoseLowMgDl} > 0 AND ${table.glucoseHighMgDl} > ${table.glucoseLowMgDl}`,
    ),
  ],
);

export const patientPairingTokens = pgTable(
  "patient_pairing_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    codeHash: text("code_hash").notNull().unique(),
    deviceLabel: text("device_label").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("patient_pairing_tokens_patient_idx").on(table.patientId)],
);

export const patientDeviceSessions = pgTable(
  "patient_device_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    deviceLabel: text("device_label").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("patient_device_sessions_patient_idx").on(table.patientId)],
);

// ============================================================================
// Levantine Food Catalog & Household Portions (MVP)
// ============================================================================

export const foods = pgTable(
  "foods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    nameAr: text("name_ar").notNull(),
    nameNormalized: text("name_normalized").notNull(),
    aliasesAr: text("aliases_ar").notNull().default(""),
    category: foodCategoryEnum("category").notNull(),
    cuisine: text("cuisine").notNull().default("levantine"),
    dataSource: text("data_source").notNull(),
    verifiedByDietitian: boolean("verified_by_dietitian")
      .notNull()
      .default(false),
    swapTipAr: text("swap_tip_ar"),
    isCustom: boolean("is_custom").notNull().default(false),
    ownerPatientId: uuid("owner_patient_id").references(() => patients.id, {
      onDelete: "cascade",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("foods_name_normalized_idx").on(table.nameNormalized),
    index("foods_category_idx").on(table.category),
  ],
);

export const foodPortions = pgTable(
  "food_portions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    foodId: uuid("food_id")
      .notNull()
      .references(() => foods.id, { onDelete: "cascade" }),
    labelAr: text("label_ar").notNull(),
    grams: integer("grams").notNull(),
    carbsG: numeric("carbs_g", { precision: 7, scale: 2 }).notNull(),
    sodiumMg: numeric("sodium_mg", { precision: 8, scale: 2 }).notNull(),
    potassiumMg: numeric("potassium_mg", { precision: 8, scale: 2 }).notNull(),
    phosphorusMg: numeric("phosphorus_mg", { precision: 8, scale: 2 }).notNull(),
    proteinG: numeric("protein_g", { precision: 7, scale: 2 }).notNull(),
    calories: numeric("calories", { precision: 7, scale: 2 }).notNull(),
    isDefault: boolean("is_default").notNull().default(false),
  },
  (table) => [
    index("food_portions_food_id_idx").on(table.foodId),
    check(
      "food_portions_non_negative_chk",
      sql`${table.grams} > 0 AND ${table.carbsG} >= 0 AND ${table.sodiumMg} >= 0 AND ${table.potassiumMg} >= 0 AND ${table.phosphorusMg} >= 0 AND ${table.proteinG} >= 0 AND ${table.calories} >= 0`,
    ),
  ],
);

// ============================================================================
// Daily Meal Logs & Home Health Readings (MVP)
// ============================================================================

export const mealLogs = pgTable(
  "meal_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    mealType: mealTypeEnum("meal_type").notNull(),
    loggedAt: timestamp("logged_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    totalCarbsG: numeric("total_carbs_g", { precision: 7, scale: 2 }).notNull(),
    totalSodiumMg: numeric("total_sodium_mg", {
      precision: 8,
      scale: 2,
    }).notNull(),
    totalPotassiumMg: numeric("total_potassium_mg", {
      precision: 8,
      scale: 2,
    }).notNull(),
    totalPhosphorusMg: numeric("total_phosphorus_mg", {
      precision: 8,
      scale: 2,
    }).notNull(),
    totalProteinG: numeric("total_protein_g", {
      precision: 7,
      scale: 2,
    }).notNull(),
    overallVerdict: verdictLevelEnum("overall_verdict").notNull(),
    loggedByRole: actorRoleEnum("logged_by_role").notNull(),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("meal_logs_patient_logged_at_idx").on(
      table.patientId,
      table.loggedAt,
    ),
  ],
);

export const mealLogItems = pgTable(
  "meal_log_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    mealLogId: uuid("meal_log_id")
      .notNull()
      .references(() => mealLogs.id, { onDelete: "cascade" }),
    foodId: uuid("food_id")
      .notNull()
      .references(() => foods.id, { onDelete: "restrict" }),
    portionId: uuid("portion_id")
      .notNull()
      .references(() => foodPortions.id, { onDelete: "restrict" }),
    quantity: numeric("quantity", { precision: 5, scale: 2 })
      .notNull()
      .default("1.00"),
    carbsG: numeric("carbs_g", { precision: 7, scale: 2 }).notNull(),
    sodiumMg: numeric("sodium_mg", { precision: 8, scale: 2 }).notNull(),
    potassiumMg: numeric("potassium_mg", { precision: 8, scale: 2 }).notNull(),
    phosphorusMg: numeric("phosphorus_mg", { precision: 8, scale: 2 }).notNull(),
    proteinG: numeric("protein_g", { precision: 7, scale: 2 }).notNull(),
  },
  (table) => [index("meal_log_items_meal_log_id_idx").on(table.mealLogId)],
);

export const healthReadings = pgTable(
  "health_readings",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id, { onDelete: "cascade" }),
    readingType: readingTypeEnum("reading_type").notNull(),
    glucoseMgDl: integer("glucose_mg_dl"),
    glucoseContext: glucoseContextEnum("glucose_context"),
    systolicMmhg: integer("systolic_mmhg"),
    diastolicMmhg: integer("diastolic_mmhg"),
    pulseBpm: integer("pulse_bpm"),
    relatedMealLogId: uuid("related_meal_log_id").references(
      () => mealLogs.id,
      { onDelete: "set null" },
    ),
    alertLevel: alertLevelEnum("alert_level").notNull().default("normal"),
    notes: text("notes"),
    measuredAt: timestamp("measured_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("health_readings_patient_measured_at_idx").on(
      table.patientId,
      table.measuredAt,
    ),
    check(
      "health_readings_payload_chk",
      sql`(${table.readingType} = 'glucose' AND ${table.glucoseMgDl} BETWEEN 20 AND 900) OR (${table.readingType} = 'blood_pressure' AND ${table.systolicMmhg} BETWEEN 50 AND 260 AND ${table.diastolicMmhg} BETWEEN 30 AND 160)`,
    ),
  ],
);
