import { Router, type IRouter } from "express";
import { eq, and, gte, lte, sql, desc } from "drizzle-orm";
import { db, transactionsTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.get("/analytics/summary", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;

  const result = await db
    .select({
      type: transactionsTable.type,
      total: sql<number>`COALESCE(SUM(${transactionsTable.amount}::numeric), 0)`,
    })
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .groupBy(transactionsTable.type);

  let totalAdded = 0;
  let totalProfit = 0;
  let totalLoss = 0;
  let totalWithdrawal = 0;

  for (const row of result) {
    const val = Number(row.total);
    if (row.type === "add_money") totalAdded = val;
    else if (row.type === "profit") totalProfit = val;
    else if (row.type === "loss") totalLoss = val;
    else if (row.type === "withdrawal") totalWithdrawal = val;
  }

  const currentBalance = totalAdded + totalProfit - totalLoss - totalWithdrawal;
  const totalInvested = totalAdded;
  const growthPercent = totalInvested > 0
    ? ((currentBalance - totalInvested) / totalInvested) * 100
    : 0;

  res.json({
    totalAdded,
    totalProfit,
    totalLoss,
    totalWithdrawal,
    currentBalance,
    growthPercent: Math.round(growthPercent * 100) / 100,
  });
});

router.get("/analytics/chart", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const period = (req.query.period as string) ?? "monthly";
  const startDate = req.query.startDate as string | undefined;
  const endDate = req.query.endDate as string | undefined;

  const conditions = [eq(transactionsTable.userId, userId)];
  if (startDate) conditions.push(gte(transactionsTable.transactionDate, startDate));
  if (endDate) conditions.push(lte(transactionsTable.transactionDate, endDate));

  let dateTrunc: string;
  let labelFormat: string;

  switch (period) {
    case "daily":
      dateTrunc = "day";
      labelFormat = "YYYY-MM-DD";
      break;
    case "weekly":
      dateTrunc = "week";
      labelFormat = "YYYY-WW";
      break;
    case "yearly":
      dateTrunc = "year";
      labelFormat = "YYYY";
      break;
    default:
      dateTrunc = "month";
      labelFormat = "YYYY-MM";
  }

  const rows = await db
    .select({
      label: sql<string>`TO_CHAR(DATE_TRUNC(${sql.raw(`'${dateTrunc}'`)}, ${transactionsTable.transactionDate}::date), ${sql.raw(`'${labelFormat}'`)})`,
      type: transactionsTable.type,
      total: sql<number>`COALESCE(SUM(${transactionsTable.amount}::numeric), 0)`,
    })
    .from(transactionsTable)
    .where(and(...conditions))
    .groupBy(
      sql`DATE_TRUNC(${sql.raw(`'${dateTrunc}'`)}, ${transactionsTable.transactionDate}::date)`,
      transactionsTable.type
    )
    .orderBy(sql`DATE_TRUNC(${sql.raw(`'${dateTrunc}'`)}, ${transactionsTable.transactionDate}::date)`);

  const buckets = new Map<string, { profit: number; loss: number; added: number; withdrawal: number }>();
  for (const row of rows) {
    if (!buckets.has(row.label)) {
      buckets.set(row.label, { profit: 0, loss: 0, added: 0, withdrawal: 0 });
    }
    const bucket = buckets.get(row.label)!;
    const val = Number(row.total);
    if (row.type === "profit") bucket.profit = val;
    else if (row.type === "loss") bucket.loss = val;
    else if (row.type === "add_money") bucket.added = val;
    else if (row.type === "withdrawal") bucket.withdrawal = val;
  }

  let runningBalance = 0;
  const data = Array.from(buckets.entries()).map(([label, b]) => {
    runningBalance += b.added + b.profit - b.loss - b.withdrawal;
    return {
      label,
      profit: b.profit,
      loss: b.loss,
      added: b.added,
      balance: Math.max(0, runningBalance),
    };
  });

  res.json({ data, period });
});

router.get("/analytics/monthly-performance", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const year = req.query.year ? parseInt(req.query.year as string, 10) : new Date().getFullYear();

  const rows = await db
    .select({
      month: sql<number>`EXTRACT(MONTH FROM ${transactionsTable.transactionDate}::date)::int`,
      type: transactionsTable.type,
      total: sql<number>`COALESCE(SUM(${transactionsTable.amount}::numeric), 0)`,
    })
    .from(transactionsTable)
    .where(
      and(
        eq(transactionsTable.userId, userId),
        sql`EXTRACT(YEAR FROM ${transactionsTable.transactionDate}::date) = ${year}`
      )
    )
    .groupBy(
      sql`EXTRACT(MONTH FROM ${transactionsTable.transactionDate}::date)`,
      transactionsTable.type
    )
    .orderBy(sql`EXTRACT(MONTH FROM ${transactionsTable.transactionDate}::date)`);

  const MONTH_NAMES = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

  const monthMap = new Map<number, { profit: number; loss: number; added: number; withdrawal: number }>();
  for (const row of rows) {
    if (!monthMap.has(row.month)) {
      monthMap.set(row.month, { profit: 0, loss: 0, added: 0, withdrawal: 0 });
    }
    const m = monthMap.get(row.month)!;
    const val = Number(row.total);
    if (row.type === "profit") m.profit = val;
    else if (row.type === "loss") m.loss = val;
    else if (row.type === "add_money") m.added = val;
    else if (row.type === "withdrawal") m.withdrawal = val;
  }

  const performance = Array.from({ length: 12 }, (_, i) => {
    const month = i + 1;
    const m = monthMap.get(month) ?? { profit: 0, loss: 0, added: 0, withdrawal: 0 };
    return {
      month,
      year,
      monthName: MONTH_NAMES[i],
      profit: m.profit,
      loss: m.loss,
      added: m.added,
      withdrawal: m.withdrawal,
      netPL: m.profit - m.loss,
    };
  });

  res.json(performance);
});

router.get("/analytics/recent-activity", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const limit = req.query.limit ? Math.min(parseInt(req.query.limit as string, 10), 50) : 10;

  const transactions = await db
    .select()
    .from(transactionsTable)
    .where(eq(transactionsTable.userId, userId))
    .orderBy(desc(transactionsTable.createdAt))
    .limit(limit);

  res.json(
    transactions.map((t) => ({
      id: t.id,
      userId: t.userId,
      type: t.type,
      amount: parseFloat(t.amount),
      note: t.note,
      transactionDate: t.transactionDate,
      createdAt: t.createdAt.toISOString(),
    }))
  );
});

export default router;
