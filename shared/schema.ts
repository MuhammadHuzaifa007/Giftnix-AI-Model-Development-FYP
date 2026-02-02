import { sql } from "drizzle-orm";
import { pgTable, text, varchar, decimal, timestamp, jsonb, boolean, integer } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users table
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
  fullName: text("full_name").notNull(),
  userType: text("user_type").notNull().default("user"), // "user" or "admin"
  phone: text("phone"),
  address: text("address"),
  city: text("city"),
  country: text("country"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Gift cards table
export const giftCards = pgTable("gift_cards", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  category: text("category").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  originalPrice: decimal("original_price", { precision: 10, scale: 2 }),
  discount: integer("discount").default(0),
  imageUrl: text("image_url"),
  description: text("description"),
  isActive: boolean("is_active").default(true).notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Transactions table
export const transactions = pgTable("transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  giftCardId: varchar("gift_card_id").references(() => giftCards.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  cardNumber: text("card_number").notNull(), // Last 4 digits only for security
  cardholderName: text("cardholder_name").notNull(),
  expiryDate: text("expiry_date").notNull(),
  transactionType: text("transaction_type").notNull(), // "purchase", "refund", etc.
  status: text("status").default("pending").notNull(), // "pending", "completed", "failed"
  location: text("location"),
  ipAddress: text("ip_address"),
  deviceInfo: text("device_info"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Fraud detection results table
export const fraudDetections = pgTable("fraud_detections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  transactionId: varchar("transaction_id").references(() => transactions.id),
  amount: decimal("amount", { precision: 10, scale: 2 }).notNull(),
  age: integer("age").notNull(),
  location: text("location").notNull(),
  transactionType: text("transaction_type").notNull(),
  previousTransactions: integer("previous_transactions").default(0),
  riskScore: decimal("risk_score", { precision: 5, scale: 2 }).notNull(),
  confidenceScore: decimal("confidence_score", { precision: 5, scale: 2 }).notNull(),
  isFraud: boolean("is_fraud").notNull(),
  riskFactors: jsonb("risk_factors"), // Store array of risk factors
  aiModelVersion: text("ai_model_version").default("v1.0"),
  processingTime: integer("processing_time_ms"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Purchase history table  
export const purchases = pgTable("purchases", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  transactionId: varchar("transaction_id").references(() => transactions.id).notNull(),
  giftCardId: varchar("gift_card_id").references(() => giftCards.id).notNull(),
  quantity: integer("quantity").default(1).notNull(),
  totalAmount: decimal("total_amount", { precision: 10, scale: 2 }).notNull(),
  status: text("status").default("active").notNull(), // "active", "used", "expired"
  giftCardCode: text("gift_card_code"), // The actual gift card code
  expiryDate: timestamp("expiry_date"),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  transactions: many(transactions),
  purchases: many(purchases),
}));

export const giftCardsRelations = relations(giftCards, ({ many }) => ({
  transactions: many(transactions),
  purchases: many(purchases),
}));

export const transactionsRelations = relations(transactions, ({ one, many }) => ({
  user: one(users, {
    fields: [transactions.userId],
    references: [users.id],
  }),
  giftCard: one(giftCards, {
    fields: [transactions.giftCardId],
    references: [giftCards.id],
  }),
  fraudDetection: one(fraudDetections, {
    fields: [transactions.id],
    references: [fraudDetections.transactionId],
  }),
  purchase: one(purchases, {
    fields: [transactions.id],
    references: [purchases.transactionId],
  }),
}));

export const fraudDetectionsRelations = relations(fraudDetections, ({ one }) => ({
  transaction: one(transactions, {
    fields: [fraudDetections.transactionId],
    references: [transactions.id],
  }),
}));

export const purchasesRelations = relations(purchases, ({ one }) => ({
  user: one(users, {
    fields: [purchases.userId],
    references: [users.id],
  }),
  transaction: one(transactions, {
    fields: [purchases.transactionId],
    references: [transactions.id],
  }),
  giftCard: one(giftCards, {
    fields: [purchases.giftCardId],
    references: [giftCards.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertGiftCardSchema = createInsertSchema(giftCards).omit({
  id: true,
  createdAt: true,
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  createdAt: true,
});

export const insertFraudDetectionSchema = createInsertSchema(fraudDetections).omit({
  id: true,
  createdAt: true,
});

export const insertPurchaseSchema = createInsertSchema(purchases).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type GiftCard = typeof giftCards.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type FraudDetection = typeof fraudDetections.$inferSelect;
export type Purchase = typeof purchases.$inferSelect;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertGiftCard = z.infer<typeof insertGiftCardSchema>;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type InsertFraudDetection = z.infer<typeof insertFraudDetectionSchema>;
export type InsertPurchase = z.infer<typeof insertPurchaseSchema>;
