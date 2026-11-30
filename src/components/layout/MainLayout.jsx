import { Sidebar } from "./Sidebar";

export function MainLayout({ page, setPage, shopName, onLogout, children }) {
  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-800 md:flex-row">
      <Sidebar page={page} setPage={setPage} shopName={shopName} onLogout={onLogout} />
      <main className="flex min-w-0 uppercase flex-1 flex-col p-4 md:p-8">
        {/* flex-1: content jitni jagah le, baaki jagah footer ko neeche dhakel de */}
        <div className="mx-auto w-full max-w-6xl flex-1">{children}</div>

        {/* sirf mobile; desktop par sidebar ke neeche wahi likha hota hai */}
        <footer className="mt-8 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-center text-[10px] leading-tight text-slate-400 md:hidden">
          <p>Developed &amp; Designed By</p>
          <p className="font-bold">OrientSoft Solution Skardu Branch</p>
        </footer>
      </main>
    </div>
  );
}