import { useState } from 'react';
import { router } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Pagination from '../../../components/molecules/Pagination';

const METHOD_BADGE = {
    manual: 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-200 dark:border-sky-800/50',
    excel_switch: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50',
    batch_fill: 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800/50',
};

export default function GradeAuditLogsIndex({ logs, students, filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [inputMethod, setInputMethod] = useState(filters?.input_method || '');
    const [studentId, setStudentId] = useState(filters?.student_id || '');

    const applyFilter = (nextSearch, nextMethod, nextStudent) => {
        router.get(
            '/academic/audit-logs',
            {
                search: nextSearch,
                input_method: nextMethod,
                student_id: nextStudent,
            },
            { preserveState: true, replace: true }
        );
    };

    return (
        <AppLayout
            title="Log Audit Nilai"
            breadcrumbs={[
                { label: 'Akademik & Penilaian' },
                { label: 'Log Audit Nilai' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex items-center gap-4">
                    <div className="p-3 rounded-2xl bg-slate-500/10 text-slate-600 dark:text-slate-300 ring-1 ring-slate-500/20">
                        <i className="ri-history-line text-2xl"></i>
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Log Audit Nilai & Catatan (Immutable)</h1>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                            Jejak audit permanen setiap perubahan nilai kognitif, poin TP, maupun catatan perilaku siswa.
                        </p>
                    </div>
                </div>
            </div>

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter(search, inputMethod, studentId);
                            }}
                            className="flex items-center gap-2 w-full sm:w-64"
                        >
                            <div className="relative flex-1">
                                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari aktor, siswa, atau konteks..."
                                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 outline-none text-slate-900 dark:text-white"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium"
                            >
                                Cari
                            </button>
                        </form>

                        <select
                            value={inputMethod}
                            onChange={(e) => {
                                setInputMethod(e.target.value);
                                applyFilter(search, e.target.value, studentId);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Metode Input</option>
                            <option value="manual">manual</option>
                            <option value="excel_switch">excel_switch</option>
                            <option value="batch_fill">batch_fill</option>
                        </select>

                        <select
                            value={studentId}
                            onChange={(e) => {
                                setStudentId(e.target.value);
                                applyFilter(search, inputMethod, e.target.value);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 max-w-xs"
                        >
                            <option value="">Semua Siswa</option>
                            {students.map((st) => (
                                <option key={st.id} value={st.id}>{st.nis} - {st.full_name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{logs.total}</span> log
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Waktu & Aktor</th>
                                <th className="py-3.5 px-6">Siswa & Konteks</th>
                                <th className="py-3.5 px-6">Field & Perubahan</th>
                                <th className="py-3.5 px-6">Metode</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {logs.data.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-history-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada riwayat perubahan yang tercatat.
                                    </td>
                                </tr>
                            ) : (
                                logs.data.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-4 px-6 align-top">
                                            <div className="font-semibold text-slate-900 dark:text-white">
                                                {item.actor_name}
                                            </div>
                                            <div className="text-xs font-mono text-slate-400 mt-0.5">
                                                {item.created_at ? new Date(item.created_at).toLocaleString('id-ID') : '-'}
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 align-top">
                                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                                                {item.student?.full_name || '-'}{' '}
                                                <span className="font-mono text-xs text-slate-400">({item.student?.nis})</span>
                                            </div>
                                            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                {item.context_snapshot}
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 align-top">
                                            <div className="font-mono text-xs font-bold text-indigo-600 dark:text-indigo-400">
                                                {item.field_changed}
                                            </div>
                                            <div className="text-xs mt-1 flex flex-wrap items-center gap-1.5">
                                                <span className="px-2 py-0.5 rounded bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-300 font-mono">
                                                    {item.old_value ?? 'NULL'}
                                                </span>
                                                <i className="ri-arrow-right-line text-slate-400"></i>
                                                <span className="px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-300 font-mono">
                                                    {item.new_value ?? 'NULL'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 align-top">
                                            <span
                                                className={`inline-flex items-center px-2.5 py-1 rounded-lg font-mono text-xs font-bold border ${
                                                    METHOD_BADGE[item.input_method] || METHOD_BADGE.manual
                                                }`}
                                            >
                                                {item.input_method}
                                            </span>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <Pagination paginator={logs} />
            </div>
        </AppLayout>
    );
}
