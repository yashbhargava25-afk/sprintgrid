import { useSocket } from "../../hooks/useSocket";
import AvatarGroup from "../common/AvatarGroup";

const PresenceAvatars = () => {
  const { connected, onlineUsers } = useSocket();

  return (
    <div className="flex items-center gap-2.5">
      <span
        className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border ${
          connected
            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
            : "bg-slate-100 text-slate-500 border-slate-200"
        }`}
      >
        <span
          className={`w-1.5 h-1.5 rounded-full ${
            connected ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
          }`}
        />
        {onlineUsers.length} online
      </span>
      {onlineUsers.length > 0 && (
        <AvatarGroup users={onlineUsers} maxVisible={4} />
      )}
    </div>
  );
};

export default PresenceAvatars;
