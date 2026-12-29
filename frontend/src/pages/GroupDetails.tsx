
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

  useEffect(() => {
    void fetchGroupDetails();
  }, [fetchGroupDetails]);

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
      </main>
    </div>
  );
}
