
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import {
  ArrowLeft,
  Users,
  CalendarDays,
  Wallet,
  RefreshCw,
  UserPlus,
  Copy,
  Trash2,
  Mail,
  Clock,
  X,
  Tag,
Plus,
Pencil,
} from "lucide-react";
import { apiRequest } from "../lib/api";

interface Group {
  id: string;
  name: string;
  currency: string;
  created_at: string;
  role: "owner" | "member" | "viewer";
  member_count: number;
}

interface Member {
  id: string;
  name: string;
  email: string;
  role: "owner" | "member" | "viewer";
  joined_at: string;
}

interface Category {
  id: string;
  groupId: string;
  name: string;
  expenseCount: number;
}

interface CategoriesResponse {
  success: boolean;
  data: Category[];
}

interface ExpenseSplit {
  user_id: string;
  user_name: string;
  share_cents: number;
}

interface Expense {
  id: string;
  group_id: string;
  description: string;
  amount_cents: number;
  split_method: "equal" | "percentage" | "exact";
  expense_date: string;
  created_at: string;
  paid_by: string;
  payer_name: string;
  category_id: string;
  category_name: string;
}

interface ExpensesResponse {
  success: boolean;
  expenses: Expense[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface ExpenseDetailsResponse {
  success: boolean;
  expense: Expense & {
    splits: ExpenseSplit[];
  };
}

interface GroupBalance {
  userId: string;
  name: string;
  email: string;
  totalPaidCents: number;
  totalOwedCents: number;
  netCents: number;
}

interface SettlementSuggestion {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
}

interface BalancesResponse {
  success: boolean;
  data: GroupBalance[];
}

interface SuggestionsResponse {
  success: boolean;
  data: SettlementSuggestion[];
}

interface Invitation {
  id: string;
  email: string;
  role: "member" | "viewer";
  status: string;
  expires_at: string;
  created_at: string;
  invited_by_name: string;
}

interface GroupsResponse {
  success: boolean;
  groups: Group[];
}

interface MembersResponse {
  success: boolean;
  members: Member[];
}

interface InvitationsResponse {
  success: boolean;
  invitations: Invitation[];
}

interface CreateInvitationResponse {
  success: boolean;
  message: string;
  invitation: {
    id: string;
    email: string;
    role: "member" | "viewer";
    invitationLink: string;
  };
}

interface Settlement {
  id: string;
  groupId: string;
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  amountCents: number;
  settledAt: string;
}

interface SettlementHistoryResponse {
  success: boolean;
  data: Settlement[];
}

export default function GroupDetails() {
  const { user } = useAuth();
  const { groupId } = useParams<{ groupId: string }>();

  const [group, setGroup] = useState<Group | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"member" | "viewer">("member");
  const [creatingInvitation, setCreatingInvitation] = useState(false);
  const [invitationLink, setInvitationLink] = useState("");

  // Expense management state
const [expenses, setExpenses] = useState<Expense[]>([]);
const [loadingExpenses, setLoadingExpenses] = useState(false);
const [expenseError, setExpenseError] = useState("");

const [expensePage, setExpensePage] = useState(1);
const [expenseTotalPages, setExpenseTotalPages] = useState(1);
const [expenseTotal, setExpenseTotal] = useState(0);

const [expenseCategoryFilter, setExpenseCategoryFilter] = useState("");
const [expenseStartDate, setExpenseStartDate] = useState("");
const [expenseEndDate, setExpenseEndDate] = useState("");

const [categories, setCategories] = useState<Category[]>([]);
const [loadingCategories, setLoadingCategories] = useState(false);

// Expense form state
const [showExpenseForm, setShowExpenseForm] = useState(false);
const [submittingExpense, setSubmittingExpense] = useState(false);

const [expenseDescription, setExpenseDescription] = useState("");
const [expenseAmount, setExpenseAmount] = useState("");
const [expensePaidBy, setExpensePaidBy] = useState("");
const [expenseCategory, setExpenseCategory] = useState("");
const [expenseDate, setExpenseDate] = useState(
  new Date().toISOString().slice(0, 10)
);

const [showCategoryForm, setShowCategoryForm] = useState(false);
const [categoryName, setCategoryName] = useState("");
const [submittingCategory, setSubmittingCategory] = useState(false);
const [categoryError, setCategoryError] = useState("");
const [categorySuccess, setCategorySuccess] = useState("");

const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
const [editingCategoryName, setEditingCategoryName] = useState("");
const [deletingCategoryId, setDeletingCategoryId] = useState<string | null>(null);

const [selectedExpense, setSelectedExpense] = useState<ExpenseDetailsResponse["expense"] | null>(null);
const [loadingExpenseDetails, setLoadingExpenseDetails] = useState(false);
const [expenseDetailsError, setExpenseDetailsError] = useState("");

const [balances, setBalances] = useState<GroupBalance[]>([]);
const [suggestions, setSuggestions] = useState<SettlementSuggestion[]>([]);
const [loadingBalances, setLoadingBalances] = useState(false);
const [balanceError, setBalanceError] = useState("");

const [splitMethod, setSplitMethod] = useState<
  "equal" | "percentage" | "exact"
>("equal");

const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
const [participantValues, setParticipantValues] = useState<
  Record<string, string>
>({});

const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
const [deletingExpenseId, setDeletingExpenseId] = useState<string | null>(null);

const [settlementHistory, setSettlementHistory] = useState<Settlement[]>([]);
const [loadingSettlements, setLoadingSettlements] = useState(false);
const [settlementError, setSettlementError] = useState("");
const [showSettlementForm, setShowSettlementForm] = useState(false);
const [settlementRecipient, setSettlementRecipient] = useState("");
const [settlementAmount, setSettlementAmount] = useState("");
const [submittingSettlement, setSubmittingSettlement] = useState(false);
const [settlementSuccess, setSettlementSuccess] = useState("");

const openExpenseForm = () => {
  setExpenseDescription("");
  setExpenseAmount("");
  setExpensePaidBy(members[0]?.id ?? "");
  setExpenseCategory(categories[0]?.id ?? "");
  setExpenseDate(new Date().toISOString().slice(0, 10));

  setSplitMethod("equal");
  setSelectedParticipants(members.map((member) => member.id));
  setParticipantValues({});

  setExpenseError("");
  setShowExpenseForm(true);
};

const handleEditExpense = async (expenseId: string) => {
  if (!groupId) return;

  try {
    setExpenseError("");

    const response = await apiRequest<ExpenseDetailsResponse>(
      `/expenses/${groupId}/${expenseId}`
    );

    const expense = response.expense;

    setEditingExpenseId(expense.id);
    setExpenseDescription(expense.description);
    setExpenseAmount((Number(expense.amount_cents) / 100).toFixed(2));
    setExpensePaidBy(expense.paid_by);
    setExpenseCategory(expense.category_id);
    setExpenseDate(expense.expense_date.slice(0, 10));
    setSplitMethod(expense.split_method);

    setSelectedParticipants(
      expense.splits.map((split) => split.user_id)
    );

    setParticipantValues(
      Object.fromEntries(
        expense.splits.map((split) => [
          split.user_id,
          expense.split_method === "exact"
            ? (Number(split.share_cents) / 100).toFixed(2)
            : "",
        ])
      )
    );

    setShowExpenseForm(true);
  } catch (err) {
    setExpenseError(
      err instanceof Error ? err.message : "Unable to load expense for editing."
    );
  }
};

const fetchBalances = useCallback(async () => {
  if (!groupId) return;

  try {
    setLoadingBalances(true);
    setBalanceError("");

    const [balanceResponse, suggestionResponse] = await Promise.all([
      apiRequest<BalancesResponse>(`/balances/${groupId}`),
      apiRequest<SuggestionsResponse>(`/balances/${groupId}/suggestions`),
    ]);

    setBalances(balanceResponse.data);
    setSuggestions(suggestionResponse.data);
  } catch (err) {
    setBalanceError(
      err instanceof Error ? err.message : "Unable to load group balances."
    );
  } finally {
    setLoadingBalances(false);
  }
}, [groupId]);

const fetchSettlementHistory = useCallback(async () => {
  if (!groupId) return;

  try {
    setLoadingSettlements(true);
    setSettlementError("");

    const response = await apiRequest<SettlementHistoryResponse>(
      `/settlements/${groupId}`
    );

    setSettlementHistory(response.data);
  } catch (err) {
    setSettlementError(
      err instanceof Error
        ? err.message
        : "Unable to load settlement history."
    );
  } finally {
    setLoadingSettlements(false);
  }
}, [groupId]);

const handleCreateSettlement = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  const amount = Number(settlementAmount);
  const amountCents = Math.round(amount * 100);

  if (
    !settlementRecipient ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !Number.isSafeInteger(amountCents)
  ) {
    setSettlementError("Enter a valid recipient and payment amount.");
    return;
  }

  try {
    setSubmittingSettlement(true);
    setSettlementError("");
    setSettlementSuccess("");

    await apiRequest(`/settlements/${groupId}`, {
      method: "POST",
      body: JSON.stringify({
        toUserId: settlementRecipient,
        amountCents,
      }),
    });

    setSettlementSuccess("Payment recorded successfully.");
    setSettlementRecipient("");
    setSettlementAmount("");
    setShowSettlementForm(false);

    await Promise.all([
      fetchBalances(),
      fetchSettlementHistory(),
    ]);
  } catch (err) {
    setSettlementError(
      err instanceof Error
        ? err.message
        : "Unable to record the payment."
    );
  } finally {
    setSubmittingSettlement(false);
  }
};

const handleDeleteExpense = async (expenseId: string) => {
  if (!groupId || deletingExpenseId) return;

  const confirmed = window.confirm(
    "Are you sure you want to delete this expense? This action cannot be undone."
  );

  if (!confirmed) return;

  try {
    setDeletingExpenseId(expenseId);
    setExpenseError("");

    await apiRequest(`/expenses/${groupId}/${expenseId}`, {
      method: "DELETE",
    });

    await fetchExpenses();
    await fetchBalances();
  } catch (err) {
    setExpenseError(
      err instanceof Error ? err.message : "Unable to delete expense."
    );
  } finally {
    setDeletingExpenseId(null);
  }
};

const toggleParticipant = (userId: string) => {
  setSelectedParticipants((current) =>
    current.includes(userId)
      ? current.filter((id) => id !== userId)
      : [...current, userId]
  );

  setParticipantValues((current) => {
    const updated = { ...current };
    delete updated[userId];
    return updated;
  });
};

const updateParticipantValue = (
  userId: string,
  value: string
) => {
  setParticipantValues((current) => ({
    ...current,
    [userId]: value,
  }));
};

const handleCreateExpense = async (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();

  if (!groupId || submittingExpense) return;

  const amount = Number(expenseAmount);

  if (!Number.isFinite(amount) || amount <= 0) {
    setExpenseError("Enter a valid expense amount.");
    return;
  }

  if (!selectedParticipants.length) {
    setExpenseError("Select at least one participant.");
    return;
  }

  if (!expensePaidBy || !expenseCategory) {
    setExpenseError("Select a payer and category.");
    return;
  }

  const amountCents = Math.round(amount * 100);

  const participants = selectedParticipants.map((userId) => {
    const value = participantValues[userId];

    if (splitMethod === "percentage") {
      return {
        userId,
        percentage: Number(value),
      };
    }

    if (splitMethod === "exact") {
      return {
        userId,
        shareCents: Math.round(Number(value) * 100),
      };
    }

    return { userId };
  });

  if (
    splitMethod !== "equal" &&
    participants.some((participant) =>
      splitMethod === "percentage"
        ? !("percentage" in participant) ||
          typeof participant.percentage !== "number" ||
          !Number.isFinite(participant.percentage) ||
          participant.percentage <= 0
        : !("shareCents" in participant) ||
          typeof participant.shareCents !== "number" ||
          !Number.isInteger(participant.shareCents) ||
          participant.shareCents <= 0
    )
  ) {
    setExpenseError("Enter a valid value for every selected participant.");
    return;
  }

  try {
    setSubmittingExpense(true);
    setExpenseError("");

    await apiRequest(`/expenses/${groupId}`, {
      method: "POST",
      headers: {
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        description: expenseDescription.trim(),
        amountCents,
        paidBy: expensePaidBy,
        categoryId: expenseCategory,
        expenseDate,
        splitMethod,
        participants,
      }),
    });

    setShowExpenseForm(false);
    setExpensePage(1);
    await fetchExpenses();
    await fetchBalances();
  } catch (err) {
    setExpenseError(
      err instanceof Error ? err.message : "Unable to create expense."
    );
  } finally {
    setSubmittingExpense(false);
  }
};

const handleUpdateExpense = async (
  event: FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  if (!groupId || !editingExpenseId || submittingExpense) return;

  const amount = Number(expenseAmount);

  if (!Number.isFinite(amount) || amount <= 0) {
    setExpenseError("Enter a valid expense amount.");
    return;
  }

  if (!selectedParticipants.length) {
    setExpenseError("Select at least one participant.");
    return;
  }

  if (!expensePaidBy || !expenseCategory) {
    setExpenseError("Select a payer and category.");
    return;
  }

  const amountCents = Math.round(amount * 100);

  const participants = selectedParticipants.map((userId) => {
    const value = participantValues[userId];

    if (splitMethod === "percentage") {
      return { userId, percentage: Number(value) };
    }

    if (splitMethod === "exact") {
      return {
        userId,
        shareCents: Math.round(Number(value) * 100),
      };
    }

    return { userId };
  });

  if (
    splitMethod !== "equal" &&
    participants.some((participant) =>
      splitMethod === "percentage"
        ? !("percentage" in participant) ||
          typeof participant.percentage !== "number" ||
          !Number.isFinite(participant.percentage) ||
          participant.percentage <= 0
        : !("shareCents" in participant) ||
          typeof participant.shareCents !== "number" ||
          !Number.isInteger(participant.shareCents) ||
          participant.shareCents <= 0
    )
  ) {
    setExpenseError("Enter a valid value for every selected participant.");
    return;
  }

  try {
    setSubmittingExpense(true);
    setExpenseError("");

    await apiRequest(`/expenses/${groupId}/${editingExpenseId}`, {
      method: "PATCH",
      body: JSON.stringify({
        description: expenseDescription.trim(),
        amountCents,
        paidBy: expensePaidBy,
        categoryId: expenseCategory,
        expenseDate,
        splitMethod,
        participants,
      }),
    });

    setShowExpenseForm(false);
    setEditingExpenseId(null);
    setSuccess("");
    await fetchExpenses();
    await fetchBalances();
  } catch (err) {
    setExpenseError(
      err instanceof Error ? err.message : "Unable to update expense."
    );
  } finally {
    setSubmittingExpense(false);
  }
};

  const isOwner = group?.role === "owner";

  const fetchGroupDetails = useCallback(async () => {
    if (!groupId) {
      setError("Invalid group ID.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const [groupsResponse, membersResponse] = await Promise.all([
        apiRequest<GroupsResponse>("/groups"),
        apiRequest<MembersResponse>(`/groups/${groupId}/members`),
      ]);

      const selectedGroup = groupsResponse.groups.find(
        (item) => item.id === groupId
      );

      if (!selectedGroup) {
        setGroup(null);
        setError("Group not found or you do not have access to it.");
        return;
      }

      setGroup(selectedGroup);
      setMembers(membersResponse.members);

      if (selectedGroup.role === "owner") {
        const invitationsResponse =
          await apiRequest<InvitationsResponse>(
            `/groups/${groupId}/invitations`
          );

        setInvitations(invitationsResponse.invitations);
      } else {
        setInvitations([]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load group details."
      );
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  const fetchExpenses = useCallback(async () => {
  if (!groupId) return;

  try {
    setLoadingExpenses(true);
    setExpenseError("");

    const params = new URLSearchParams({
      page: String(expensePage),
      limit: "10",
    });

    if (expenseCategoryFilter) {
      params.set("categoryId", expenseCategoryFilter);
    }

    if (expenseStartDate) {
      params.set("startDate", expenseStartDate);
    }

    if (expenseEndDate) {
      params.set("endDate", expenseEndDate);
    }

    const response = await apiRequest<ExpensesResponse>(
      `/expenses/${groupId}?${params.toString()}`
    );

    setExpenses(response.expenses);
    setExpenseTotalPages(response.pagination.totalPages);
    setExpenseTotal(response.pagination.total);
  } catch (err) {
    setExpenseError(
      err instanceof Error
        ? err.message
        : "Unable to load expenses."
    );
  } finally {
    setLoadingExpenses(false);
  }
}, [
  groupId,
  expensePage,
  expenseCategoryFilter,
  expenseStartDate,
  expenseEndDate,
]);

const fetchCategories = useCallback(async () => {
  if (!groupId) return;

  try {
    setLoadingCategories(true);

    const response = await apiRequest<CategoriesResponse>(
      `/categories/${groupId}`
    );

    setCategories(response.data);
  } catch (err) {
    console.error("Unable to load categories:", err);
  } finally {
    setLoadingCategories(false);
  }
}, [groupId]);

  useEffect(() => {
    void fetchGroupDetails();
  }, [fetchGroupDetails]);

  useEffect(() => {
  void fetchExpenses();
}, [fetchExpenses]);

useEffect(() => {
  void fetchCategories();
}, [fetchCategories]);

useEffect(() => {
  void fetchBalances();
}, [fetchBalances]);

useEffect(() => {
  void fetchSettlementHistory();
}, [fetchSettlementHistory]);

  const handleCreateInvitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!groupId || !email.trim()) return;

    try {
      setCreatingInvitation(true);
      setError("");
      setSuccess("");
      setInvitationLink("");

      const response = await apiRequest<CreateInvitationResponse>(
        `/groups/${groupId}/invitations`,
        {
          method: "POST",
          body: JSON.stringify({
            email: email.trim().toLowerCase(),
            role: inviteRole,
          }),
        }
      );

      setInvitationLink(response.invitation.invitationLink);
      setEmail("");
      setSuccess("Invitation created successfully.");

      await fetchGroupDetails();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create invitation."
      );
    } finally {
      setCreatingInvitation(false);
    }
  };

  const handleCreateCategory = async (
  event: FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  if (!groupId || submittingCategory) return;

  const name = categoryName.trim();

  if (name.length < 2 || name.length > 50) {
    setCategoryError("Category name must be between 2 and 50 characters.");
    return;
  }

  try {
    setSubmittingCategory(true);
    setCategoryError("");
    setCategorySuccess("");

    await apiRequest(`/categories/${groupId}`, {
      method: "POST",
      body: JSON.stringify({ name }),
    });

    setCategoryName("");
    setShowCategoryForm(false);
    setCategorySuccess("Category created successfully.");

    await fetchCategories();
  } catch (err) {
    setCategoryError(
      err instanceof Error ? err.message : "Unable to create category."
    );
  } finally {
    setSubmittingCategory(false);
  }
};

const handleUpdateCategory = async (
  event: FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  if (!groupId || !editingCategoryId) return;

  const name = editingCategoryName.trim();

  if (name.length < 2 || name.length > 50) {
    setCategoryError("Category name must be between 2 and 50 characters.");
    return;
  }

  try {
    setSubmittingCategory(true);
    setCategoryError("");
    setCategorySuccess("");

    await apiRequest(`/categories/${groupId}/${editingCategoryId}`, {
      method: "PATCH",
      body: JSON.stringify({ name }),
    });

    setEditingCategoryId(null);
    setEditingCategoryName("");
    setCategorySuccess("Category updated successfully.");

    await fetchCategories();
  } catch (err) {
    setCategoryError(
      err instanceof Error ? err.message : "Unable to update category."
    );
  } finally {
    setSubmittingCategory(false);
  }
};

const handleDeleteCategory = async (categoryId: string) => {
  if (!groupId || deletingCategoryId) return;

  const confirmed = window.confirm(
    "Are you sure you want to delete this category? This action cannot be undone."
  );

  if (!confirmed) return;

  try {
    setDeletingCategoryId(categoryId);
    setCategoryError("");
    setCategorySuccess("");

    await apiRequest(`/categories/${groupId}/${categoryId}`, {
      method: "DELETE",
    });

    setCategorySuccess("Category deleted successfully.");

    await fetchCategories();
  } catch (err) {
    setCategoryError(
      err instanceof Error
        ? err.message
        : "Unable to delete category. It may be in use."
    );
  } finally {
    setDeletingCategoryId(null);
  }
};

const handleViewExpense = async (expenseId: string) => {
  if (!groupId) return;

  try {
    setLoadingExpenseDetails(true);
    setExpenseDetailsError("");
    setSelectedExpense(null);

    const response = await apiRequest<ExpenseDetailsResponse>(
      `/expenses/${groupId}/${expenseId}`
    );

    setSelectedExpense(response.expense);
  } catch (err) {
    setExpenseDetailsError(
      err instanceof Error
        ? err.message
        : "Unable to load expense details."
    );
  } finally {
    setLoadingExpenseDetails(false);
  }
};

  const handleRevokeInvitation = async (invitationId: string) => {
    if (!groupId) return;

    if (!window.confirm("Are you sure you want to revoke this invitation?")) {
      return;
    }

    try {
      setError("");
      setSuccess("");

      await apiRequest(
        `/groups/${groupId}/invitations/${invitationId}`,
        { method: "DELETE" }
      );

      setSuccess("Invitation revoked successfully.");
      await fetchGroupDetails();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to revoke invitation."
      );
    }
  };

  const copyInvitationLink = async () => {
    if (!invitationLink) return;

    try {
      await navigator.clipboard.writeText(invitationLink);
      setSuccess("Invitation link copied to clipboard.");
    } catch {
      setError("Unable to copy the invitation link.");
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
          <p className="mt-4 text-sm text-slate-500">
            Loading group details...
          </p>
        </div>
      </div>
    );
  }

  if (error && !group) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <h2 className="text-xl font-bold text-slate-900">
            Unable to load group
          </h2>
          <p className="mt-2 text-sm text-red-600">{error}</p>
          <Link
            to="/dashboard"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <ArrowLeft size={16} />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  if (!group) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link
            to="/dashboard"
            className="flex items-center gap-2 text-sm font-medium text-slate-600 transition hover:text-indigo-600"
          >
            <ArrowLeft size={18} />
            Dashboard
          </Link>

          <span className="text-lg font-bold tracking-tight text-indigo-600">
            SplitLedger
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="mb-2 text-sm font-medium text-indigo-600">
              GROUP WORKSPACE
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              {group.name}
            </h1>
            <p className="mt-2 text-sm text-slate-500">
              Manage your group and its members.
            </p>
          </div>

          <button
            onClick={() => void fetchGroupDetails()}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {error && (
          <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {success}
          </div>
        )}

        <div className="mb-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Total Members
              </p>
              <Users className="text-indigo-500" size={21} />
            </div>
            <p className="mt-4 text-3xl font-bold text-slate-900">
              {members.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Group Currency
              </p>
              <Wallet className="text-emerald-500" size={21} />
            </div>
            <p className="mt-4 text-3xl font-bold text-slate-900">
              {group.currency}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Created On
              </p>
              <CalendarDays className="text-amber-500" size={21} />
            </div>
            <p className="mt-4 text-lg font-bold text-slate-900">
              {new Date(group.created_at).toLocaleDateString()}
            </p>
          </div>
        </div>

        {isOwner && (
          <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-6 flex items-center gap-3">
              <div className="rounded-xl bg-indigo-50 p-3">
                <UserPlus className="text-indigo-600" size={22} />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Invite Members
                </h2>
                <p className="text-sm text-slate-500">
                  Invite people to join this group.
                </p>
              </div>
            </div>

            <form
              onSubmit={handleCreateInvitation}
              className="grid gap-4 md:grid-cols-[1fr_180px_auto]"
            >
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Member Role
                </label>
                <select
                  value={inviteRole}
                  onChange={(event) =>
                    setInviteRole(event.target.value as "member" | "viewer")
                  }
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="member">Member</option>
                  <option value="viewer">Viewer</option>
                </select>
              </div>

              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={creatingInvitation}
                  className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {creatingInvitation ? "Sending..." : "Create Invite"}
                </button>
              </div>
            </form>

            {invitationLink && (
              <div className="mt-5 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                <p className="mb-2 text-sm font-semibold text-indigo-900">
                  Invitation link created
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    readOnly
                    value={invitationLink}
                    className="min-w-0 flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => void copyInvitationLink()}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                  >
                    <Copy size={15} />
                    Copy Link
                  </button>
                </div>
                <p className="mt-2 text-xs text-indigo-700">
                  This invitation expires in 7 days. Share the link with the invited person.
                </p>
              </div>
            )}
          </section>
        )}

        {/* Category Management */}
          <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600">
                  <Tag size={20} />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    Categories
                  </h2>
                  <p className="text-sm text-slate-500">
                    Organise your group's expenses.
                  </p>
                </div>
              </div>

              {group?.role === "owner" && (
                <button
                  type="button"
                  onClick={() => {
                    setCategoryError("");
                    setCategorySuccess("");
                    setShowCategoryForm((previous) => !previous);
                  }}
                  className="flex w-fit items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
                >
                  <Plus size={16} />
                  Add Category
                </button>
              )}
            </div>

            {categoryError && (
              <p className="mb-4 text-sm text-red-600">{categoryError}</p>
            )}

            {categorySuccess && (
              <p className="mb-4 text-sm text-green-600">{categorySuccess}</p>
            )}

            {showCategoryForm && group?.role === "owner" && (
              <form
                onSubmit={handleCreateCategory}
                className="mb-5 flex flex-col gap-3 sm:flex-row"
              >
                <input
                  type="text"
                  value={categoryName}
                  onChange={(event) => setCategoryName(event.target.value)}
                  placeholder="e.g. Groceries"
                  maxLength={50}
                  required
                  className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />

                <button
                  type="submit"
                  disabled={submittingCategory}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {submittingCategory ? "Creating..." : "Create"}
                </button>
              </form>
            )}

            {loadingCategories ? (
              <p className="text-sm text-slate-500">Loading categories...</p>
            ) : categories.length === 0 ? (
              <p className="text-sm text-slate-500">
                No categories yet. Create your first category.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => (
                  <div
                    key={category.id}
                    className="flex flex-wrap items-center gap-2 rounded-5xl bg-slate-100 px-3 py-2 text-sm text-slate-700"
                  >
                    {editingCategoryId === category.id ? (
                      <form
                        onSubmit={handleUpdateCategory}
                        className="flex flex-wrap items-center gap-2"
                      >
                        <input
                          type="text"
                          value={editingCategoryName}
                          onChange={(event) => setEditingCategoryName(event.target.value)}
                          maxLength={50}
                          required
                          className="w-36 rounded-lg border border-slate-300 bg-white px-2 py-1 outline-none focus:border-indigo-500"
                        />

                        <button
                          type="submit"
                          disabled={submittingCategory}
                          className="text-xs font-semibold text-green-600 hover:text-green-700 disabled:opacity-50"
                        >
                          Save
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategoryId(null);
                            setEditingCategoryName("");
                          }}
                          className="text-xs text-slate-500 hover:text-slate-700"
                        >
                          Cancel
                        </button>
                      </form>
                    ) : (
                      <>
                        <Tag size={14} className="text-indigo-500" />

                        <span>{category.name}</span>

                        <span className="text-xs text-slate-400">
                          {category.expenseCount}
                        </span>

                        {group?.role === "owner" && (
                          <>
                            <button
                              type="button"
                              title="Edit category"
                              onClick={() => {
                                setEditingCategoryId(category.id);
                                setEditingCategoryName(category.name);
                                setCategoryError("");
                                setCategorySuccess("");
                              }}
                              className="ml-1 text-slate-500 hover:text-indigo-600"
                            >
                              <Pencil size={14} />
                            </button>

                            <button
                              type="button"
                              title="Delete category"
                              disabled={deletingCategoryId === category.id}
                              onClick={() => void handleDeleteCategory(category.id)}
                              className="text-slate-500 hover:text-red-600 disabled:opacity-50"
                            >
                              <Trash2 size={14} />
                            </button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Group Balances
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                See who has paid, who owes money and how to settle up.
              </p>
            </div>

            {loadingBalances ? (
              <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
                <RefreshCw size={18} className="animate-spin" />
                Loading balances...
              </div>
            ) : balanceError ? (
              <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-600 dark:bg-red-950/30 dark:text-red-400">
                {balanceError}
              </p>
            ) : balances.length === 0 ? (
              <p className="mt-5 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700">
                No group balances available yet. Add an expense to get started.
              </p>
            ) : (
              <>
                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {balances.map((balance) => (
                    <div
                      key={balance.userId}
                      className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
                    >
                      <h3 className="font-semibold text-slate-900 dark:text-white">
                        {balance.name}
                      </h3>

                      <div className="mt-4 space-y-2 text-sm">
                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">
                            Total paid
                          </span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {new Intl.NumberFormat(undefined, {
                              style: "currency",
                              currency: group?.currency ?? "AUD",
                            }).format(balance.totalPaidCents / 100)}
                          </span>
                        </div>

                        <div className="flex justify-between gap-2">
                          <span className="text-slate-500 dark:text-slate-400">
                            Total owed
                          </span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {new Intl.NumberFormat(undefined, {
                              style: "currency",
                              currency: group?.currency ?? "AUD",
                            }).format(balance.totalOwedCents / 100)}
                          </span>
                        </div>

                        <div className="border-t border-slate-200 pt-3 dark:border-slate-700">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              Net balance
                            </span>
                            <span
                              className={`font-bold ${
                                balance.netCents > 0
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : balance.netCents < 0
                                    ? "text-red-600 dark:text-red-400"
                                    : "text-slate-500"
                              }`}
                            >
                              {balance.netCents > 0
                                ? "+"
                                : balance.netCents < 0
                                  ? "-"
                                  : ""}
                              {new Intl.NumberFormat(undefined, {
                                style: "currency",
                                currency: group?.currency ?? "AUD",
                              }).format(Math.abs(balance.netCents) / 100)}
                            </span>
                          </div>

                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {balance.netCents > 0
                              ? "Should receive money"
                              : balance.netCents < 0
                                ? "Needs to pay"
                                : "All settled"}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    Suggested Settlements
                  </h3>
                  <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                    Suggested payments to settle outstanding group balances.
                  </p>

                  {suggestions.length === 0 ? (
                    <p className="mt-4 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
                      Everyone is settled up!
                    </p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {suggestions.map((suggestion, index) => {
                        const fromMember = balances.find(
                          (balance) => balance.userId === suggestion.fromUserId
                        );
                        const toMember = balances.find(
                          (balance) => balance.userId === suggestion.toUserId
                        );

                        return (
                          <div
                            key={`${suggestion.fromUserId}-${suggestion.toUserId}-${index}`}
                            className="flex flex-col gap-2 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700"
                          >
                            <div className="text-sm text-slate-700 dark:text-slate-300">
                              <span className="font-semibold">
                                {fromMember?.name ?? "Unknown member"}
                              </span>
                              <span className="mx-2 text-slate-400">pays</span>
                              <span className="font-semibold">
                                {toMember?.name ?? "Unknown member"}
                              </span>
                            </div>

                            <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
                              {new Intl.NumberFormat(undefined, {
                                style: "currency",
                                currency: group?.currency ?? "AUD",
                              }).format(suggestion.amountCents / 100)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </section>

          {/* Settlement Form */}
          <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  Record a Payment
                </h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Record money you have paid to another group member.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowSettlementForm((previous) => !previous);
                  setSettlementError("");
                  setSettlementSuccess("");
                }}
                className="w-fit rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
              >
                {showSettlementForm ? "Cancel" : "Record Payment"}
              </button>
            </div>

            {settlementSuccess && (
              <p className="mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-900/20 dark:text-green-400">
                {settlementSuccess}
              </p>
            )}

            {settlementError && (
              <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700 dark:bg-red-900/20 dark:text-red-400">
                {settlementError}
              </p>
            )}

            {showSettlementForm && (
              <form
                onSubmit={handleCreateSettlement}
                className="grid grid-cols-1 gap-4 sm:grid-cols-2"
              >
                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Paid To
                  </label>

                  <select
                    value={settlementRecipient}
                    onChange={(event) => setSettlementRecipient(event.target.value)}
                    required
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  >
                    <option value="">Select a member</option>

                    {balances
                      .filter(
                        (member) =>
                          member.userId !== user?.id &&
                          member.netCents > 0
                      )
                      .map((member) => (
                        <option key={member.userId} value={member.userId}>
                          {member.name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
                    Amount ({group?.currency ?? "AUD"})
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={settlementAmount}
                    onChange={(event) => setSettlementAmount(event.target.value)}
                    placeholder="0.00"
                    required
                    className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 dark:border-slate-600 dark:bg-slate-800 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={submittingSettlement}
                    className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submittingSettlement ? "Recording..." : "Confirm Payment"}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Settlement History */}
          <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Settlement History
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Payments recorded between group members.
              </p>
            </div>

            {loadingSettlements ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Loading settlement history...
              </p>
            ) : settlementHistory.length === 0 ? (
              <div className="py-8 text-center">
                <Wallet className="mx-auto mb-3 h-8 w-8 text-slate-400" />
                <p className="font-medium text-slate-700 dark:text-slate-300">
                  No payments recorded yet
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Recorded payments will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-700">
                {settlementHistory.map((settlement) => (
                  <div
                    key={settlement.id}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {settlement.fromUserName} paid {settlement.toUserName}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {new Date(settlement.settledAt).toLocaleDateString()}
                      </p>
                    </div>

                    <p className="text-base font-semibold text-green-600 dark:text-green-400">
                      {(settlement.amountCents / 100).toLocaleString(undefined, {
                        style: "currency",
                        currency: group?.currency ?? "AUD",
                      })}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

        <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                Group Expenses
              </h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Track shared spending and see how expenses are divided.
              </p>
            </div>

            {(group?.role === "owner" || group?.role === "member") && (
              <button
                type="button"
                onClick={openExpenseForm}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                <Wallet size={17} />
                Add expense
              </button>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-4 text-sm text-slate-500 dark:text-slate-400">
            <span>
              {expenseTotal} {expenseTotal === 1 ? "expense" : "expenses"}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={expenseCategoryFilter}
              onChange={(event) => {
                setExpenseCategoryFilter(event.target.value);
                setExpensePage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>

            <input
              type="date"
              value={expenseStartDate}
              onChange={(event) => {
                setExpenseStartDate(event.target.value);
                setExpensePage(1);
              }}
              aria-label="Filter expenses from date"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            />

            <input
              type="date"
              value={expenseEndDate}
              min={expenseStartDate || undefined}
              onChange={(event) => {
                setExpenseEndDate(event.target.value);
                setExpensePage(1);
              }}
              aria-label="Filter expenses to date"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            />
          </div>

          <div className="mt-6 space-y-3">
            {loadingExpenses ? (
              <div className="flex items-center justify-center gap-2 py-10 text-slate-500">
                <RefreshCw size={18} className="animate-spin" />
                Loading expenses...
              </div>
            ) : expenseError ? (
              <p className="rounded-xl bg-red-50 p-4 text-sm text-red-600 dark:bg-red-950/30 dark:text-red-400">
                {expenseError}
              </p>
            ) : expenses.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center dark:border-slate-700">
                <Wallet className="mx-auto mb-3 text-slate-400" size={32} />
                <p className="font-medium text-slate-700 dark:text-slate-200">
                  No expenses found
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Add an expense or adjust your filters.
                </p>
              </div>
            ) : (
              expenses.map((expense) => (
                <div
                  key={expense.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-700"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
                      <Wallet size={20} />
                    </div>

                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-slate-900 dark:text-white">
                        {expense.description}
                      </h3>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                        Paid by {expense.payer_name} · {expense.category_name}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        {new Date(
                          `${expense.expense_date.slice(0, 10)}T00:00:00`
                        ).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <p className="whitespace-nowrap text-lg font-bold text-slate-900 dark:text-white">
                        {new Intl.NumberFormat(undefined, {
                          style: "currency",
                          currency: group?.currency ?? "AUD",
                        }).format(Number(expense.amount_cents) / 100)}
                      </p>

                      <button
                        type="button"
                        onClick={() => void handleViewExpense(expense.id)}
                        className="rounded-lg border border-indigo-200 px-3 py-2 text-sm font-medium text-indigo-600 hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-400"
                      >
                        View
                      </button>

                      {(group?.role === "owner" || group?.role === "member") && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleEditExpense(expense.id)}
                            className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                          >
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={deletingExpenseId === expense.id}
                            onClick={() => void handleDeleteExpense(expense.id)}
                            className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50 dark:border-red-900"
                          >
                            {deletingExpenseId === expense.id ? "Deleting..." : "Delete"}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {expenseTotalPages > 1 && (
            <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-700">
              <button
                type="button"
                disabled={expensePage === 1 || loadingExpenses}
                onClick={() => setExpensePage((page) => page - 1)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Previous
              </button>

              <span className="text-sm text-slate-500 dark:text-slate-400">
                Page {expensePage} of {expenseTotalPages}
              </span>

              <button
                type="button"
                disabled={expensePage >= expenseTotalPages || loadingExpenses}
                onClick={() => setExpensePage((page) => page + 1)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Next
              </button>
            </div>
          )}
        </section>

        <section className="mb-8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-6 py-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Group Members
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                People who have access to this group.
              </p>
            </div>

            <span className="w-fit rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold capitalize text-indigo-700">
              Your role: {group.role}
            </span>
          </div>

          {members.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <Users className="mx-auto text-slate-300" size={36} />
              <p className="mt-3 font-medium text-slate-700">
                No members found
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold uppercase text-indigo-600">
                      {member.name.charAt(0)}
                    </div>

                    <div>
                      <p className="font-semibold text-slate-900">
                        {member.name}
                      </p>
                      <p className="text-sm text-slate-500">
                        {member.email}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 sm:justify-end">
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                        member.role === "owner"
                          ? "bg-purple-50 text-purple-700"
                          : member.role === "member"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {member.role}
                    </span>

                    <span className="text-xs text-slate-400">
                      Joined {new Date(member.joined_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {isOwner && (
          <section className="mt -8 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-5">
              <h2 className="text-lg font-bold text-slate-900">
                Pending Invitations
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Manage invitations that have not yet been accepted.
              </p>
            </div>

            {invitations.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <Mail className="mx-auto text-slate-300" size={36} />
                <p className="mt-3 font-medium text-slate-700">
                  No pending invitations
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Invitations you create will appear here.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {invitations.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="break-all font-semibold text-slate-900">
                        {invitation.email}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="capitalize">
                          Role: {invitation.role}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} />
                          Expires{" "}
                          {new Date(invitation.expires_at).toLocaleDateString()}
                        </span>
                        <span>
                          Invited by {invitation.invited_by_name}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleRevokeInvitation(invitation.id)}
                      className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      <Trash2 size={15} />
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
            {showExpenseForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
          <div className="my-auto w-full max-w-2xl rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  Add Expense
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Record a shared group expense.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowExpenseForm(false)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close expense form"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6">
              <form
                  onSubmit={editingExpenseId ? handleUpdateExpense : handleCreateExpense}
                  className="space-y-5"
                >
                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Expense description
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={200}
                    value={expenseDescription}
                    onChange={(event) => setExpenseDescription(event.target.value)}
                    placeholder="e.g. Monthly groceries"
                    className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                  />
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Amount ({group.currency})
                    </label>
                    <input
                      type="number"
                      required
                      min="0.01"
                      step="0.01"
                      value={expenseAmount}
                      onChange={(event) => setExpenseAmount(event.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Expense date
                    </label>
                    <input
                      type="date"
                      required
                      value={expenseDate}
                      onChange={(event) => setExpenseDate(event.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Paid by
                    </label>
                    <select
                      required
                      value={expensePaidBy}
                      onChange={(event) => setExpensePaidBy(event.target.value)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="">Select payer</option>
                      {members.map((member) => (
                        <option key={member.id} value={member.id}>
                          {member.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-semibold text-slate-700">
                      Category
                    </label>
                    <select
                      required
                      value={expenseCategory}
                      onChange={(event) => setExpenseCategory(event.target.value)}
                      disabled={loadingCategories || categories.length === 0}
                      className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 disabled:opacity-50"
                    >
                      <option value="">Select category</option>
                      {categories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>

                    {categories.length === 0 && !loadingCategories && (
                      <p className="mt-1 text-xs text-amber-600">
                        No categories available. Ask the group owner to create one.
                      </p>
                    )}
                  </div>
                </div>
                

                <div>
                  <label className="mb-2 block text-sm font-semibold text-slate-700">
                    Split method
                  </label>

                  <div className="grid grid-cols-3 gap-2">
                    {(["equal", "percentage", "exact"] as const).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => {
                          setSplitMethod(method);
                          setParticipantValues({});
                        }}
                        className={`rounded-xl border px-3 py-3 text-sm font-semibold capitalize transition ${
                          splitMethod === method
                            ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>

                  <p className="mt-2 text-xs text-slate-500">
                    {splitMethod === "equal"
                      ? "Divide the expense equally among selected participants."
                      : splitMethod === "percentage"
                        ? "Assign a percentage of the expense to each participant."
                        : "Enter the exact amount each participant owes."}
                  </p>
                </div>

                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <label className="text-sm font-semibold text-slate-700">
                      Split between
                    </label>

                    <span className="text-xs text-slate-500">
                      {selectedParticipants.length} selected
                    </span>
                  </div>

                  <div className="space-y-3">
                    {members.map((member) => {
                      const selected = selectedParticipants.includes(member.id);

                      return (
                        <div
                          key={member.id}
                          className="rounded-xl border border-slate-200 p-3"
                        >
                          <label className="flex cursor-pointer items-center gap-3">
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => toggleParticipant(member.id)}
                              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                            />

                            <span className="flex-1 text-sm font-medium text-slate-700">
                              {member.name}
                            </span>

                            {selected && (
                              <span className="text-xs font-medium text-emerald-600">
                                Included
                              </span>
                            )}
                          </label>
                          {selected && splitMethod !== "equal" && (
                            <div className="mt-3 pl-7">
                              <label className="mb-1 block text-xs font-medium text-slate-500">
                                {splitMethod === "percentage"
                                  ? "Share percentage (%)"
                                  : `Share amount (${group.currency})`}
                              </label>

                              <input
                                type="number"
                                min="0.01"
                                max={splitMethod === "percentage" ? "100" : undefined}
                                step="0.01"
                                required
                                value={participantValues[member.id] ?? ""}
                                onChange={(event) =>
                                  updateParticipantValue(member.id, event.target.value)
                                }
                                placeholder={splitMethod === "percentage" ? "e.g. 50" : "e.g. 25.00"}
                                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {expenseError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                      {expenseError}
                    </div>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setShowExpenseForm(false)}
                    disabled={submittingExpense}
                    className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={
                      submittingExpense ||
                      loadingCategories ||
                      categories.length === 0
                    }
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {submittingExpense ? (
                      <>
                        <RefreshCw size={16} className="animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Save expense"
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {(selectedExpense || loadingExpenseDetails || expenseDetailsError) && (
            <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4">
              <div className="my-auto w-full max-w-xl rounded-2xl bg-white shadow-2xl dark:bg-slate-900">
                <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5 dark:border-slate-700">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Expense Details
                    </h2>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Complete expense and split information
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedExpense(null);
                      setExpenseDetailsError("");
                    }}
                    className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="p-6">
                  {loadingExpenseDetails ? (
                    <p className="py-8 text-center text-slate-500">
                      Loading expense details...
                    </p>
                  ) : expenseDetailsError ? (
                    <p className="rounded-xl bg-red-50 p-4 text-sm text-red-600">
                      {expenseDetailsError}
                    </p>
                  ) : selectedExpense ? (
                    <div className="space-y-5">
                      <div>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          Description
                        </p>
                        <h3 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                          {selectedExpense.description}
                        </h3>
                      </div>

                      <div className="rounded-xl bg-indigo-50 p-4 dark:bg-indigo-950/40">
                        <p className="text-sm text-indigo-600 dark:text-indigo-400">
                          Total amount
                        </p>
                        <p className="mt-1 text-2xl font-bold text-indigo-700 dark:text-indigo-300">
                          {new Intl.NumberFormat(undefined, {
                            style: "currency",
                            currency: group?.currency ?? "AUD",
                          }).format(Number(selectedExpense.amount_cents) / 100)}
                        </p>
                      </div>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Paid by
                          </p>
                          <p className="mt-1 font-medium text-slate-900 dark:text-white">
                            {selectedExpense.payer_name}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Category
                          </p>
                          <p className="mt-1 font-medium text-slate-900 dark:text-white">
                            {selectedExpense.category_name}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Date
                          </p>
                          <p className="mt-1 font-medium text-slate-900 dark:text-white">
                            {new Date(
                              `${selectedExpense.expense_date.slice(0, 10)}T00:00:00`
                            ).toLocaleDateString()}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Split method
                          </p>
                          <p className="mt-1 font-medium capitalize text-slate-900 dark:text-white">
                            {selectedExpense.split_method}
                          </p>
                        </div>
                      </div>

                      <div>
                        <h3 className="mb-3 font-semibold text-slate-900 dark:text-white">
                          Participant Shares
                        </h3>

                        <div className="space-y-2">
                          {selectedExpense.splits.map((split) => (
                            <div
                              key={split.user_id}
                              className="flex items-center justify-between rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                            >
                              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                                {split.user_name}
                              </span>

                              <span className="font-semibold text-slate-900 dark:text-white">
                                {new Intl.NumberFormat(undefined, {
                                  style: "currency",
                                  currency: group?.currency ?? "AUD",
                                }).format(Number(split.share_cents) / 100)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-slate-200 pt-4 dark:border-slate-700">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Total split
                        </span>

                        <span className="font-bold text-slate-900 dark:text-white">
                          {new Intl.NumberFormat(undefined, {
                            style: "currency",
                            currency: group?.currency ?? "AUD",
                          }).format(
                            selectedExpense.splits.reduce(
                              (total, split) =>
                                total + Number(split.share_cents),
                              0
                            ) / 100
                          )}
                        </span>
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          )}

      </main>
    </div>
  );
}
