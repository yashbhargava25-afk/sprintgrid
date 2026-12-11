import { useContext, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { LuDownload, LuFileSpreadsheet } from "react-icons/lu";
import DashboardLayout from "../../components/layout/DashboardLayout";
import {
  VelocityBurndownChart,
  TeamCompletionChart,
  PriorityDistributionChart,
  StatusDonutChart,
} from "../../components/charts/AnalyticsCharts";
import { WorkspaceContext } from "../../context/contexts";
import { reportService } from "../../services/report.service";
import { usePermissions } from "../../hooks/usePermissions";
import { PriorityBadge, StatusBadge } from "../../components/common/Badge";

const ExecutiveDashboardPage = () => {
  const { activeWorkspaceId, activeWorkspace, projects } =
    useContext(WorkspaceContext);
  const { canExportReports } = usePermissions();

  const [projectId, setProjectId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!activeWorkspaceId) return;
    let active = true;
    const loadAnalytics = async () => {
      try {
        const data = await reportService.getAnalytics(
          activeWorkspaceId,
          projectId ? { projectId } : {}
        );
        if (active) setAnalytics(data);
      } catch {
        if (active) toast.error("Failed to load analytics");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadAnalytics();
    return () => {
      active = false;
    };
  }, [activeWorkspaceId, projectId]);

  const handleExport = async (format) => {
    try {
      const params = { format };
      if (projectId) params.projectId = projectId;
      if (fromDate) params.from = fromDate;
      if (toDate) params.to = toDate;

      const blob = await reportService.exportFile(activeWorkspaceId, params);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const link = document.createElement("a");
      link.href = url;
      link.download = `${activeWorkspace?.slug || "workspace"}-report.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(`Exported ${format.toUpperCase()} report`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Export failed");
    }
  };

  const kpis = analytics?.kpis || {};

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="card flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Executive Analytics & Reporting
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Sprint velocity, completion rates, overdue bottlenecks, and
              multi-sheet Excel exports.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Project
              </label>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="input-field py-1.5 text-xs w-40"
              >
                <option value="">All Projects</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.key} — {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Due From
              </label>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="input-field py-1.5 text-xs w-36"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                Due To
              </label>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="input-field py-1.5 text-xs w-36"
              />
            </div>

            {canExportReports && (
              <>
                <button
                  type="button"
                  onClick={() => handleExport("xlsx")}
                  className="btn-primary py-2 text-xs"
                >
                  <LuFileSpreadsheet /> Export Excel (.xlsx)
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("csv")}
                  className="btn-secondary py-2 text-xs"
                >
                  <LuDownload /> CSV
                </button>
              </>
            )}
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card">
            <p className="text-xs font-medium text-slate-500">Total Tasks</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {kpis.totalTasks ?? 0}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {kpis.completedTasks ?? 0} completed
            </p>
          </div>
          <div className="card">
            <p className="text-xs font-medium text-slate-500">Completion Rate</p>
            <p className="text-2xl font-bold text-emerald-600 mt-1">
              {kpis.completionRate ?? 0}%
            </p>
            <p className="text-xs text-slate-500 mt-1">Across workspace</p>
          </div>
          <div className="card">
            <p className="text-xs font-medium text-slate-500">Story Points</p>
            <p className="text-2xl font-bold text-blue-600 mt-1">
              {kpis.completedStoryPoints ?? 0} / {kpis.totalStoryPoints ?? 0}
            </p>
            <p className="text-xs text-slate-500 mt-1">Delivered vs planned</p>
          </div>
          <div className="card">
            <p className="text-xs font-medium text-slate-500">
              Overdue Bottlenecks
            </p>
            <p className="text-2xl font-bold text-rose-600 mt-1">
              {kpis.overdueTasks ?? 0}
            </p>
            <p className="text-xs text-slate-500 mt-1">Open past due date</p>
          </div>
        </div>

        {loading && !analytics ? (
          <div className="card py-12 text-center text-sm text-slate-500">
            Computing workspace metrics...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <VelocityBurndownChart data={analytics?.velocitySeries || []} />
              <TeamCompletionChart data={analytics?.teamWorkload || []} />
              <StatusDonutChart data={analytics?.statusDistribution || []} />
              <PriorityDistributionChart
                data={analytics?.priorityDistribution || []}
              />
            </div>

            <div className="card">
              <h3 className="text-sm font-semibold text-slate-900 mb-3">
                Overdue Bottlenecks
              </h3>
              {(analytics?.overdueBottlenecks || []).length === 0 ? (
                <p className="text-xs text-slate-500 py-4">
                  No overdue tasks right now.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {analytics.overdueBottlenecks.map((task) => (
                    <div
                      key={task._id}
                      className="py-2.5 flex items-center justify-between gap-4 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-slate-500">
                          {task.assigneeId?.name || "Unassigned"} • Due{" "}
                          {new Date(task.dueDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <PriorityBadge priority={task.priority} />
                        <StatusBadge status={task.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default ExecutiveDashboardPage;
