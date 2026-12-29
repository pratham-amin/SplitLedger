import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CheckCircle2, Loader2, Users, XCircle } from "lucide-react";
import { apiRequest } from "../lib/api";

interface AcceptInvitationResponse {
  success: boolean;
  message: string;
  group: {
    groupId: string;
    groupName: string;
    role: string;
  };
}

export default function AcceptInvitation() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [groupName, setGroupName] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function acceptInvitation() {
      if (!token) {
        setError("Invalid invitation link.");
        setLoading(false);
        return;
      }

      try {
        const response = await apiRequest<AcceptInvitationResponse>(
          "/groups/invitations/accept",
          {
            method: "POST",
            body: JSON.stringify({ token }),
          }
        );

        if (cancelled) return;

        setGroupName(response.group.groupName);
        navigate(`/groups/${response.group.groupId}`, {
          replace: true,
          state: {
            invitationAccepted: true,
            groupName: response.group.groupName,
          },
        });
      } catch (err) {
        if (cancelled) return;

        setError(
          err instanceof Error
            ? err.message
            : "Unable to accept this invitation. Please try again."
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void acceptInvitation();

    return () => {
      cancelled = true;
    };
  }, [token, navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        {loading ? (
          <>
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-indigo-50">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
            </div>

            <h1 className="text-2xl font-bold text-slate-900">
              Joining your group
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              Please wait while we process your invitation.
            </p>
          </>
        ) : error ? (
          <>
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-red-50">
              <XCircle className="h-8 w-8 text-red-600" />
            </div>

            <h1 className="text-2xl font-bold text-slate-900">
              Invitation unsuccessful
            </h1>

            <p className="mt-3 text-sm text-red-600">{error}</p>

            <div className="mt-6 flex flex-col gap-3">
              <button
                onClick={() => navigate("/dashboard")}
                className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Go to dashboard
              </button>

              <button
                onClick={() => navigate("/login")}
                className="w-full rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Back to login
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-50">
              <CheckCircle2 className="h-8 w-8 text-green-600" />
            </div>

            <h1 className="text-2xl font-bold text-slate-900">
              Invitation accepted
            </h1>

            <p className="mt-2 text-sm text-slate-500">
              You have successfully joined {groupName}.
            </p>

            <div className="mt-6 flex items-center justify-center gap-2 text-sm text-indigo-600">
              <Users className="h-4 w-4" />
              Redirecting to your group...
            </div>
          </>
        )}
      </div>
    </div>
  );
}