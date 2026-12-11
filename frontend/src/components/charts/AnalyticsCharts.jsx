import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const STATUS_COLORS = ["#94a3b8", "#8b5cf6", "#06b6d4", "#f59e0b", "#10b981"];
const PRIORITY_COLORS = {
  Low: "#10b981",
  Medium: "#f59e0b",
  High: "#f97316",
  Critical: "#ef4444",
};

export const VelocityBurndownChart = ({ data = [] }) => (
  <div className="card">
    <h3 className="text-sm font-semibold text-slate-900 mb-4">
      14-Day Sprint Velocity & Remaining Points
    </h3>
    <ResponsiveContainer width="100%" height={280}>
      <AreaChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
        <Tooltip />
        <Legend />
        <Area
          type="monotone"
          dataKey="remainingPoints"
          name="Remaining Points"
          stroke="#2563eb"
          fill="#dbeafe"
        />
        <Area
          type="monotone"
          dataKey="completedPoints"
          name="Completed Points"
          stroke="#10b981"
          fill="#d1fae5"
        />
      </AreaChart>
    </ResponsiveContainer>
  </div>
);

export const TeamCompletionChart = ({ data = [] }) => (
  <div className="card">
    <h3 className="text-sm font-semibold text-slate-900 mb-4">
      Team Workload & Completion
    </h3>
    <ResponsiveContainer width="100%" height={280}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b" }} />
        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
        <Tooltip />
        <Legend />
        <Bar dataKey="done" name="Done" fill="#10b981" radius={[4, 4, 0, 0]} />
        <Bar
          dataKey="inProgress"
          name="Active"
          fill="#06b6d4"
          radius={[4, 4, 0, 0]}
        />
        <Bar
          dataKey="overdue"
          name="Overdue"
          fill="#ef4444"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export const PriorityDistributionChart = ({ data = [] }) => (
  <div className="card">
    <h3 className="text-sm font-semibold text-slate-900 mb-4">
      Priority Breakdown
    </h3>
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
        <XAxis dataKey="priority" tick={{ fontSize: 11, fill: "#64748b" }} />
        <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
        <Tooltip />
        <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]}>
          {data.map((entry) => (
            <Cell
              key={entry.priority}
              fill={PRIORITY_COLORS[entry.priority] || "#2563eb"}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>
);

export const StatusDonutChart = ({ data = [] }) => (
  <div className="card">
    <h3 className="text-sm font-semibold text-slate-900 mb-4">
      Workflow Status Distribution
    </h3>
    <ResponsiveContainer width="100%" height={260}>
      <PieChart>
        <Pie
          data={data}
          dataKey="count"
          nameKey="status"
          cx="50%"
          cy="50%"
          innerRadius={65}
          outerRadius={95}
        >
          {data.map((entry, idx) => (
            <Cell
              key={entry.status}
              fill={STATUS_COLORS[idx % STATUS_COLORS.length]}
            />
          ))}
        </Pie>
        <Tooltip />
        <Legend />
      </PieChart>
    </ResponsiveContainer>
  </div>
);
