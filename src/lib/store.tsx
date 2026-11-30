import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { store } from './backend';
import { showAlert } from './dialog';
import { startOfDay } from './format';
import {
  emptyTables,
  newId as makeId,
  upsertRow,
  type CustomerRow,
  type PaidWith,
  type Reminder,
  type RiceRow,
  type RowOf,
  type StockMoveRow,
  type TableName,
  type Tables,
  type TxnRow,
} from './model';
import { syncReminders } from './notify';

export type { PaidWith, Reminder };
export const newId = makeId;

/** A rice variety plus its current stock (deliveries − kilos sold). */
export type Rice = RiceRow & { stockKg: number };
export type Customer = CustomerRow;
export type Txn = TxnRow;

/** The price per kilo that applies to how the customer pays. */
export function priceFor(r: Pick<RiceRow, 'cashPrice' | 'utangPrice'>, paidWith: 'cash' | 'utang'): number {
  return paidWith === 'utang' ? r.utangPrice : r.cashPrice;
}

export type CustomerSummary = Customer & {
  balance: number;
  overdue: boolean;
  lastActivity?: string;
};

type Store = {
  ready: boolean;
  /** Changes saved on this device that are still waiting for internet */
  pendingUploads: number;
  rices: Rice[];
  customers: Customer[];
  txns: Txn[];
  addSale: (s: {
    riceId: string;
    kg: number;
    paidWith: 'cash' | 'utang';
    cashReceived?: number;
    customerName?: string;
    customerId?: string;
  }) => Txn;
  addPayment: (p: { customerId: string; amount: number; paidWith: PaidWith; note?: string }) => void;
  /** Utang that isn't a rice sale from the app, e.g. an old balance from a notebook. */
  addManualUtang: (p: { customerId: string; amount: number; note?: string }) => void;
  deleteTxn: (id: string) => void;
  addCustomer: (c: { name: string; phone?: string; address?: string }) => Customer;
  updateCustomer: (id: string, patch: Partial<Omit<Customer, 'id'>>) => void;
  deleteCustomer: (id: string) => void;
  saveRice: (r: Rice) => void;
  deleteRice: (id: string) => void;
  addStock: (riceId: string, kgToAdd: number) => void;
  balanceOf: (customerId: string) => number;
  summaries: CustomerSummary[];
};

const Ctx = createContext<Store | null>(null);

const WHAT: Record<TableName, string> = { rices: 'rice variety', customers: 'customer', txns: 'sale or payment', moves: 'stock change' };
const round2 = (n: number) => Math.round(n * 100) / 100;
const nowISO = () => new Date().toISOString();

/**
 * `enabled` is true only while an Owner is signed in. The provider is re-created for each
 * sign-in (see app/_layout.tsx), so records always come from the right account.
 */
export function StoreProvider({ children, enabled = true }: { children: React.ReactNode; enabled?: boolean }) {
  const [tables, setTables] = useState<Tables>(emptyTables);
  const [ready, setReady] = useState(false);
  const [pendingUploads, setPending] = useState(0);
  const loaded = useRef(false);
  const tablesRef = useRef(tables);
  tablesRef.current = tables;
  // Rows saved here while a reload is running; put back on top of what the reload returns,
  // otherwise a just-added rice could vanish until the next refresh.
  const recent = useRef<{ seq: number; table: TableName; row: RowOf<TableName> }[]>([]);
  const seq = useRef(0);

  const refreshPending = useCallback(() => {
    store.pendingCount().then(setPending).catch(() => {});
  }, []);

  // Load everything from the database (or this device when offline)
  const reload = useCallback(async () => {
    const startSeq = seq.current;
    try {
      let t = await store.load();
      const since = recent.current.filter((r) => r.seq >= startSeq);
      for (const r of since) t = { ...t, [r.table]: upsertRow(t[r.table] as RowOf<TableName>[], r.row) };
      recent.current = recent.current.filter((r) => r.seq >= seq.current - 200);
      setTables(t);
      loaded.current = true;
    } catch {
      // keep what we have; the next reload will try again
    } finally {
      setReady(true);
      refreshPending();
    }
  }, [refreshPending]);

  useEffect(() => {
    if (!enabled) {
      setReady(true);
      return;
    }
    reload();

    // Live: rows saved on other phones/browsers arrive here within a second or two
    const unsubscribe = store.subscribe(
      (table, row) => {
        setTables((t) => ({ ...t, [table]: upsertRow(t[table] as RowOf<typeof table>[], row as any) }));
      },
      () => reload(),
    );

    // The database refused a change: say so instead of letting it silently disappear
    let lastAlert = 0;
    const offRefused = store.onRefused?.((r) => {
      reload();
      if (Date.now() - lastAlert < 3000) return; // one message for a batch of refused changes
      lastAlert = Date.now();
      showAlert(`Could not save this ${WHAT[r.table]}`, `The database refused it: ${r.message}\n\nAsk your developer to check the account and database setup.`);
    });

    // Safety net: refresh when the app comes back to the screen, and every minute
    const appState = AppState.addEventListener('change', (s) => s === 'active' && reload());
    const timer = setInterval(reload, 60_000);
    return () => {
      unsubscribe();
      offRefused?.();
      appState.remove();
      clearInterval(timer);
    };
  }, [enabled, reload]);

  // Keep a copy on this device so the app opens even without internet
  useEffect(() => {
    if (!loaded.current) return;
    store.cache(tables).catch(() => {});
  }, [tables]);

  /** Save one row: show it right away here, then send it to the database. */
  const commit = useCallback(
    <T extends TableName>(table: T, row: RowOf<T>) => {
      setTables((t) => ({ ...t, [table]: upsertRow(t[table] as RowOf<T>[], row) }));
      recent.current.push({ seq: seq.current++, table, row });
      store
        .write(table, row)
        .catch((e) => showAlert(`Could not save this ${WHAT[table]}`, e instanceof Error ? e.message : String(e)))
        .finally(() => setTimeout(refreshPending, 1500));
    },
    [refreshPending],
  );

  // ---------- Derived lists (what the screens show) ----------

  const txns = useMemo(
    () => tables.txns.filter((t) => !t.deleted).sort((a, b) => b.date.localeCompare(a.date)),
    [tables.txns],
  );

  const rices = useMemo<Rice[]>(() => {
    const stock = new Map<string, number>();
    for (const m of tables.moves) stock.set(m.riceId, (stock.get(m.riceId) ?? 0) + m.kg);
    for (const t of txns) if (t.kind === 'sale' && t.riceId && t.kg) stock.set(t.riceId, (stock.get(t.riceId) ?? 0) - t.kg);
    return tables.rices
      .filter((r) => !r.archived)
      .map((r) => ({ ...r, stockKg: round2(stock.get(r.id) ?? 0) }));
  }, [tables.rices, tables.moves, txns]);

  const customers = useMemo(() => tables.customers.filter((c) => !c.archived), [tables.customers]);

  const balances = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of txns) {
      if (!t.customerId) continue;
      const prev = map.get(t.customerId) ?? 0;
      if (t.kind === 'sale' && t.paidWith === 'utang') map.set(t.customerId, prev + t.amount);
      if (t.kind === 'payment') map.set(t.customerId, prev - t.amount);
    }
    return map;
  }, [txns]);

  const balanceOf = useCallback((id: string) => round2(balances.get(id) ?? 0), [balances]);

  const summaries = useMemo<CustomerSummary[]>(() => {
    const today = startOfDay(new Date()).getTime();
    return customers
      .map((c) => {
        const balance = round2(balances.get(c.id) ?? 0);
        const due = c.reminder ? new Date(c.reminder.dueDate).getTime() : undefined;
        const last = txns.find((t) => t.customerId === c.id)?.date;
        return { ...c, balance, overdue: balance > 0 && due !== undefined && due < today, lastActivity: last };
      })
      .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.balance - a.balance);
  }, [customers, txns, balances]);

  // Phone reminders: every owner phone schedules the due dates, even ones set on another phone
  useEffect(() => {
    if (!enabled || !loaded.current) return;
    syncReminders(summaries.map((c) => ({ customerId: c.id, name: c.name, balance: c.balance, reminder: c.reminder }))).catch(() => {});
  }, [enabled, summaries]);

  // ---------- Actions ----------

  const addCustomer = useCallback<Store['addCustomer']>(
    (c) => {
      const now = nowISO();
      const customer: Customer = {
        id: newId(),
        name: c.name.trim(),
        phone: c.phone?.trim() || undefined,
        address: c.address?.trim() || undefined,
        createdAt: now,
        updatedAt: now,
      };
      commit('customers', customer);
      return customer;
    },
    [commit],
  );

  const addSale = useCallback<Store['addSale']>(
    (s) => {
      const t = tablesRef.current;
      let customerId = s.customerId;
      const name = s.customerName?.trim();
      if (!customerId && name) {
        const existing = t.customers.find((c) => !c.archived && c.name.toLowerCase() === name.toLowerCase());
        customerId = existing ? existing.id : addCustomer({ name }).id;
      }
      const rice = t.rices.find((r) => r.id === s.riceId);
      const price = rice ? priceFor(rice, s.paidWith) : 0;
      const now = nowISO();
      const txn: Txn = {
        id: newId(),
        kind: 'sale',
        date: now,
        amount: round2(s.kg * price),
        paidWith: s.paidWith,
        riceId: s.riceId,
        riceName: rice?.name,
        kg: s.kg,
        pricePerKg: price, // keep the price used, so later price changes don't alter old records
        cashReceived: s.paidWith === 'cash' ? s.cashReceived : undefined,
        customerId,
        updatedAt: now,
      };
      commit('txns', txn);
      return txn;
    },
    [commit, addCustomer],
  );

  const addPayment = useCallback<Store['addPayment']>(
    (p) => {
      const now = nowISO();
      commit('txns', {
        id: newId(),
        kind: 'payment',
        date: now,
        amount: round2(p.amount),
        paidWith: p.paidWith,
        customerId: p.customerId,
        note: p.note?.trim() || undefined,
        updatedAt: now,
      });
    },
    [commit],
  );

  const addManualUtang = useCallback<Store['addManualUtang']>(
    (p) => {
      const now = nowISO();
      commit('txns', {
        id: newId(),
        kind: 'sale',
        date: now,
        amount: round2(p.amount),
        paidWith: 'utang',
        customerId: p.customerId,
        note: p.note?.trim() || 'Old balance',
        updatedAt: now,
      });
    },
    [commit],
  );

  // Marked as deleted (not erased) so every phone gets the change; stock comes back automatically
  const deleteTxn = useCallback(
    (id: string) => {
      const t = tablesRef.current.txns.find((x) => x.id === id);
      if (t) commit('txns', { ...t, deleted: true, updatedAt: nowISO() });
    },
    [commit],
  );

  const updateCustomer = useCallback<Store['updateCustomer']>(
    (id, patch) => {
      const c = tablesRef.current.customers.find((x) => x.id === id);
      if (c) commit('customers', { ...c, ...patch, updatedAt: nowISO() });
    },
    [commit],
  );

  // Sales history is kept so daily totals stay correct; only the customer card is hidden.
  const deleteCustomer = useCallback(
    (id: string) => {
      const c = tablesRef.current.customers.find((x) => x.id === id);
      if (c) commit('customers', { ...c, archived: true, reminder: undefined, updatedAt: nowISO() });
    },
    [commit],
  );

  const addStock = useCallback(
    (riceId: string, kgToAdd: number) => {
      const move: StockMoveRow = { id: newId(), riceId, kg: round2(kgToAdd), kind: 'restock', at: nowISO() };
      commit('moves', move);
    },
    [commit],
  );

  const saveRice = useCallback(
    (r: Rice) => {
      const { stockKg, ...row } = r;
      commit('rices', { ...row, archived: false, updatedAt: nowISO() });
      // Typing a new stock number records the difference as a correction
      const current = rices.find((x) => x.id === r.id)?.stockKg ?? 0;
      const diff = round2(stockKg - current);
      if (diff !== 0) commit('moves', { id: newId(), riceId: r.id, kg: diff, kind: 'adjust', at: nowISO() });
    },
    [commit, rices],
  );

  const deleteRice = useCallback(
    (id: string) => {
      const r = tablesRef.current.rices.find((x) => x.id === id);
      if (r) commit('rices', { ...r, archived: true, updatedAt: nowISO() });
    },
    [commit],
  );

  const value: Store = {
    ready,
    pendingUploads,
    rices,
    customers,
    txns,
    addSale,
    addPayment,
    addManualUtang,
    deleteTxn,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    saveRice,
    deleteRice,
    addStock,
    balanceOf,
    summaries,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}
