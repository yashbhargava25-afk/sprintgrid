import AuthImg from "../../assets/Images/Auth_Img.png";

const AuthLayout = ({ children }) => {
  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      <div className="lg:col-span-7 flex flex-col justify-center px-6 sm:px-14 lg:px-20 py-10">
        <div className="flex items-center gap-2.5 mb-8">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold flex items-center justify-center text-sm">
            S
          </div>
          <span className="text-lg font-bold text-slate-900 tracking-tight">
            SprintGrid
          </span>
        </div>
        <div className="max-w-md w-full">{children}</div>
      </div>

      <div className="hidden lg:flex lg:col-span-5 bg-slate-900 text-white flex-col justify-center items-center p-12 relative overflow-hidden">
        <div className="max-w-sm text-center space-y-4 z-10">
          <img
            src={AuthImg}
            alt="SprintGrid workspace preview"
            className="w-72 mx-auto rounded-xl shadow-2xl"
          />
          <h2 className="text-xl font-semibold">
            Real-Time Multi-Tenant Sprint Collaboration
          </h2>
          <p className="text-sm text-slate-300">
            Workspace-isolated RBAC, authenticated Socket.IO boards, SLA alerts,
            and executive Excel reporting.
          </p>
        </div>
      </div>
    </div>
  );
};

export default AuthLayout;
