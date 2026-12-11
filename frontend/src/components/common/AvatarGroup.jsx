const getInitials = (name = "?") =>
  name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

const AvatarGroup = ({ users = [], maxVisible = 3 }) => {
  const visible = users.slice(0, maxVisible);
  const overflow = users.length - maxVisible;

  return (
    <div className="flex items-center -space-x-2">
      {visible.map((u, idx) =>
        u?.avatarUrl ? (
          <img
            key={u._id || u.id || idx}
            src={u.avatarUrl}
            alt={u.name}
            title={u.name}
            className="w-7 h-7 rounded-full object-cover ring-2 ring-white bg-slate-200"
          />
        ) : (
          <div
            key={u?._id || u?.id || idx}
            title={u?.name || "User"}
            className="w-7 h-7 rounded-full ring-2 ring-white bg-blue-100 text-blue-700 text-[11px] font-semibold flex items-center justify-center"
          >
            {getInitials(u?.name)}
          </div>
        )
      )}
      {overflow > 0 && (
        <div className="w-7 h-7 rounded-full ring-2 ring-white bg-slate-100 text-slate-600 text-[11px] font-semibold flex items-center justify-center">
          +{overflow}
        </div>
      )}
    </div>
  );
};

export default AvatarGroup;
