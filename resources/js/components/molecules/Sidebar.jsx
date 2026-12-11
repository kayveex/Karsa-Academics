import { useEffect, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';

const MASTER_PRIORITY_ONE_ITEMS = [
    { label: 'Tahun Ajaran', href: '/master/academic-years', icon: 'ri-calendar-2-line' },
    { label: 'Mata Pelajaran', href: '/master/subjects', icon: 'ri-book-open-line' },
    { label: 'Data Siswa', href: '/master/students', icon: 'ri-user-3-line' },
    { label: 'Data Guru', href: '/master/teachers', icon: 'ri-user-star-line' },
];

const MASTER_PRIORITY_TWO_ITEMS = [
    { label: 'Data Kelas', href: '/master/classrooms', icon: 'ri-building-2-line' },
    { label: 'Tujuan Pembelajaran', href: '/master/learning-objectives', icon: 'ri-focus-2-line' },
    { label: 'Kategori Penilaian', href: '/master/assessment-categories', icon: 'ri-price-tag-3-line' },
];

const MASTER_SYSTEM_ITEMS = [
    { label: 'Manajemen Akun', href: '/master/users', icon: 'ri-shield-user-line' },
];

const ACADEMIC_TRANSACTION_ITEMS = [
    { label: 'Sesi & Komponen', href: '/academic/sessions', icon: 'ri-calendar-check-line' },
    { label: 'Input Nilai Kognitif', href: '/academic/grades', icon: 'ri-edit-box-line' },
    { label: 'Daftar Nilai Siswa', href: '/academic/grade-list', icon: 'ri-table-line' },
    { label: 'Poin TP Siswa', href: '/academic/tp-points', icon: 'ri-award-line' },
    { label: 'Catatan Perilaku', href: '/academic/behavior-notes', icon: 'ri-chat-check-line' },
];

const ACADEMIC_LOG_ITEMS = [
    { label: 'Log Audit Nilai', href: '/academic/audit-logs', icon: 'ri-history-line' },
];

export default function Sidebar({ user, isSidebarOpen, setIsSidebarOpen }) {
    const { url, props } = usePage();
    const activeUser = user || props?.auth?.user;
    const role = activeUser?.role || 'teacher';
    const isTeacher = role === 'teacher';
    const isSupervisor = role === 'supervisor';
    const isMasterRoute = url.startsWith('/master');
    const isAcademicRoute = url.startsWith('/academic');

    const [isMasterOpen, setIsMasterOpen] = useState(isMasterRoute);
    const [isAcademicOpen, setIsAcademicOpen] = useState(isAcademicRoute);

    useEffect(() => {
        if (isMasterRoute) setIsMasterOpen(true);
        if (isAcademicRoute) setIsAcademicOpen(true);
    }, [isMasterRoute, isAcademicRoute]);

    const isActive = (path) => url === path || url.startsWith(`${path}?`) || url.startsWith(`${path}/`);

    const renderSubItems = (items) =>
        items.map((item) => {
            const active = isActive(item.href);
            return (
                <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsSidebarOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                        active
                            ? 'bg-sky-500 text-white font-semibold shadow-sm shadow-sky-500/25'
                            : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white font-medium'
                    }`}
                >
                    <i className={`${item.icon} text-base`}></i>
                    <span className="truncate">{item.label}</span>
                </Link>
            );
        });

    return (
        <aside className={`fixed md:relative inset-y-0 left-0 z-50 w-64 bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col transform ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 transition-transform duration-300 ease-in-out`}>
            <div className="p-6 flex items-center justify-between">
                <Link href="/dashboard" className="flex items-center gap-3">
                    <div className="bg-sky-500 p-1.5 rounded-lg flex items-center justify-center shadow-sm shadow-sky-500/30">
                        <i className="ri-graduation-cap-line text-white text-xl"></i>
                    </div>
                    <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">Karsa Academics</h1>
                </Link>
                <button
                    className="md:hidden text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg p-1 transition-colors"
                    onClick={() => setIsSidebarOpen(false)}
                >
                    <i className="ri-close-line text-2xl"></i>
                </button>
            </div>

            <nav className="flex-1 px-3 space-y-5 overflow-y-auto pb-4">
                {/* Menu Utama */}
                <div className="space-y-1">
                    <div className="pb-1.5 px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                        Menu Utama
                    </div>
                    <Link
                        href="/dashboard"
                        onClick={() => setIsSidebarOpen(false)}
                        className={
                            isActive('/dashboard')
                                ? 'flex items-center gap-3 px-3 py-2.5 rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400 border-l-4 border-sky-500 font-semibold transition-colors'
                                : 'flex items-center gap-3 px-3 py-2.5 rounded-lg text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors font-medium'
                        }
                    >
                        <i className="ri-home-9-line text-xl"></i>
                        <span>Dashboard</span>
                    </Link>
                </div>

                {/* Data Induk (Master Data) - Hidden for teacher */}
                {!isTeacher && (
                    <div className="space-y-1">
                        <div className="pb-1.5 px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                            Data Induk
                        </div>

                        <button
                            type="button"
                            onClick={() => setIsMasterOpen((prev) => !prev)}
                            className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-colors font-medium ${
                                isMasterRoute
                                    ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 font-semibold'
                                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            <span className="flex items-center gap-3">
                                <i className="ri-database-2-line text-xl"></i>
                                <span>Master Data</span>
                            </span>
                            <i className={`ri-arrow-down-s-line text-lg transition-transform duration-200 ${isMasterOpen ? 'rotate-180' : ''}`}></i>
                        </button>

                        {isMasterOpen && (
                            <div className="ml-4 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1 pt-1">
                                <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-sky-600/80 dark:text-sky-400/80">
                                    Prioritas 1 • Dasar
                                </div>
                                {renderSubItems(MASTER_PRIORITY_ONE_ITEMS)}

                                <div className="px-2.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-indigo-600/80 dark:text-indigo-400/80">
                                    Prioritas 2 • Lanjutan
                                </div>
                                {renderSubItems(MASTER_PRIORITY_TWO_ITEMS)}

                                <div className="px-2.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                    Akses Sistem
                                </div>
                                {renderSubItems(MASTER_SYSTEM_ITEMS)}
                            </div>
                        )}
                    </div>
                )}

                {/* Akademik & Penilaian (Prioritas Lainnya) */}
                <div className="space-y-1">
                    <div className="pb-1.5 px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                        Akademik & Penilaian
                    </div>

                    <button
                        type="button"
                        onClick={() => setIsAcademicOpen((prev) => !prev)}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-colors font-medium ${
                            isAcademicRoute
                                ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 font-semibold'
                                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                    >
                        <span className="flex items-center gap-3">
                            <i className="ri-file-list-3-line text-xl"></i>
                            <span>{isTeacher ? 'Penilaian' : 'Penilaian & Log'}</span>
                        </span>
                        <i className={`ri-arrow-down-s-line text-lg transition-transform duration-200 ${isAcademicOpen ? 'rotate-180' : ''}`}></i>
                    </button>

                    {isAcademicOpen && (
                        <div className="ml-4 pl-3 border-l border-slate-200 dark:border-slate-800 space-y-1 pt-1">
                            <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-600/80 dark:text-emerald-400/80">
                                {isTeacher ? 'Menu Penilaian' : 'Prioritas 3 • Transaksi'}
                            </div>
                            {renderSubItems(ACADEMIC_TRANSACTION_ITEMS)}

                            {!isTeacher && (
                                <>
                                    <div className="px-2.5 pt-2.5 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                        Riwayat & Audit
                                    </div>
                                    {renderSubItems(ACADEMIC_LOG_ITEMS)}
                                </>
                            )}
                        </div>
                    )}
                </div>
            </nav>

            <div className="p-4 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-3 p-2">
                    <div className="w-10 h-10 rounded-full bg-linear-to-tr from-sky-500 to-indigo-500 flex items-center justify-center text-white font-bold shadow-md overflow-hidden shrink-0">
                        {activeUser?.username ? activeUser.username.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate text-slate-900 dark:text-white">
                            {activeUser?.full_name || activeUser?.username || 'User'}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate capitalize">
                            {activeUser?.role || 'Teacher'}
                            {isSupervisor && ' • View-Only'}
                        </p>
                    </div>
                </div>
            </div>
        </aside>
    );
}
