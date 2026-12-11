import { useEffect, useState } from 'react';
import { Head, usePage } from '@inertiajs/react';
import Sidebar from '../components/molecules/Sidebar';
import Topbar from '../components/molecules/Topbar';

export default function AppLayout({ title, breadcrumbs, children }) {
    const { props } = usePage();
    const user = props?.auth?.user;
    const flash = props?.flash;
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [visibleFlash, setVisibleFlash] = useState(null);

    useEffect(() => {
        if (flash?.success) {
            setVisibleFlash({ type: 'success', message: flash.success });
        } else if (flash?.error) {
            setVisibleFlash({ type: 'error', message: flash.error });
        }
    }, [flash?.success, flash?.error]);

    useEffect(() => {
        if (!visibleFlash) return;
        const timer = setTimeout(() => setVisibleFlash(null), 4000);
        return () => clearTimeout(timer);
    }, [visibleFlash]);

    return (
        <div className="bg-[#f5f7f8] dark:bg-[#101c22] text-slate-900 dark:text-slate-100 font-sans transition-colors duration-300 relative overflow-hidden">
            <Head title={title} />

            {/* Watermark */}
            <div className="fixed -bottom-[5%] -right-[5%] text-[15rem] md:text-[20rem] font-black opacity-[0.03] pointer-events-none z-0 text-sky-500 select-none leading-none">
                KARSA
            </div>

            <div className="flex h-screen overflow-hidden relative z-10 w-full">
                {isSidebarOpen && (
                    <div
                        className="fixed inset-0 bg-black/50 z-40 md:hidden transition-opacity"
                        onClick={() => setIsSidebarOpen(false)}
                    ></div>
                )}

                <Sidebar user={user} isSidebarOpen={isSidebarOpen} setIsSidebarOpen={setIsSidebarOpen} />

                <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
                    <Topbar setIsSidebarOpen={setIsSidebarOpen} breadcrumbs={breadcrumbs} />

                    <main className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-50/50 dark:bg-transparent">
                        <div className="max-w-7xl mx-auto pb-8">
                            {user?.role === 'supervisor' && (
                                <div className="mb-5 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200 text-xs font-medium">
                                    <i className="ri-eye-line text-base shrink-0"></i>
                                    <span>
                                        <strong>Mode View-Only (Supervisor):</strong> Anda dapat meninjau seluruh data, namun aksi tambah, ubah, dan hapus dinonaktifkan.
                                    </span>
                                </div>
                            )}

                            {visibleFlash && (
                                <div
                                    className={`mb-6 flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-sm text-sm font-medium ${
                                        visibleFlash.type === 'success'
                                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                            : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <i
                                            className={`text-lg ${
                                                visibleFlash.type === 'success'
                                                    ? 'ri-checkbox-circle-fill'
                                                    : 'ri-error-warning-fill'
                                            }`}
                                        ></i>
                                        <span>{visibleFlash.message}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setVisibleFlash(null)}
                                        className="opacity-70 hover:opacity-100 p-1"
                                    >
                                        <i className="ri-close-line text-lg"></i>
                                    </button>
                                </div>
                            )}

                            {children}
                        </div>
                    </main>
                </div>
            </div>
        </div>
    );
}
