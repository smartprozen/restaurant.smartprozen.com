export type Admin = {
  id: number;
  email: string;
  name: string;
  tenantId: number;
  role: string;
  isSuperadmin: boolean;
  createdAt: string;
};

export type TenantInfo = {
  id: number;
  slug: string;
  name: string;
  customDomain: string;
  planId: number;
  planCode: string;
  planName: string;
  features: string[];
  status: string;
  billingCycle: string;
  trialEndsAt: string;
  graceEndsAt: string;
};

export type Branch = {
  id: number;
  tenantId: number;
  name: string;
  code: string;
  address: string;
  phone: string;
  isDefault: boolean;
  active: boolean;
};

export type DiningTable = {
  id: number;
  name: string;
  zone: string;
  seats: number;
  status: string;
  qrToken: string;
};

export type Reservation = {
  id: number;
  customerName: string;
  customerPhone: string;
  partySize: number;
  reservedAt: string;
  tableId: number;
  status: string;
  deposit: number;
  note: string;
};

export type Employee = {
  id: number;
  name: string;
  phone: string;
  role: string;
  salary: number;
  shift: string;
  active: boolean;
};

export type PayrollItem = {
  id: number;
  employeeId: number;
  employeeName: string;
  period: string;
  basic: number;
  tips: number;
  advances: number;
  deductions: number;
  net: number;
  status: string;
};

export type LedgerAccount = {
  id: number;
  code: string;
  name: string;
  type: string;
};

export type JournalEntry = {
  id: number;
  entryNo: string;
  entryDate: string;
  memo: string;
  source: string;
  sourceId: string;
  idempotencyKey: string;
  createdAt: string;
  lines: Array<{
    id: number;
    accountId: number;
    accountCode: string;
    accountName: string;
    debit: number;
    credit: number;
  }>;
};

export type Category = {
  id: number;
  name: string;
  slug: string;
  icon: string;
  description: string;
  sortOrder: number;
  active: boolean;
};

export type MenuItem = {
  id: number;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  costPrice: number;
  image: string;
  badge: string;
  isVeg: boolean;
  available: boolean;
  featured: boolean;
  sortOrder: number;
};

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled';

export type OrderType = 'delivery' | 'pickup' | 'dine_in';

export type Order = {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  orderType: OrderType;
  address: string;
  tableNumber: string;
  note: string;
  paymentMethod: string;
  paymentRef: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  channel: string;
  paymentStatus: string;
  createdAt: string;
  updatedAt: string;
};

export type OrderItem = {
  id: number;
  orderId: number;
  menuItemId: number;
  name: string;
  image: string;
  unitPrice: number;
  costPrice: number;
  quantity: number;
  lineTotal: number;
};

export type CartLine = {
  id: number;
  name: string;
  price: number;
  image: string;
  quantity: number;
};

export type InventoryItem = {
  id: number;
  name: string;
  unit: string;
  stockQty: number;
  reorderLevel: number;
  unitCost: number;
  updatedAt: string;
};

export type InventoryTransaction = {
  id: number;
  itemId: number;
  itemName: string;
  changeQty: number;
  type: string;
  note: string;
  createdAt: string;
};

export type Supplier = {
  id: number;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
  createdAt: string;
};

export type Purchase = {
  id: number;
  supplierId: number;
  supplierName: string;
  inventoryItemId: number;
  itemName: string;
  quantity: number;
  unitCost: number;
  total: number;
  paid: boolean;
  purchaseDate: string;
  note: string;
  createdAt: string;
};

export type Expense = {
  id: number;
  category: string;
  description: string;
  amount: number;
  expenseDate: string;
  createdAt: string;
};

export type Settings = Record<string, string>;

export type ActionState = {
  ok: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string>;
};
