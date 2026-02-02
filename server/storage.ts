import { 
  users, giftCards, transactions, fraudDetections, purchases,
  type User, type GiftCard, type Transaction, type FraudDetection, type Purchase,
  type InsertUser, type InsertGiftCard, type InsertTransaction, 
  type InsertFraudDetection, type InsertPurchase 
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, count, sql } from "drizzle-orm";

// Updated interface with CRUD methods for all entities
export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  
  // Gift card operations
  getAllGiftCards(): Promise<GiftCard[]>;
  getGiftCard(id: string): Promise<GiftCard | undefined>;
  createGiftCard(giftCard: InsertGiftCard): Promise<GiftCard>;
  
  // Transaction operations
  getAllTransactions(): Promise<Transaction[]>;
  getTransaction(id: string): Promise<Transaction | undefined>;
  getTransactionsByUser(userId: string): Promise<Transaction[]>;
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  updateTransactionStatus(id: string, status: string): Promise<void>;
  
  // Fraud detection operations
  getFraudDetection(id: string): Promise<FraudDetection | undefined>;
  getFraudDetectionByTransaction(transactionId: string): Promise<FraudDetection | undefined>;
  createFraudDetection(fraudDetection: InsertFraudDetection): Promise<FraudDetection>;
  getAllFraudDetections(): Promise<FraudDetection[]>;
  
  // Purchase operations
  getAllPurchases(): Promise<Purchase[]>;
  getPurchase(id: string): Promise<Purchase | undefined>;
  getPurchasesByUser(userId: string): Promise<Purchase[]>;
  createPurchase(purchase: InsertPurchase): Promise<Purchase>;
  
  // Analytics operations
  getTransactionStats(): Promise<{ total: number; today: number; thisWeek: number; thisMonth: number }>;
  getFraudStats(): Promise<{ totalFraud: number; totalLegit: number; fraudRate: number }>;
  getRecentTransactions(limit: number): Promise<Transaction[]>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  // Gift card operations
  async getAllGiftCards(): Promise<GiftCard[]> {
    return await db.select().from(giftCards).where(eq(giftCards.isActive, true));
  }

  async getGiftCard(id: string): Promise<GiftCard | undefined> {
    const [giftCard] = await db.select().from(giftCards).where(eq(giftCards.id, id));
    return giftCard || undefined;
  }

  async createGiftCard(insertGiftCard: InsertGiftCard): Promise<GiftCard> {
    const [giftCard] = await db
      .insert(giftCards)
      .values(insertGiftCard)
      .returning();
    return giftCard;
  }

  // Transaction operations
  async getAllTransactions(): Promise<Transaction[]> {
    return await db.select().from(transactions).orderBy(desc(transactions.createdAt));
  }

  async getTransaction(id: string): Promise<Transaction | undefined> {
    const [transaction] = await db.select().from(transactions).where(eq(transactions.id, id));
    return transaction || undefined;
  }

  async getTransactionsByUser(userId: string): Promise<Transaction[]> {
    return await db.select().from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.createdAt));
  }

  async createTransaction(insertTransaction: InsertTransaction): Promise<Transaction> {
    const [transaction] = await db
      .insert(transactions)
      .values(insertTransaction)
      .returning();
    return transaction;
  }

  async updateTransactionStatus(id: string, status: string): Promise<void> {
    await db
      .update(transactions)
      .set({ status })
      .where(eq(transactions.id, id));
  }

  // Fraud detection operations
  async getFraudDetection(id: string): Promise<FraudDetection | undefined> {
    const [fraudDetection] = await db.select().from(fraudDetections).where(eq(fraudDetections.id, id));
    return fraudDetection || undefined;
  }

  async getFraudDetectionByTransaction(transactionId: string): Promise<FraudDetection | undefined> {
    const [fraudDetection] = await db.select().from(fraudDetections)
      .where(eq(fraudDetections.transactionId, transactionId));
    return fraudDetection || undefined;
  }

  async createFraudDetection(insertFraudDetection: InsertFraudDetection): Promise<FraudDetection> {
    const [fraudDetection] = await db
      .insert(fraudDetections)
      .values(insertFraudDetection)
      .returning();
    return fraudDetection;
  }

  async getAllFraudDetections(): Promise<FraudDetection[]> {
    return await db.select().from(fraudDetections).orderBy(desc(fraudDetections.createdAt));
  }

  // Purchase operations
  async getAllPurchases(): Promise<Purchase[]> {
    return await db.select().from(purchases).orderBy(desc(purchases.createdAt));
  }

  async getPurchase(id: string): Promise<Purchase | undefined> {
    const [purchase] = await db.select().from(purchases).where(eq(purchases.id, id));
    return purchase || undefined;
  }

  async getPurchasesByUser(userId: string): Promise<Purchase[]> {
    return await db.select().from(purchases)
      .where(eq(purchases.userId, userId))
      .orderBy(desc(purchases.createdAt));
  }

  async createPurchase(insertPurchase: InsertPurchase): Promise<Purchase> {
    const [purchase] = await db
      .insert(purchases)
      .values(insertPurchase)
      .returning();
    return purchase;
  }

  // Analytics operations
  async getTransactionStats(): Promise<{ total: number; today: number; thisWeek: number; thisMonth: number }> {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const thisWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalResult] = await db.select({ count: count() }).from(transactions);
    const [todayResult] = await db.select({ count: count() }).from(transactions)
      .where(sql`${transactions.createdAt} >= ${today}`);
    const [weekResult] = await db.select({ count: count() }).from(transactions)
      .where(sql`${transactions.createdAt} >= ${thisWeek}`);
    const [monthResult] = await db.select({ count: count() }).from(transactions)
      .where(sql`${transactions.createdAt} >= ${thisMonth}`);

    return {
      total: totalResult.count || 0,
      today: todayResult.count || 0,
      thisWeek: weekResult.count || 0,
      thisMonth: monthResult.count || 0,
    };
  }

  async getFraudStats(): Promise<{ totalFraud: number; totalLegit: number; fraudRate: number }> {
    const [fraudResult] = await db.select({ count: count() }).from(fraudDetections)
      .where(eq(fraudDetections.isFraud, true));
    const [legitResult] = await db.select({ count: count() }).from(fraudDetections)
      .where(eq(fraudDetections.isFraud, false));

    const totalFraud = fraudResult.count || 0;
    const totalLegit = legitResult.count || 0;
    const total = totalFraud + totalLegit;
    const fraudRate = total > 0 ? (totalFraud / total) * 100 : 0;

    return {
      totalFraud,
      totalLegit,
      fraudRate: Math.round(fraudRate * 100) / 100, // Round to 2 decimal places
    };
  }

  async getRecentTransactions(limit: number = 10): Promise<Transaction[]> {
    return await db.select().from(transactions)
      .orderBy(desc(transactions.createdAt))
      .limit(limit);
  }
}

export const storage = new DatabaseStorage();