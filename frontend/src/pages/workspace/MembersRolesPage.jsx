import { useContext, useState } from "react";
import toast from "react-hot-toast";
import { LuUserPlus, LuTrash2 } from "react-icons/lu";
import DashboardLayout from "../../components/layout/DashboardLayout";
import { WorkspaceContext } from "../../context/contexts";
import { workspaceService } from "../../services/workspace.service";
import { usePermissions } from "../../hooks/usePermissions";

const MembersRolesPage = () => {
  const { activeWorkspace, activeWorkspaceId, refreshWorkspaces } =
    useContext(WorkspaceContext);
  const { canManageMembers, isOwner } = usePermissions();

  const [email, setEmail] = useState("");
  const [role, setRole] = useState("MEMBER");
  const [adding, setAdding] = useState(false);

  const members = activeWorkspace?.members || [];

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setAdding(true);
    try {
      await workspaceService.addMember(activeWorkspaceId, {
        email: email.trim(),
        role,
      });
      await refreshWorkspaces();
      toast.success(`Added ${email} as ${role}`);
      setEmail("");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to add member");
    } finally {
      setAdding(false);
    }
  };

  const handleRoleChange = async (memberId, nextRole) => {
    try {
      await workspaceService.updateMemberRole(
        activeWorkspaceId,
        memberId,
        nextRole
      );
      await refreshWorkspaces();
      toast.success("Member role updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update role");
    }
  };

  const handleRemove = async (memberId) => {
    try {
      await workspaceService.removeMember(activeWorkspaceId, memberId);
      await refreshWorkspaces();
      toast.success("Member removed");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to remove member");
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-4xl">
        {canManageMembers && (
          <div className="card">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Add Workspace Member
            </h2>
            <form onSubmit={handleInvite} className="flex flex-wrap gap-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="teammate@company.com"
                className="input-field flex-1 min-w-[220px]"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="input-field w-36"
              >
                <option value="ADMIN">ADMIN</option>
                <option value="MEMBER">MEMBER</option>
                <option value="VIEWER">VIEWER</option>
              </select>
              <button type="submit" disabled={adding} className="btn-primary">
                <LuUserPlus /> {adding ? "Adding..." : "Add Member"}
              </button>
            </form>
          </div>
        )}

        <div className="card p-0 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">
              Members & RBAC Roles ({members.length})
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {members.map((m) => {
              const userObj = m.userId || {};
              const isWsOwner =
                userObj._id === activeWorkspace?.ownerId || m.role === "OWNER";

              return (
                <div
                  key={userObj._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {userObj.name}
                    </p>
                    <p className="text-xs text-slate-500">{userObj.email}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    {canManageMembers && !isWsOwner ? (
                      <select
                        value={m.role}
                        onChange={(e) =>
                          handleRoleChange(userObj._id, e.target.value)
                        }
                        className="input-field py-1.5 text-xs w-32"
                      >
                        {isOwner && <option value="OWNER">OWNER</option>}
                        <option value="ADMIN">ADMIN</option>
                        <option value="MEMBER">MEMBER</option>
                        <option value="VIEWER">VIEWER</option>
                      </select>
                    ) : (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
                        {m.role}
                      </span>
                    )}

                    {canManageMembers && !isWsOwner && (
                      <button
                        type="button"
                        onClick={() => handleRemove(userObj._id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <LuTrash2 />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default MembersRolesPage;
