import { useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import DashboardLayout from "../../components/layout/DashboardLayout";
import { WorkspaceContext } from "../../context/contexts";
import { workspaceService } from "../../services/workspace.service";

const AuditLogPage = () => {
  const { activeWorkspaceId } = useContext(WorkspaceContext);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    let active = true;
    const loadLogs = async () => {
      try {
        const res = await workspaceService.getAuditLogs(activeWorkspaceId, {
          limit: 50,
        });
        if (active) setLogs(res.logs || []);
      } catch {
        if (active) toast.error("Failed to load audit feed");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadLogs();
    return () => {
      active = false;
    };
  }, [activeWorkspaceId]);

  return (
    <DashboardLayout>
      <div className="card space-y-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Workspace Activity & Security Audit Feed
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Immutable log of task transitions, assignments, role updates, and
            report exports.
          </p>
        </div>

        {loading ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            Loading audit trail...
          </p>
        ) : logs.length === 0 ? (
          <p className="text-sm text-slate-500 py-8 text-center">
            No activity recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {logs.map((log) => (
              <div
                key={log._id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {log.action}
                    </span>
                    <span className="text-sm font-medium text-slate-900">
                      {log.summary}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Actor: {log.actorName} ({log.actorEmail || "system"})
                    {log.requestId ? ` • Req ${log.requestId.slice(0, 8)}` : ""}
                  </p>
                </div>
                <span className="text-xs text-slate-400 shrink-0">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default AuditLogPage;
