
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Wallet,
  Users,
  ReceiptText,
  ArrowLeftRight,
  Plus,
  LogOut,
  LayoutDashboard,
  Settings,
  X,
  Loader2,
  RefreshCw,
  Mail,
  CheckCircle2,
  XCircle,
  Clock
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { apiRequest, ApiError } from "../lib/api";

interface Group {
  id: string;
  name: string;
  currency: string;
  role: "owner" | "member" | "viewer";
  member_count: number;
  created_at: string;
}

interface GroupsResponse {
  success: boolean;
  groups: Group[];
}

interface CreateGroupResponse {
  success: boolean;
  message: string;
  group: Group;
}

interface Invitation {
  id: string;
  group_id: string;
  group_name: string;
  email: string;
  role: "member" | "viewer";
  expires_at: string;
  created_at: string;
  invited_by_name: string;
}

interface InvitationsResponse {
  success: boolean;
  invitations: Invitation[];
}

interface AcceptInvitationResponse {
  success: boolean;
  message: string;
  group: {
    groupId: string;
    groupName: string;
    role: string;
  };
}

const currencies = ["AUD", "INR", "USD", "GBP", "EUR"];

export default function Dashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [groups, setGroups] = useState<Group[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);
  const [creatingGroup, setCreatingGroup] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [groupName, setGroupName] = useState("");
  const [currency, setCurrency] = useState("AUD");

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loadingInvitations, setLoadingInvitations] = useState(true);
  const [processingInvitation, setProcessingInvitation] = useState<string | null>(null);


  const fetchInvitations = useCallback(async () => {
  setLoadingInvitations(true);

  try {
    const response = await apiRequest<InvitationsResponse>(
      "/groups/invitations/mine"
    );

    setInvitations(response.invitations);
  } catch (err) {
    console.error("Unable to load invitations:", err);
  } finally {
    setLoadingInvitations(false);
  }
}, []);


const handleAcceptInvitation = async (invitationId: string) => {
  setProcessingInvitation(invitationId);
  setError("");
  setSuccess("");

  try {
    const response = await apiRequest<AcceptInvitationResponse>(
      `/groups/invitations/${invitationId}/accept`,
      { method: "POST" }
    );

    setInvitations((previous) =>
      previous.filter((invitation) => invitation.id !== invitationId)
    );

    await fetchGroups();

    setSuccess(`You joined ${response.group.groupName}.`);

    navigate(`/groups/${response.group.groupId}`);
  } catch (err) {
    setError(
      err instanceof ApiError
        ? err.message
        : "Unable to accept invitation."
    );
  } finally {
    setProcessingInvitation(null);
  }
};

const handleDeclineInvitation = async (invitationId: string) => {
  setProcessingInvitation(invitationId);
  setError("");
  setSuccess("");

  try {
    await apiRequest(
      `/groups/invitations/${invitationId}/decline`,
      { method: "POST" }
    );

    setInvitations((previous) =>
      previous.filter((invitation) => invitation.id !== invitationId)
    );

    setSuccess("Invitation declined successfully.");
  } catch (err) {
    setError(
      err instanceof ApiError
        ? err.message
        : "Unable to decline invitation."
    );
  } finally {
    setProcessingInvitation(null);
  }
};


  const fetchGroups = useCallback(async () => {
    setLoadingGroups(true);
    setError("");

    try {
      const response = await apiRequest<GroupsResponse>("/groups");
      setGroups(response.groups);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load your groups."
      );
    } finally {
      setLoadingGroups(false);
    }
  }, []);

  useEffect(() => {
    void fetchGroups();
  }, [fetchGroups]);

  useEffect(() => {
  void fetchInvitations();
}, [fetchInvitations]);

  const handleLogout = async () => {
    setLoggingOut(true);
    setError("");

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      setError("Unable to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  };

  const handleCreateGroup = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    const name = groupName.trim();

    if (name.length < 2 || name.length > 80) {
      setError("Group name must contain between 2 and 80 characters.");
      return;
    }

    setCreatingGroup(true);
    setError("");
    setSuccess("");

    try {
      const response = await apiRequest<CreateGroupResponse>("/groups", {
        method: "POST",
        body: JSON.stringify({
          name,
          currency,
        }),
      });

      setGroups((previous) => [response.group, ...previous]);
      setGroupName("");
      setCurrency("AUD");
      setShowCreateModal(false);
      setSuccess("Your group was created successfully.");
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to create your group."
      );
    } finally {
      setCreatingGroup(false);
    }
  };

  const initials =
    user?.name
      ?.split(" ")
      .map((part) => part[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "U";

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-indigo-600 p-2 text-white">
              <Wallet size={21} />
            </div>
            <span className="text-xl font-bold tracking-tight text-slate-900">
              SplitLedger
            </span>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-slate-800">
                {user?.name}
              </p>
              <p className="text-xs text-slate-500">{user?.email}</p>
            </div>

            <div
              className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700"
              aria-label={`Account initials: ${initials}`}
            >
              {initials}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-red-600 disabled:opacity-50"
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">
                {loggingOut ? "Signing out..." : "Logout"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <div className="mb-8">
          <p className="text-sm font-medium text-indigo-600">
            YOUR FINANCIAL OVERVIEW
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {user?.name?.split(" ")[0]}!
          </h1>
          <p className="mt-2 text-slate-500">
            Keep track of shared expenses and stay on top of your budgets.
          </p>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-5 flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={17} />
            </button>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
          >
            {success}
          </div>
        )}

        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              title: "Total Groups",
              value: loadingGroups ? "..." : String(groups.length),
              icon: Users,
              description: "Your shared expense groups",
            },
            {
              title: "Total Expenses",
              value: "—",
              icon: ReceiptText,
              description: "Across all your groups",
            },
            {
              title: "You Owe",
              value: "—",
              icon: ArrowLeftRight,
              description: "Your outstanding balances",
            },
            {
              title: "You're Owed",
              value: "—",
              icon: Wallet,
              description: "Money owed to you",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    {item.title}
                  </p>
                  <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                    <Icon size={20} />
                  </div>
                </div>

                <p className="mt-5 text-2xl font-bold text-slate-900">
                  {item.value}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {item.description}
                </p>
              </div>
            );
          })}
        </section>


        {/* Pending Invitations */}
        <section className="mb-8 mt-8 rounded-2xl border border-indigo-100 bg-white p-6 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-100 p-3">
                <Mail className="h-5 w-5 text-indigo-600" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Pending Invitations
                </h2>
                <p className="text-sm text-gray-500">
                  Groups you've been invited to join
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void fetchInvitations()}
              disabled={loadingInvitations}
              className="rounded-lg p-2 text-gray-500 transition hover:bg-gray-100 disabled:opacity-50"
              title="Refresh invitations"
            >
              <RefreshCw
                className={`h-4 w-4 ${loadingInvitations ? "animate-spin" : ""}`}
              />
            </button>
          </div>

          {loadingInvitations ? (
            <div className="flex items-center justify-center py-8 text-gray-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading invitations...
            </div>
          ) : invitations.length === 0 ? (
            <div className="rounded-xl bg-gray-50 py-8 text-center">
              <Mail className="mx-auto mb-3 h-8 w-8 text-gray-400" />
              <p className="font-medium text-gray-700">
                No pending invitations
              </p>
              <p className="mt-1 text-sm text-gray-500">
                Invitations you receive will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {invitations.map((invitation) => (
                <div
                  key={invitation.id}
                  className="rounded-xl border border-gray-200 p-4 transition hover:border-indigo-200"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900">
                        {invitation.group_name}
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        Invited by {invitation.invited_by_name}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-gray-500">
                        <span className="rounded-full bg-indigo-50 px-2.5 py-1 font-medium capitalize text-indigo-700">
                          {invitation.role}
                        </span>

                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          Expires {new Date(invitation.expires_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAcceptInvitation(invitation.id)}
                        disabled={processingInvitation !== null}
                        className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {processingInvitation === invitation.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Accept
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDeclineInvitation(invitation.id)}
                        disabled={processingInvitation !== null}
                        className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-600 transition hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" />
                        Decline
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>


        <section className="mt-8 grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Your Groups
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Manage expenses with friends, family and flatmates.
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void fetchGroups()}
                  disabled={loadingGroups}
                  title="Refresh groups"
                  className="rounded-lg border border-slate-200 p-2.5 text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  <RefreshCw
                    size={17}
                    className={loadingGroups ? "animate-spin" : ""}
                  />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setShowCreateModal(true);
                  }}
                  className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  <Plus size={17} />
                  Create Group
                </button>
              </div>
            </div>

            {loadingGroups ? (
              <div className="flex flex-col items-center py-16 text-slate-500">
                <Loader2 size={28} className="animate-spin text-indigo-600" />
                <p className="mt-3 text-sm">Loading your groups...</p>
              </div>
            ) : groups.length === 0 ? (
              <div className="flex flex-col items-center py-14 text-center">
                <div className="rounded-2xl bg-indigo-50 p-4 text-indigo-600">
                  <Users size={30} />
                </div>
                <h3 className="mt-4 font-semibold text-slate-900">
                  No groups yet
                </h3>
                <p className="mt-2 max-w-sm text-sm text-slate-500">
                  Create your first group to start tracking shared expenses.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="mt-5 flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
                >
                  <Plus size={17} />
                  Create your first group
                </button>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                {groups.map((group) => (
                  <button
                    type="button"
                    key={group.id}
                    onClick={() => navigate(`/groups/${group.id}`)}
                    className="w-full rounded-xl border border-slate-200 p-5 text-left transition hover:border-indigo-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <Users size={21} />
                      </div>

                      <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold capitalize text-indigo-700">
                        {group.role}
                      </span>
                    </div>

                    <h3 className="mt-4 font-bold text-slate-900">
                      {group.name}
                    </h3>

                    <div className="mt-3 flex items-center justify-between text-sm text-slate-500">
                      <span className="flex items-center gap-1.5">
                        <Users size={15} />
                        {group.member_count} members
                      </span>
                      <span className="font-semibold text-slate-700">
                        {group.currency}
                      </span>
                    </div>

                    <p className="mt-3 text-xs text-slate-400">
                      Created {new Date(group.created_at).toLocaleDateString()}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="rounded-xl bg-indigo-50 p-2.5 text-indigo-600">
                <LayoutDashboard size={21} />
              </div>
              <div>
                <h2 className="font-bold text-slate-900">
                  Quick overview
                </h2>
                <p className="text-xs text-slate-500">
                  Your SplitLedger workspace
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-5">
              <div className="flex items-start gap-3">
                <ReceiptText size={18} className="mt-0.5 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    Track expenses
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Record and split shared costs.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <ArrowLeftRight size={18} className="mt-0.5 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    Settle balances
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    See who owes whom.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Settings size={18} className="mt-0.5 text-slate-400" />
                <div>
                  <p className="text-sm font-medium text-slate-800">
                    Manage budgets
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Keep group spending organised.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white py-5">
        <p className="text-center text-xs text-slate-400">
          © {new Date().getFullYear()} SplitLedger. Shared expenses, simplified.
        </p>
      </footer>

      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !creatingGroup) {
              setShowCreateModal(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-group-title"
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2
                  id="create-group-title"
                  className="text-xl font-bold text-slate-900"
                >
                  Create a group
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Start sharing expenses with your group.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                disabled={creatingGroup}
                aria-label="Close modal"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="groupName"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Group name
                </label>
                <input
                  id="groupName"
                  type="text"
                  value={groupName}
                  onChange={(event) => setGroupName(event.target.value)}
                  placeholder="e.g. Apartment 12"
                  minLength={2}
                  maxLength={80}
                  required
                  autoFocus
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                />
              </div>

              <div>
                <label
                  htmlFor="currency"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Group currency
                </label>
                <select
                  id="currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
                >
                  {currencies.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creatingGroup}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={creatingGroup || groupName.trim().length < 2}
                  className="flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {creatingGroup && (
                    <Loader2 size={16} className="animate-spin" />
                  )}
                  {creatingGroup ? "Creating..." : "Create Group"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
