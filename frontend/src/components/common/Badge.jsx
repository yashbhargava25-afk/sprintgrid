const STATUS_STYLES = {
  Backlog: "bg-slate-100 text-slate-700 border-slate-200",
  "To Do": "bg-violet-50 text-violet-700 border-violet-200",
  "In Progress": "bg-cyan-50 text-cyan-700 border-cyan-200",
  "In Review": "bg-amber-50 text-amber-700 border-amber-200",
  Done: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

const PRIORITY_STYLES = {
  Low: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Medium: "bg-amber-50 text-amber-700 border-amber-200",
  High: "bg-orange-50 text-orange-700 border-orange-200",
  Critical: "bg-rose-50 text-rose-700 border-rose-200",
};

export const StatusBadge = ({ status }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
      STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200"
    }`}
  >
    {status}
  </span>
);

export const PriorityBadge = ({ priority }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${
      PRIORITY_STYLES[priority] || "bg-slate-100 text-slate-700 border-slate-200"
    }`}
  >
    {priority}
  </span>
);
