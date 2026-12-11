const Progress = ({ progress = 0, status }) => {
  const barColor =
    status === "Done"
      ? "bg-emerald-500"
      : status === "In Review"
      ? "bg-amber-500"
      : status === "In Progress"
      ? "bg-cyan-500"
      : "bg-blue-500";

  return (
    <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
      <div
        className={`${barColor} h-1.5 rounded-full transition-all duration-300`}
        style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
      />
    </div>
  );
};

export default Progress;
