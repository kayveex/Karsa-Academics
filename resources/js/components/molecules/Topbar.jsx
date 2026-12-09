import { Fragment, useState } from 'react';
import { useForm, Link } from '@inertiajs/react';
import Modal from './Modal';

export default function Topbar({ setIsSidebarOpen, breadcrumbs = [{ label: 'Dashboard Utama' }] }) {
    const { post, processing } = useForm();
    const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);

    const handleConfirmLogout = () => {
        post('/logout', {
            onFinish: () => setIsLogoutModalOpen(false),
        });
    };

    return (
        <>
            <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-4 sm:px-8 shrink-0">
                <div className="flex items-center gap-4">
                    <button
                        className="md:hidden p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                        onClick={() => setIsSidebarOpen(true)}
                    >
                        <i className="ri-menu-line text-xl"></i>
                    </button>

                    <div className="hidden sm:flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 font-medium">
                        <Link href="/dashboard" className="hover:text-sky-500 transition-colors flex items-center gap-1">
                            <i className="ri-home-line text-lg"></i>
                        </Link>
                        {breadcrumbs.map((crumb, index) => {
                            const isLast = index === breadcrumbs.length - 1;
                            return (
                                <Fragment key={crumb.label}>
                                    <i className="ri-arrow-right-s-line text-slate-400"></i>
                                    {crumb.href && !isLast ? (
                                        <Link href={crumb.href} className="hover:text-sky-500 transition-colors">
                                            {crumb.label}
                                        </Link>
                                    ) : (
                                        <span className={isLast ? 'text-slate-900 dark:text-white font-semibold' : ''}>
                                            {crumb.label}
                                        </span>
                                    )}
                                </Fragment>
                            );
                        })}
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg relative transition-colors">
                        <i className="ri-notification-3-line text-xl"></i>
                        <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white dark:border-slate-900"></span>
                    </button>

                    <button className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors">
                        <i className="ri-settings-4-line text-xl" title="Settings"></i>
                    </button>

                    <button
                        type="button"
                        onClick={() => setIsLogoutModalOpen(true)}
                        className="ml-1 p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        title="Log out"
                    >
                        <i className="ri-logout-box-r-line text-xl"></i>
                    </button>
                </div>
            </header>

            <Modal
                isOpen={isLogoutModalOpen}
                onClose={() => !processing && setIsLogoutModalOpen(false)}
                title="Konfirmasi Keluar Akun"
                maxWidth="max-w-md"
            >
                <div className="space-y-4">
                    <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50">
                        <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-400 shrink-0">
                            <i className="ri-logout-box-r-line text-xl"></i>
                        </div>
                        <div className="text-sm">
                            <p className="font-semibold text-slate-800 dark:text-slate-100">
                                Apakah Anda yakin ingin keluar dari akun ini?
                            </p>
                            <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                                Pastikan seluruh perubahan nilai atau data yang belum disimpan sudah Anda simpan terlebih dahulu.
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsLogoutModalOpen(false)}
                            disabled={processing}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                            Batal
                        </button>
                        <button
                            type="button"
                            onClick={handleConfirmLogout}
                            disabled={processing}
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-sm shadow-red-500/20 disabled:opacity-50 transition-colors inline-flex items-center gap-2"
                        >
                            {processing && <i className="ri-loader-4-line animate-spin"></i>}
                            <span>Ya, Keluar</span>
                        </button>
                    </div>
                </div>
            </Modal>
        </>
    );
}
