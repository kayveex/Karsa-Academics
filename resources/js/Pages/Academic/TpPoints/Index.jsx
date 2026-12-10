import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';

export default function StudentTpPointsIndex({
    tpPoints,
    leaderboard,
    classrooms,
    learningObjectives,
    sessions,
    students,
    filters,
}) {
    const [search, setSearch] = useState(filters?.search || '');
    const [classroomId, setClassroomId] = useState(filters?.classroom_id || '');
    const [learningObjectiveId, setLearningObjectiveId] = useState(filters?.learning_objective_id || '');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const today = new Date().toISOString().slice(0, 10);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        classroom_id: classrooms[0]?.id || '',
        learning_objective_id: learningObjectives[0]?.id || '',
        student_id: '',
        assessment_session_id: '',
        points: '5.00',
        reason: '',
        awarded_at: today,
    });

    // Show students belonging to the selected classroom first, or fallback to all active students
    const classroomStudents = useMemo(() => {
        const cls = classrooms.find((c) => String(c.id) === String(data.classroom_id));
        return cls?.students?.length ? cls.students : students;
    }, [classrooms, students, data.classroom_id]);

    const openCreateModal = () => {
        setEditingItem(null);
        clearErrors();
        const clsId = classroomId || classrooms[0]?.id || '';
        const cls = classrooms.find((c) => String(c.id) === String(clsId));
        const firstStudentId = cls?.students?.[0]?.id || students[0]?.id || '';
        setData({
            classroom_id: clsId,
            learning_objective_id: learningObjectiveId || learningObjectives[0]?.id || '',
            student_id: firstStudentId,
            assessment_session_id: '',
            points: '5.00',
            reason: '',
            awarded_at: today,
        });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            classroom_id: item.classroom_id,
            learning_objective_id: item.learning_objective_id,
            student_id: item.student_id,
            assessment_session_id: item.assessment_session_id || '',
            points: item.points,
            reason: item.reason || '',
            awarded_at: item.awarded_at ? String(item.awarded_at).slice(0, 10) : today,
        });
        setIsFormOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/academic/tp-points/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/academic/tp-points', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const applyFilter = (nextSearch, nextClass, nextTp) => {
        router.get(
            '/academic/tp-points',
            {
                search: nextSearch,
                classroom_id: nextClass,
                learning_objective_id: nextTp,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/academic/tp-points/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    const missingDeps = classrooms.length === 0 || learningObjectives.length === 0 || students.length === 0;

    return (
        <AppLayout
            title="Poin TP Siswa"
            breadcrumbs={[
                { label: 'Akademik & Penilaian' },
                { label: 'Poin TP Siswa' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 ring-1 ring-amber-500/20">
                            <i className="ri-award-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Poin Keaktifan Berbasis TP</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Ledger poin siswa yang terikat ketat pada satu Tujuan Pembelajaran (TP) dan kelas tertentu.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        disabled={missingDeps}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors shrink-0"
                    >
                        <i className="ri-add-line text-lg"></i>
                        <span>Catat Poin TP</span>
                    </button>
                </div>
            </div>

            {/* TP-Scoped Aggregation Leaderboard when both Classroom & TP are filtered */}
            {classroomId && learningObjectiveId && (
                <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 mb-6 shadow-sm">
                    <div className="flex items-center justify-between mb-3">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <i className="ri-bar-chart-grouped-line text-sky-500"></i>
                            <span>Rekap Total Poin per Siswa (Scope TP Terpilih)</span>
                        </h2>
                        <span className="text-xs text-slate-400">{leaderboard.length} siswa</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {leaderboard.map((st) => {
                            const total = Number(st.total_tp_points ?? 0);
                            return (
                                <div
                                    key={st.id}
                                    className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200/80 dark:border-slate-700 flex items-center justify-between gap-2"
                                >
                                    <div className="min-w-0">
                                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                            {st.full_name}
                                        </div>
                                        <div className="text-[11px] font-mono text-slate-400">{st.nis}</div>
                                    </div>
                                    <span
                                        className={`font-mono text-sm font-bold ${
                                            total > 0
                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                : total < 0
                                                    ? 'text-red-500'
                                                    : 'text-slate-400'
                                        }`}
                                    >
                                        {total > 0 ? `+${total}` : total}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter(search, classroomId, learningObjectiveId);
                            }}
                            className="flex items-center gap-2 w-full sm:w-64"
                        >
                            <div className="relative flex-1">
                                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari siswa atau alasan..."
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
                            value={classroomId}
                            onChange={(e) => {
                                setClassroomId(e.target.value);
                                applyFilter(search, e.target.value, learningObjectiveId);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Kelas</option>
                            {classrooms.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                            ))}
                        </select>

                        <select
                            value={learningObjectiveId}
                            onChange={(e) => {
                                setLearningObjectiveId(e.target.value);
                                applyFilter(search, classroomId, e.target.value);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua TP</option>
                            {learningObjectives.map((tp) => (
                                <option key={tp.id} value={tp.id}>
                                    {tp.subject?.code} ({tp.semester || 'ganjil'}) • {tp.code}: {tp.title}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{tpPoints.total}</span> entri
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Tanggal & Siswa</th>
                                <th className="py-3.5 px-6">Kelas & TP</th>
                                <th className="py-3.5 px-6">Poin</th>
                                <th className="py-3.5 px-6">Alasan & Pencatat</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {tpPoints.data.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-award-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada catatan poin TP siswa.
                                    </td>
                                </tr>
                            ) : (
                                tpPoints.data.map((item) => {
                                    const pts = Number(item.points);
                                    return (
                                        <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="py-4 px-6">
                                                <div className="font-semibold text-slate-900 dark:text-white">
                                                    {item.student?.full_name}
                                                </div>
                                                <div className="text-xs font-mono text-slate-400 mt-0.5">
                                                    {item.student?.nis} • {String(item.awarded_at).slice(0, 10)}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6">
                                                <div className="font-semibold text-slate-800 dark:text-slate-200">
                                                    {item.classroom?.name} • {item.learning_objective?.subject?.code}
                                                </div>
                                                <div className="text-xs text-violet-600 dark:text-violet-300 mt-0.5">
                                                    {item.learning_objective?.code}: {item.learning_objective?.title}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6">
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-1 rounded-lg font-mono text-xs font-bold border ${
                                                        pts >= 0
                                                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50'
                                                            : 'bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400 border-red-200 dark:border-red-800/50'
                                                    }`}
                                                >
                                                    {pts > 0 ? `+${item.points}` : item.points}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6">
                                                <div className="text-slate-700 dark:text-slate-300">
                                                    {item.reason || <span className="italic text-slate-400">-</span>}
                                                </div>
                                                <div className="text-xs text-slate-400 mt-0.5">
                                                    Oleh: {item.recorded_by?.full_name || item.recorded_by?.username || '-'}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        className="p-2 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-900/30"
                                                        title="Edit"
                                                    >
                                                        <i className="ri-edit-line text-lg"></i>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingItem(item)}
                                                        className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30"
                                                        title="Hapus"
                                                    >
                                                        <i className="ri-delete-bin-line text-lg"></i>
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                <Pagination paginator={tpPoints} />
            </div>

            {/* Create / Edit Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Poin TP Siswa' : 'Catat Poin TP Siswa'}
                subtitle="Mendukung nilai positif (+5) maupun pengurangan poin (-2)."
                maxWidth="max-w-lg"
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Kelas <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={data.classroom_id}
                                onChange={(e) => setData('classroom_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Kelas --</option>
                                {classrooms.map((c) => (
                                    <option key={c.id} value={c.id}>{c.name}</option>
                                ))}
                            </select>
                            {errors.classroom_id && <p className="text-xs text-red-500 mt-1">{errors.classroom_id}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Siswa <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={data.student_id}
                                onChange={(e) => setData('student_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Siswa --</option>
                                {classroomStudents.map((s) => (
                                    <option key={s.id} value={s.id}>{s.nis} - {s.full_name}</option>
                                ))}
                            </select>
                            {errors.student_id && <p className="text-xs text-red-500 mt-1">{errors.student_id}</p>}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Tujuan Pembelajaran (TP) <span className="text-red-500">*</span>
                        </label>
                        <select
                            value={data.learning_objective_id}
                            onChange={(e) => setData('learning_objective_id', e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            required
                        >
                            <option value="">-- Pilih TP --</option>
                            {learningObjectives.map((tp) => (
                                <option key={tp.id} value={tp.id}>
                                    [{tp.subject?.code} • Kls {tp.grade_level}] {tp.code}: {tp.title}
                                </option>
                            ))}
                        </select>
                        {errors.learning_objective_id && <p className="text-xs text-red-500 mt-1">{errors.learning_objective_id}</p>}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Jumlah Poin <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="number"
                                step="0.01"
                                value={data.points}
                                onChange={(e) => setData('points', e.target.value)}
                                placeholder="5.00 atau -2.00"
                                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            />
                            {errors.points && <p className="text-xs text-red-500 mt-1">{errors.points}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Tanggal Pemberian <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={data.awarded_at}
                                onChange={(e) => setData('awarded_at', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            />
                            {errors.awarded_at && <p className="text-xs text-red-500 mt-1">{errors.awarded_at}</p>}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Sesi Terkait <span className="text-xs font-normal text-slate-400">(Opsional)</span>
                        </label>
                        <select
                            value={data.assessment_session_id}
                            onChange={(e) => setData('assessment_session_id', e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        >
                            <option value="">-- Tidak terikat sesi --</option>
                            {sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.classroom?.name} • {s.subject?.code} • {s.assessment_type} ({String(s.assessed_at).slice(0, 10)})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Alasan / Keterangan <span className="text-xs font-normal text-slate-400">(Opsional)</span>
                        </label>
                        <input
                            type="text"
                            value={data.reason}
                            onChange={(e) => setData('reason', e.target.value)}
                            placeholder="Contoh: Keaktifan diskusi dekomposisi"
                            maxLength={255}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        />
                        {errors.reason && <p className="text-xs text-red-500 mt-1">{errors.reason}</p>}
                    </div>

                    <div className="flex justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsFormOpen(false)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white disabled:opacity-50"
                        >
                            {editingItem ? 'Simpan Perubahan' : 'Simpan Poin'}
                        </button>
                    </div>
                </form>
            </Modal>

            <DeleteConfirmModal
                isOpen={Boolean(deletingItem)}
                onClose={() => setDeletingItem(null)}
                onConfirm={handleDelete}
                processing={isDeleting}
                itemName={deletingItem ? `${deletingItem.student?.full_name} (${deletingItem.points} poin)` : ''}
            />
        </AppLayout>
    );
}
