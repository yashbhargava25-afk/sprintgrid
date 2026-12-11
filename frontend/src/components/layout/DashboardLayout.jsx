import { useContext, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  LuKanban,
  LuChartBar,
  LuActivity,
  LuUsers,
  LuLogOut,
  LuPlus,
  LuMenu,
  LuX,
  LuShieldCheck,
} from "react-icons/lu";
import { useAuth } from "../../hooks/useAuth";
import { WorkspaceContext } from "../../context/contexts";
import { workspaceService } from "../../services/workspace.service";
import PresenceAvatars from "../notifications/PresenceAvatars";
import NotificationBell from "../notifications/NotificationBell";
import Modal from "../common/Modal";

const NAV_ITEMS = [
  { label: "Board", to: "/board", icon: LuKanban },
  { label: "Analytics & Reports", to: "/analytics", icon: LuChartBar },
  { label: "Activity Feed", to: "/activity", icon: LuActivity },
  { label: "Members & Roles", to: "/members", icon: LuUsers },
];

const DashboardLayout = ({ children, onOpenTask }) => {
  const { user, logout } = useAuth();
  const {
    workspaces,
    activeWorkspace,
    activeWorkspaceId,
    myRole,
    selectWorkspace,
    refreshWorkspaces,
  } = useContext(WorkspaceContext);

  const navigate = useNavigate();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [wsModalOpen, setWsModalOpen] = useState(false);
  const [wsName, setWsName] = useState("");
  const [wsDesc, setWsDesc] = useState("");
  const [creatingWs, setCreatingWs] = useState(false);

  const handleCreateWorkspace = async (e) => {
    e.preventDefault();
    if (!wsName.trim()) return;
    setCreatingWs(true);
    try {
      const res = await workspaceService.create({
        name: wsName.trim(),
        description: wsDesc.trim(),
      });
      await refreshWorkspaces();
      selectWorkspace(res.workspace._id);
      toast.success(`Workspace "${res.workspace.name}" created`);
      setWsName("");
      setWsDesc("");
      setWsModalOpen(false);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to create workspace");
    } finally {
      setCreatingWs(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between p-4">
      <div className="space-y-6">
        <div className="flex items-center gap-2.5 px-2">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-sm">
            S
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 leading-none">
              SprintGrid
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">Enterprise PM</p>
          </div>
        </div>

        {/* Workspace Switcher */}
        <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Workspace
            </span>
            <button
              type="button"
              onClick={() => setWsModalOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
            >
              <LuPlus /> New
            </button>
          </div>
          <select
            value={activeWorkspaceId || ""}
            onChange={(e) => selectWorkspace(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none"
          >
            {workspaces.map((ws) => (
              <option key={ws._id} value={ws._id}>
                {ws.name}
              </option>
            ))}
          </select>
          {myRole && (
            <div className="flex items-center gap-1 text-[11px] text-slate-600">
              <LuShieldCheck className="text-blue-600" />
              Role: <span className="font-semibold text-slate-900">{myRole}</span>
            </div>
          )}
        </div>

        {/* Nav Links */}
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileNavOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`
              }
            >
              <item.icon className="text-base" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4 space-y-3">
        <div className="flex items-center gap-2.5 px-2">
          <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
            {user?.name?.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">
              {user?.name}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 cursor-pointer"
        >
          <LuLogOut /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 bg-white border-r border-slate-200 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-64 bg-white h-full z-10 shadow-xl">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
            >
              <LuX />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <LuMenu className="text-xl" />
            </button>
            <h1 className="text-sm font-semibold text-slate-800 truncate">
              {activeWorkspace?.name || "Workspace"}
            </h1>
          </div>

          <div className="flex items-center gap-4">
            <PresenceAvatars />
            <NotificationBell onOpenTask={onOpenTask} />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      <Modal
        isOpen={wsModalOpen}
        onClose={() => setWsModalOpen(false)}
        title="Create Workspace"
      >
        <form onSubmit={handleCreateWorkspace} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Workspace Name
            </label>
            <input
              type="text"
              required
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="e.g. Platform Security Team"
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Description
            </label>
            <textarea
              rows={2}
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder="Optional workspace focus"
              className="input-field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setWsModalOpen(false)}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={creatingWs} className="btn-primary">
              {creatingWs ? "Creating..." : "Create Workspace"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default DashboardLayout;
