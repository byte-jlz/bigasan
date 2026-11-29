/**
 * The shop's records, one row per item, exactly as they're saved (locally and in Supabase).
 * Sales/payments are only ever added (or marked deleted), so phones never overwrite each other.
 */

export type PaidWith = 'cash' | 'utang' | 'gcash' | 'other';

export type RiceRow = {
  id: string;
  name: string;
  /** Price per kilo when paid in cash */
  cashPrice: number;
  /** Price per kilo when taken as utang (pay later) */
  utangPrice: number;
  sackKg: number;
  archived?: boolean;
  updatedAt: string;
};

export type Reminder = {
  dueDate: string; // ISO date (start of day)
  daysBefore: number; // 0 = on the due date
  hour: number;
  minute: number;
};

export type CustomerRow = {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  reminder?: Reminder;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TxnRow = {
  id: string;
  kind: 'sale' | 'payment';
  date: string; // ISO
  amount: number;
  paidWith: PaidWith;
  customerId?: string;
  riceId?: string;
  riceName?: string;
  kg?: number;
  pricePerKg?: number;
  /** Cash handed over by the customer (cash sales) */
  cashReceived?: number;
  note?: string;
  deleted?: boolean;
  updatedAt: string;
};

/** A delivery (restock) or a correction (adjust). Stock = all moves − kilos sold. */
export type StockMoveRow = {
  id: string;
  riceId: string;
  kg: number;
  kind: 'restock' | 'adjust';
  at: string;
};

export type Tables = {
  rices: RiceRow[];
  customers: CustomerRow[];
  txns: TxnRow[];
  moves: StockMoveRow[];
};

export type TableName = keyof Tables;
export type RowOf<T extends TableName> = Tables[T][number];

export const emptyTables = (): Tables => ({ rices: [], customers: [], txns: [], moves: [] });

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** Starting varieties for a brand-new store — prices are placeholders; edit them in the Stock tab. */
export function defaultRices(): RiceRow[] {
  const now = new Date().toISOString();
  return [
    { id: 'r1', name: 'Sinandomeng', cashPrice: 52, utangPrice: 55, sackKg: 25, updatedAt: now },
    { id: 'r2', name: 'Dinorado', cashPrice: 57, utangPrice: 60, sackKg: 25, updatedAt: now },
    { id: 'r3', name: 'Jasmine', cashPrice: 58, utangPrice: 61, sackKg: 25, updatedAt: now },
    { id: 'r4', name: 'Brown rice', cashPrice: 65, utangPrice: 68, sackKg: 25, updatedAt: now },
  ];
}

/**
 * Convert the old one-big-document format (app versions before live sync) into rows.
 * Old stock numbers become one "adjust" move per rice, so the stock count stays the same.
 */
type LegacyDoc = {
  rices?: { id: string; name: string; cashPrice?: number; utangPrice?: number; pricePerKg?: number; stockKg?: number; sackKg?: number }[];
  customers?: (Omit<CustomerRow, 'updatedAt'> & { reminder?: Reminder & { notificationId?: string } })[];
  txns?: Omit<TxnRow, 'updatedAt'>[];
};

export function tablesFromLegacy(doc: LegacyDoc | null | undefined): Tables | null {
  if (!doc || (!doc.rices?.length && !doc.customers?.length && !doc.txns?.length)) return null;
  const now = new Date().toISOString();
  const rices: RiceRow[] = (doc.rices ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    cashPrice: r.cashPrice ?? r.pricePerKg ?? 0,
    utangPrice: r.utangPrice ?? r.cashPrice ?? r.pricePerKg ?? 0,
    sackKg: r.sackKg ?? 25,
    updatedAt: now,
  }));
  const txns: TxnRow[] = (doc.txns ?? []).map((t) => ({ ...t, updatedAt: t.date ?? now }));
  // Old stock already had sales subtracted, so add those kilos back into the starting adjustment
  const soldByRice = new Map<string, number>();
  for (const t of txns) if (t.kind === 'sale' && t.riceId && t.kg) soldByRice.set(t.riceId, (soldByRice.get(t.riceId) ?? 0) + t.kg);
  const moves: StockMoveRow[] = (doc.rices ?? [])
    .map((r) => ({ id: `legacy-${r.id}`, riceId: r.id, kg: Math.round(((r.stockKg ?? 0) + (soldByRice.get(r.id) ?? 0)) * 100) / 100, kind: 'adjust' as const, at: now }))
    .filter((m) => m.kg !== 0);
  const customers: CustomerRow[] = (doc.customers ?? []).map((c) => {
    const { notificationId: _n, ...reminder } = c.reminder ?? ({} as Reminder & { notificationId?: string });
    return { ...c, reminder: c.reminder ? (reminder as Reminder) : undefined, updatedAt: now };
  });
  return { rices, customers, txns, moves };
}

/** Put one row into a table: replace the row with the same id, or add it. */
export function upsertRow<T extends { id: string }>(list: T[], row: T): T[] {
  const i = list.findIndex((x) => x.id === row.id);
  if (i === -1) return [...list, row];
  const copy = list.slice();
  copy[i] = row;
  return copy;
}
