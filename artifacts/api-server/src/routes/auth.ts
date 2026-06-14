import { Router, type IRouter } from "express";
import { eq, and, gt } from "drizzle-orm";
import { db, usersTable, otpCodesTable } from "@workspace/db";
import { logger } from "../lib/logger";

declare module "express-session" {
  interface SessionData {
    userId: number;
  }
}

const router: IRouter = Router();

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

router.post("/auth/send-otp", async (req, res): Promise<void> => {
  const { mobile, isSignup } = req.body as {
    mobile?: string;
    isSignup?: boolean;
  };

  if (!mobile || typeof mobile !== "string" || mobile.trim().length < 6) {
    res.status(400).json({ error: "Valid mobile number is required" });
    return;
  }

  const cleanMobile = mobile.trim();

  if (isSignup) {
    const [existing] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.mobile, cleanMobile));
    if (existing) {
      res.status(400).json({ error: "Mobile number already registered. Please login instead." });
      return;
    }
  } else {
    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.mobile, cleanMobile));
    if (!user) {
      res.status(400).json({ error: "Mobile number not registered. Please sign up first." });
      return;
    }
  }

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

  await db.insert(otpCodesTable).values({
    mobile: cleanMobile,
    otp,
    used: false,
    expiresAt,
  });

  req.log.info({ mobile: cleanMobile }, "OTP generated");

  res.json({
    message: "OTP sent successfully",
    otp,
  });
});

router.post("/auth/verify-otp", async (req, res): Promise<void> => {
  const { mobile, otp, firstName, age } = req.body as {
    mobile?: string;
    otp?: string;
    firstName?: string;
    age?: number;
  };

  if (!mobile || !otp) {
    res.status(400).json({ error: "Mobile and OTP are required" });
    return;
  }

  const cleanMobile = mobile.trim();
  const now = new Date();

  const [otpRecord] = await db
    .select()
    .from(otpCodesTable)
    .where(
      and(
        eq(otpCodesTable.mobile, cleanMobile),
        eq(otpCodesTable.otp, otp),
        eq(otpCodesTable.used, false),
        gt(otpCodesTable.expiresAt, now),
      )
    )
    .orderBy(otpCodesTable.createdAt)
    .limit(1);

  if (!otpRecord) {
    res.status(400).json({ error: "Invalid or expired OTP" });
    return;
  }

  await db
    .update(otpCodesTable)
    .set({ used: true })
    .where(eq(otpCodesTable.id, otpRecord.id));

  let [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.mobile, cleanMobile));

  if (!user) {
    const [created] = await db
      .insert(usersTable)
      .values({
        mobile: cleanMobile,
        firstName: firstName ?? null,
        age: age ?? null,
      })
      .returning();
    user = created;
  }

  req.session.userId = user.id;

  req.session.save((err) => {
    if (err) {
      req.log.error({ err }, "Failed to save session");
      res.status(500).json({ error: "Authentication failed — session could not be saved" });
      return;
    }

    req.log.info({ userId: user.id }, "User authenticated");

    res.json({
      user: {
        id: user.id,
        firstName: user.firstName,
        age: user.age,
        mobile: user.mobile,
        createdAt: user.createdAt.toISOString(),
      },
      message: "Authenticated successfully",
    });
  });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  req.session.destroy((err) => {
    if (err) {
      logger.error({ err }, "Failed to destroy session");
    }
  });
  res.json({ message: "Logged out successfully" });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  if (!req.session.userId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, req.session.userId));

  if (!user) {
    req.session.destroy(() => {});
    res.status(401).json({ error: "User not found" });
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
