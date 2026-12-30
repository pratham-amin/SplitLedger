
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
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

export default function GroupDetails() {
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

const [splitMethod, setSplitMethod] = useState<
  "equal" | "percentage" | "exact"
>("equal");

const [selectedParticipants, setSelectedParticipants] = useState<string[]>([]);
const [participantValues, setParticipantValues] = useState<
  Record<string, string>
>({});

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
  } catch (err) {
    setExpenseError(
      err instanceof Error ? err.message : "Unable to create expense."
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

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-700 dark:bg-slate-900">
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

                  <p className="whitespace-nowrap text-lg font-bold text-slate-900 dark:text-white">
                    {new Intl.NumberFormat(undefined, {
                      style: "currency",
                      currency: group?.currency ?? "AUD",
                    }).format(Number(expense.amount_cents) / 100)}
                  </p>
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
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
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
              <form onSubmit={handleCreateExpense} className="space-y-5">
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

      </main>
    </div>
  );
}
