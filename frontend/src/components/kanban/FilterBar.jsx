import { LuSearch } from "react-icons/lu";

const FilterBar = ({
  search,
  onSearchChange,
  priority,
  onPriorityChange,
  assigneeId,
  onAssigneeChange,
  tag,
  onTagChange,
  overdueOnly,
  onOverdueChange,
  members = [],
  onReset,
}) => {
  return (
    <div className="card p-3.5 flex flex-wrap items-center gap-3">
      <div className="relative flex-1 min-w-[200px]">
        <LuSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search tasks by title, description, or tag..."
          className="input-field pl-9"
        />
      </div>

      <select
        value={priority}
        onChange={(e) => onPriorityChange(e.target.value)}
        className="input-field w-auto min-w-[130px]"
      >
        <option value="">All Priorities</option>
        <option value="Low">Low</option>
        <option value="Medium">Medium</option>
        <option value="High">High</option>
        <option value="Critical">Critical</option>
      </select>

      <select
        value={assigneeId}
        onChange={(e) => onAssigneeChange(e.target.value)}
        className="input-field w-auto min-w-[150px]"
      >
        <option value="">All Assignees</option>
        {members.map((m) => (
          <option key={m.userId?._id} value={m.userId?._id}>
            {m.userId?.name}
          </option>
        ))}
      </select>

      <input
        type="text"
        value={tag}
        onChange={(e) => onTagChange(e.target.value)}
        placeholder="Filter tag..."
        className="input-field w-32"
      />

      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none px-2">
        <input
          type="checkbox"
          checked={overdueOnly}
          onChange={(e) => onOverdueChange(e.target.checked)}
          className="rounded border-slate-300 text-blue-600"
        />
        Overdue only
      </label>

      {(search || priority || assigneeId || tag || overdueOnly) && (
        <button type="button" onClick={onReset} className="btn-secondary text-xs">
          Reset
        </button>
      )}
    </div>
  );
};

export default FilterBar;
