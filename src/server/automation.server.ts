import { getDb, getSetting } from "./db.server";
import { sendAbandonedCartEmail } from "./email.server";
import { mapAbandonedCartRow } from "./mappers.server";

let schedulerStarted = false;

export async function processAbandonedCarts(options?: { forceAll?: boolean }): Promise<{
  processed: number;
}> {
  const autoEnabled = getSetting("auto_email_enabled", "1") === "1";
  if (!autoEnabled && !options?.forceAll) {
    return { processed: 0 };
  }

  const db = getDb();
  const minutes = Math.max(
    1,
    parseInt(getSetting("abandoned_cart_minutes", "15"), 10) || 15,
  );

  const query = options?.forceAll
    ? `SELECT * FROM abandoned_carts
       WHERE recovered = 0 AND reminder_sent_at IS NULL AND email IS NOT NULL AND TRIM(email) != ''`
    : `SELECT * FROM abandoned_carts
       WHERE recovered = 0 AND reminder_sent_at IS NULL AND email IS NOT NULL AND TRIM(email) != ''
         AND datetime(updated_at) <= datetime('now', ?)`;

  const rows = (
    options?.forceAll
      ? db.prepare(query).all()
      : db.prepare(query).all(`-${minutes} minutes`)
  ) as never[];

  let processed = 0;
  const markStmt = db.prepare(
    "UPDATE abandoned_carts SET reminder_sent_at = datetime('now') WHERE id = ?",
  );

  for (const row of rows) {
    const cart = mapAbandonedCartRow(row);
    if (cart.items.length === 0) continue;
    await sendAbandonedCartEmail(cart);
    markStmt.run(cart.id);
    processed++;
  }

  return { processed };
}

export function ensureAutomationScheduler() {
  if (schedulerStarted || typeof setInterval === "undefined") return;
  schedulerStarted = true;
  const timer = setInterval(() => {
    processAbandonedCarts().catch(() => {
      // background worker should never crash server
    });
  }, 60_000);
  if (typeof timer === "object" && "unref" in timer && typeof timer.unref === "function") {
    timer.unref();
  }
}
