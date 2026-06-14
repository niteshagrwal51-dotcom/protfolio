import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { requireAuth } from "../middlewares/auth";

const router: IRouter = Router();

router.patch("/users/profile", requireAuth, async (req, res): Promise<void> => {
  const userId = req.session.userId!;
  const { firstName, age } = req.body as { firstName?: string; age?: number };

  const updates: Partial<{ firstName: string | null; age: number | null }> = {};
  if (firstName !== undefined) updates.firstName = firstName || null;
  if (age !== undefined) updates.age = age || null;

  const [user] = await db
    .update(usersTable)
    .set(updates)
    .where(eq(usersTable.id, userId))
    .returning();

  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  res.json({
    id: user.id,
    firstName: user.firstName,
    age: user.age,
    mobile: user.mobile,
    createdAt: user.createdAt.toISOString(),
  });
});

export default router;
