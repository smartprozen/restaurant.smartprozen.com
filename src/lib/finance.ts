import { db } from './db';

export type JournalLineInput = { accountCode: string; debit?: number; credit?: number };

function accountId(tenantId: number, code: string): number | null {
  const row = db.prepare('SELECT id FROM ledger_accounts WHERE tenant_id = ? AND code = ?').get(tenantId, code) as
    | { id: number }
    | undefined;
  return row?.id ?? null;
}

/**
 * Post a balanced double-entry journal. Idempotent by (tenant_id, idempotency_key).
 * Returns the journal id, or null when the key already existed.
 */
export function postJournal(
  tenantId: number,
  branchId: number,
  input: { entryDate?: string; memo: string; source?: string; sourceId?: string; idempotencyKey: string; lines: JournalLineInput[] }
): number | null {
  const existing = db
    .prepare('SELECT id FROM journal_entries WHERE tenant_id = ? AND idempotency_key = ?')
    .get(tenantId, input.idempotencyKey) as { id: number } | undefined;
  if (existing) return null;

  const lines = input.lines
    .map((line) => ({
      accountId: accountId(tenantId, line.accountCode),
      debit: Math.round((Number(line.debit) || 0) * 100) / 100,
      credit: Math.round((Number(line.credit) || 0) * 100) / 100,
    }))
    .filter((line): line is { accountId: number; debit: number; credit: number } => line.accountId !== null);

  const totalDebit = lines.reduce((sum, line) => sum + line.debit, 0);
  const totalCredit = lines.reduce((sum, line) => sum + line.credit, 0);
  if (lines.length < 2 || Math.abs(totalDebit - totalCredit) > 0.009 || totalDebit <= 0) {
    throw new Error('Journal entry must be balanced with at least two valid accounts.');
  }

  const entryDate = input.entryDate || new Date().toISOString().slice(0, 10);
  const stamp = new Date().toISOString();
  const run = db.transaction(() => {
    const count = db.prepare('SELECT COUNT(*) AS count FROM journal_entries WHERE tenant_id = ?').get(tenantId) as {
      count: number;
    };
    const entryNo = `JV-${String(Number(count.count) + 1).padStart(5, '0')}`;
    const result = db
      .prepare(
        `INSERT INTO journal_entries (tenant_id, branch_id, entry_no, entry_date, memo, source, source_id, idempotency_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        tenantId,
        branchId,
        entryNo,
        entryDate,
        input.memo.slice(0, 200),
        input.source || 'manual',
        input.sourceId || '',
        input.idempotencyKey,
        stamp
      );
    const journalId = Number(result.lastInsertRowid);
    const insertLine = db.prepare('INSERT INTO journal_lines (journal_id, account_id, debit, credit) VALUES (?, ?, ?, ?)');
    for (const line of lines) insertLine.run(journalId, line.accountId, line.debit, line.credit);
    return journalId;
  });
  try {
    return run();
  } catch (error) {
    const raced = db
      .prepare('SELECT id FROM journal_entries WHERE tenant_id = ? AND idempotency_key = ?')
      .get(tenantId, input.idempotencyKey);
    if (raced) return null;
    throw error;
  }
}

export async function revalidateTenant(tenantId: number, paths: string[] = ['/', '/menu']) {
  const { revalidatePath } = await import('next/cache');
  for (const path of paths) revalidatePath(path, 'page');
  revalidatePath('/admin', 'layout');
  return [`tenant:${tenantId}:storefront`, `tenant:${tenantId}:menu`];
}
