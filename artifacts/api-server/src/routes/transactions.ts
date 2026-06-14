import { Router, type IRouter } from "express";
import { eq, and, gte, lte, ilike, desc, asc, sql } from "drizzle-orm";
import { db, transactionsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/transactions", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const { type, startDate, endDate, search, sort, limit, offset } = req.query as Record<string, string | undefined>;

  const conditions = [eq(transactionsTable.userId, userId)];

  if (type && ["add_money", "profit", "loss", "withdrawal"].includes(type)) {
    conditions.push(eq(transactionsTable.type, type as "add_money" | "profit" | "loss" | "withdrawal"));
  }
  if (startDate) {
    conditions.push(gte(transactionsTable.transactionDate, startDate));
  }
  if (endDate) {
    conditions.push(lte(transactionsTable.transactionDate, endDate));
  }
  if (search) {
    conditions.push(ilike(transactionsTable.note, `%${search}%`));
  }

  const orderBy = sort === "oldest" ? asc(transactionsTable.transactionDate) : desc(transactionsTable.transactionDate);
  const lim = limit ? Math.min(parseInt(limit, 10), 200) : 50;
  const off = offset ? parseInt(offset, 10) : 0;

  const [transactions, countResult] = await Promise.all([
    db
      .select()
      .from(transactionsTable)
      .where(and(...conditions))
      .orderBy(orderBy)
      .limit(lim)
      .offset(off),
    db
      .select({ count: sql<number>`count(*)` })
      .from(transactionsTable)
      .where(and(...conditions)),
  ]);

  const total = Number(countResult[0]?.count ?? 0);

  res.json({
    transactions: transactions.map((t) => ({
      id: t.id,
      userId: t.userId,
      type: t.type,
      amount: parseFloat(t.amount),
      note: t.note,
      transactionDate: t.transactionDate,
      createdAt: t.createdAt.toISOString(),
    })),
    total,
  });
});

router.post("/transactions", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const { type, amount, note, transactionDate } = req.body as {
    type?: string;
    amount?: number;
    note?: string | null;
    transactionDate?: string | null;
  };

  if (!type || !["add_money", "profit", "loss", "withdrawal"].includes(type)) {
    res.status(400).json({ error: "Valid type is required" });
    return;
  }
  if (amount == null || isNaN(Number(amount)) || Number(amount) <= 0) {
    res.status(400).json({ error: "Valid positive amount is required" });
    return;
  }

  const txDate = transactionDate ?? new Date().toISOString().split("T")[0];

  const [transaction] = await db
    .insert(transactionsTable)
    .values({
      userId,
      type: type as "add_money" | "profit" | "loss" | "withdrawal",
      amount: String(amount),
      note: note ?? null,
      transactionDate: txDate,
    })
    .returning();

  res.status(201).json({
    id: transaction.id,
    userId: transaction.userId,
    type: transaction.type,
    amount: parseFloat(transaction.amount),
    note: transaction.note,
    transactionDate: transaction.transactionDate,
    createdAt: transaction.createdAt.toISOString(),
  });
});

router.get("/transactions/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [transaction] = await db
    .select()
    .from(transactionsTable)
    .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, userId)));

  if (!transaction) {
    res.status(404).json({ error: "Transaction not found" });
    return;
  }

  res.json({
    id: transaction.id,
    userId: transaction.userId,
    type: transaction.type,
    amount: parseFloat(transaction.amount),
    note: transaction.note,
    transactionDate: transaction.transactionDate,
    createdAt: transaction.createdAt.toISOString(),
  });
});

router.patch("/transactions/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const { type, amount, note, transactionDate } = req.body as {
    type?: string;
    amount?: number;
    note?: string | null;
    transactionDate?: string | null;
  };

  const updates: Partial<{
    type: "add_money" | "profit" | "loss" | "withdrawal";
    amount: string;
    note: string | null;
    transactionDate: string;
  }> = {};

  if (type && ["add_money", "profit", "loss", "withdrawal"].includes(type)) {
    updates.type = type as "add_money" | "profit" | "loss" | "withdrawal";
  }
  if (amount != null && !isNaN(Number(amount)) && Number(amount) > 0) {
    updates.amount = String(amount);
  }
  if (note !== undefined) {
    updates.note = note;
  }
  if (transactionDate) {
    updates.transactionDate = transactionDate;
  }

  const [transaction] = await db
    .update(transactionsTable)
    .set(updates)
    .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, userId)))
    .returning();

  if (!transaction) {
    res.status(404).json({ error: "Transaction not found" });
    return;
  }

  res.json({
    id: transaction.id,
    userId: transaction.userId,
    type: transaction.type,
    amount: parseFloat(transaction.amount),
    note: transaction.note,
    transactionDate: transaction.transactionDate,
    createdAt: transaction.createdAt.toISOString(),
  });
});

router.delete("/transactions/:id", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const id = parseInt(rawId, 10);

  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }

  const [deleted] = await db
    .delete(transactionsTable)
    .where(and(eq(transactionsTable.id, id), eq(transactionsTable.userId, userId)))
    .returning();

  if (!deleted) {
    res.status(404).json({ error: "Transaction not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
