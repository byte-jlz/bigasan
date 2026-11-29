import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { storeData } from './backend';
import { startOfDay } from './format';

export type Rice = {
  id: string;
  name: string;
  /** Price per kilo when paid in cash */
  cashPrice: number;
  /** Price per kilo when taken as utang (pay later) */
  utangPrice: number;
  stockKg: number;
  sackKg: number;
};

export type Reminder = {
  dueDate: string; // ISO date (start of day)
  daysBefore: number; // 0 = on the due date
  hour: number;
  minute: number;
  notificationId?: string;
};

export type Customer = {
  id: string;
  name: string;
  phone?: string;
  address?: string;
  reminder?: Reminder;
  createdAt: string;
};

export type PaidWith = 'cash' | 'utang' | 'gcash' | 'other';

export type Txn = {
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
  /** Cash handed over by the customer (cash sales), so the change can be looked up later */
  cashReceived?: number;
  note?: string;
};

type Data = {
  rices: Rice[];
  customers: Customer[];
  txns: Txn[];
};


// Starting varieties — prices are only placeholders; edit them in the Stock tab.
const DEFAULT_DATA: Data = {
  rices: [
    { id: 'r1', name: 'Sinandomeng', cashPrice: 52, utangPrice: 55, stockKg: 0, sackKg: 25 },
    { id: 'r2', name: 'Dinorado', cashPrice: 57, utangPrice: 60, stockKg: 0, sackKg: 25 },
    { id: 'r3', name: 'Jasmine', cashPrice: 58, utangPrice: 61, stockKg: 0, sackKg: 25 },
    { id: 'r4', name: 'Brown rice', cashPrice: 65, utangPrice: 68, stockKg: 0, sackKg: 25 },
  ],
  customers: [],
  txns: [],
};

/** Records saved by the first version had one price; use it for both cash and utang. */
function upgradeRice(r: Rice & { pricePerKg?: number }): Rice {
  const old = r.pricePerKg;
  return {
    id: r.id,
    name: r.name,
    cashPrice: r.cashPrice ?? old ?? 0,
    utangPrice: r.utangPrice ?? r.cashPrice ?? old ?? 0,
    stockKg: r.stockKg ?? 0,
    sackKg: r.sackKg ?? 25,
  };
}

/** The price per kilo that applies to how the customer pays. */
export function priceFor(r: Rice, paidWith: 'cash' | 'utang'): number {
  return paidWith === 'utang' ? r.utangPrice : r.cashPrice;
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export type CustomerSummary = Customer & {
  balance: number;
  overdue: boolean;
  lastActivity?: string;
};

type Store = Data & {
  ready: boolean;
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

/**
 * `enabled` is true only while an Owner is signed in. The provider is re-created for each
 * sign-in (see app/_layout.tsx), so records always come from the right account.
 */
export function StoreProvider({ children, enabled = true }: { children: React.ReactNode; enabled?: boolean }) {
  const [data, setData] = useState<Data>(DEFAULT_DATA);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  // Load saved records once
  useEffect(() => {
    if (!enabled) {
      setReady(true);
      return;
    }
    storeData
      .load<Partial<Data>>()
      .then((parsed) => {
        if (parsed) {
          setData({
            rices: parsed.rices ? parsed.rices.map(upgradeRice) : DEFAULT_DATA.rices,
            customers: parsed.customers ?? [],
            txns: parsed.txns ?? [],
          });
        }
        // Only allow saving after a successful load, so defaults never overwrite real records
        loaded.current = true;
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [enabled]);

  // Save after every change
  useEffect(() => {
    if (!loaded.current) return;
    storeData.save(data).catch(() => {});
  }, [data]);

  const addCustomer = useCallback<Store['addCustomer']>((c) => {
    const customer: Customer = {
      id: newId(),
      name: c.name.trim(),
      phone: c.phone?.trim() || undefined,
      address: c.address?.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    setData((d) => ({ ...d, customers: [...d.customers, customer] }));
    return customer;
  }, []);

  const addSale = useCallback<Store['addSale']>((s) => {
    const txn: Txn = {
      id: newId(),
      kind: 'sale',
      date: new Date().toISOString(),
      amount: 0,
      paidWith: s.paidWith,
      riceId: s.riceId,
      kg: s.kg,
      cashReceived: s.paidWith === 'cash' ? s.cashReceived : undefined,
    };
    setData((d) => {
      let customers = d.customers;
      let customerId = s.customerId;
      const name = s.customerName?.trim();
      if (!customerId && name) {
        const existing = d.customers.find((c) => c.name.toLowerCase() === name.toLowerCase());
        if (existing) customerId = existing.id;
        else {
          const c: Customer = { id: newId(), name, createdAt: new Date().toISOString() };
          customers = [...customers, c];
          customerId = c.id;
        }
      }
      const rice = d.rices.find((r) => r.id === s.riceId);
      const price = rice ? priceFor(rice, s.paidWith) : 0;
      txn.customerId = customerId;
      txn.riceName = rice?.name;
      txn.pricePerKg = price; // keep the price used, so later price changes don't alter old records
      txn.amount = Math.round(s.kg * price * 100) / 100;
      return {
        rices: d.rices.map((r) => (r.id === s.riceId ? { ...r, stockKg: r.stockKg - s.kg } : r)),
        customers,
        txns: [txn, ...d.txns],
      };
    });
    return txn;
  }, []);

  const addPayment = useCallback<Store['addPayment']>((p) => {
    const txn: Txn = {
      id: newId(),
      kind: 'payment',
      date: new Date().toISOString(),
      amount: Math.round(p.amount * 100) / 100,
      paidWith: p.paidWith,
      customerId: p.customerId,
      note: p.note?.trim() || undefined,
    };
    setData((d) => ({ ...d, txns: [txn, ...d.txns] }));
  }, []);

  const addManualUtang = useCallback<Store['addManualUtang']>((p) => {
    const txn: Txn = {
      id: newId(),
      kind: 'sale',
      date: new Date().toISOString(),
      amount: Math.round(p.amount * 100) / 100,
      paidWith: 'utang',
      customerId: p.customerId,
      note: p.note?.trim() || 'Old balance',
    };
    setData((d) => ({ ...d, txns: [txn, ...d.txns] }));
  }, []);

  const deleteTxn = useCallback((id: string) => {
    setData((d) => {
      const t = d.txns.find((x) => x.id === id);
      if (!t) return d;
      // Put the rice back in stock when a sale is removed
      const rices =
        t.kind === 'sale' && t.riceId && t.kg
          ? d.rices.map((r) => (r.id === t.riceId ? { ...r, stockKg: r.stockKg + (t.kg ?? 0) } : r))
          : d.rices;
      return { ...d, rices, txns: d.txns.filter((x) => x.id !== id) };
    });
  }, []);

  const updateCustomer = useCallback<Store['updateCustomer']>((id, patch) => {
    setData((d) => ({
      ...d,
      customers: d.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    }));
  }, []);

  // Sales history is kept so daily totals stay correct; only the customer card is removed.
  const deleteCustomer = useCallback((id: string) => {
    setData((d) => ({ ...d, customers: d.customers.filter((c) => c.id !== id) }));
  }, []);

  const saveRice = useCallback((r: Rice) => {
    setData((d) => {
      const exists = d.rices.some((x) => x.id === r.id);
      return { ...d, rices: exists ? d.rices.map((x) => (x.id === r.id ? r : x)) : [...d.rices, r] };
    });
  }, []);

  const deleteRice = useCallback((id: string) => {
    setData((d) => ({ ...d, rices: d.rices.filter((r) => r.id !== id) }));
  }, []);

  const addStock = useCallback((riceId: string, kgToAdd: number) => {
    setData((d) => ({
      ...d,
      rices: d.rices.map((r) => (r.id === riceId ? { ...r, stockKg: r.stockKg + kgToAdd } : r)),
    }));
  }, []);

  const balances = useMemo(() => {
    const map = new Map<string, number>();
    for (const t of data.txns) {
      if (!t.customerId) continue;
      const prev = map.get(t.customerId) ?? 0;
      if (t.kind === 'sale' && t.paidWith === 'utang') map.set(t.customerId, prev + t.amount);
      if (t.kind === 'payment') map.set(t.customerId, prev - t.amount);
    }
    return map;
  }, [data.txns]);

  const balanceOf = useCallback((id: string) => Math.round((balances.get(id) ?? 0) * 100) / 100, [balances]);

  const summaries = useMemo<CustomerSummary[]>(() => {
    const today = startOfDay(new Date()).getTime();
    return data.customers
      .map((c) => {
        const balance = Math.round((balances.get(c.id) ?? 0) * 100) / 100;
        const due = c.reminder ? new Date(c.reminder.dueDate).getTime() : undefined;
        const last = data.txns.find((t) => t.customerId === c.id)?.date;
        return { ...c, balance, overdue: balance > 0 && due !== undefined && due < today, lastActivity: last };
      })
      .sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.balance - a.balance);
  }, [data.customers, data.txns, balances]);

  const value: Store = {
    ...data,
    ready,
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
