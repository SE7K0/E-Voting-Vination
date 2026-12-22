export type WalletType = "cash" | "bank" | "ewallet";
export type CategoryType = "income" | "expense";
export type TransactionType = "income" | "expense" | "transfer";
export type TransactionSource = "manual" | "voice" | "receipt" | "system";
export type DebtType = "debt" | "receivable";
export type DebtStatus = "unpaid" | "partial" | "paid";
export type SavingsKind = "emergency" | "savings";
export type SavingsTxType = "deposit" | "withdraw";
export type CalendarEventType = "bill" | "duedate" | "payday" | "reminder";

export interface Wallet {
  id: string;
  userid: string;
  name: string;
  type: WalletType;
  balance: number;
  color: string;
  createdat: string;
}

export interface Category {
  id: string;
  userid: string;
  name: string;
  type: CategoryType;
  icon: string;
  color: string;
  createdat: string;
}

export interface Transaction {
  id: string;
  userid: string;
  code: string;
  type: TransactionType;
  amount: number;
  categoryid: string | null;
  categoryname: string;
  walletid: string;
  targetwalletid: string | null;
  note: string;
  source: TransactionSource;
  transactiondate: string;
  createdat: string;
  walletName?: string;
  targetWalletName?: string;
}

export interface Debt {
  id: string;
  userid: string;
  code: string;
  type: DebtType;
  personname: string;
  totalamount: number;
  paidamount: number;
  duedate: string | null;
  status: DebtStatus;
  note: string;
  createdat: string;
}

export interface DebtPayment {
  id: string;
  userid: string;
  debtid: string;
  walletid: string | null;
  amount: number;
  paymentdate: string;
  note: string;
  createdat: string;
}

export interface SavingsGoal {
  id: string;
  userid: string;
  code: string;
  name: string;
  kind: SavingsKind;
  targetamount: number;
  currentamount: number;
  targetdate: string | null;
  color: string;
  createdat: string;
}

export interface SavingsTransaction {
  id: string;
  userid: string;
  goalid: string;
  walletid: string | null;
  type: SavingsTxType;
  amount: number;
  note: string;
  createdat: string;
}

export interface Budget {
  id: string;
  userid: string;
  categoryid: string;
  monthkey: string;
  limitamount: number;
  createdat: string;
  categoryName?: string;
  categoryColor?: string;
  spent?: number;
}

export interface CalendarEvent {
  id: string;
  userid: string;
  code: string;
  title: string;
  eventdate: string;
  eventtype: CalendarEventType;
  amount: number | null;
  iscompleted: boolean;
  note: string;
  createdat: string;
}

export interface UpcomingReminder {
  id: string;
  source: "calendar" | "debt";
  title: string;
  date: string;
  amount: number | null;
  kind: string;
  isOverdue: boolean;
  daysDiff: number;
}

export interface DashboardSummary {
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpense: number;
  monthlySurplus: number;
  totalDebtRemaining: number;
  totalReceivableRemaining: number;
  totalEmergencyFund: number;
  totalEmergencyTarget: number;
  totalSavingsFund: number;
  wallets: Wallet[];
  recentTransactions: Transaction[];
  upcomingReminders: UpcomingReminder[];
  budgetAlerts: Array<{
    categoryId: string;
    categoryName: string;
    spent: number;
    limit: number;
    percent: number;
    status: "warning" | "exceeded";
  }>;
  monthlyTrend: Array<{
    label: string;
    income: number;
    expense: number;
  }>;
  expenseByCategory: Array<{
    name: string;
    value: number;
    color: string;
  }>;
}

export interface PaginatedTransactions {
  items: Transaction[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  summary: {
    income: number;
    expense: number;
    surplus: number;
  };
}

export interface VoiceDraftItem {
  draftId: string;
  recordKind: "transaction" | "debt" | "savings" | "calendar";
  // Transaction fields
  type?: TransactionType;
  amount: number;
  categoryName?: string;
  walletName?: string;
  targetWalletName?: string;
  note: string;
  date: string;
  // Debt fields
  debtType?: DebtType;
  personName?: string;
  dueDate?: string;
  // Savings fields
  savingsGoalName?: string;
  savingsAction?: SavingsTxType;
  // Calendar fields
  eventTitle?: string;
  eventType?: CalendarEventType;
}

export interface ReceiptParseResult {
  merchant: string;
  date: string;
  totalAmount: number;
  suggestedCategory: string;
  note: string;
  items: Array<{ name: string; price: number }>;
  confidenceNote?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export type ActiveTab =
  | "dashboard"
  | "transactions"
  | "wallets"
  | "debts"
  | "savings"
  | "budgets"
  | "calendar"
  | "reports"
  | "ai";
