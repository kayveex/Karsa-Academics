import { useMemo, useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';

const TAG_BADGE = {
    POSITIF: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800/50',
    NETRAL: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    PERLU_PEMBINAAN: 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800/50',
};

export default function BehaviorNotesIndex({ notes, sessions, students, behaviorTags, filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [sessionId, setSessionId] = useState(filters?.session_id || '');
    const [behaviorTag, setBehaviorTag] = useState(filters?.behavior_tag || '');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        assessment_session_id: sessionId || sessions[0]?.id || '',
        student_id: '',
        behavior_tag: 'NETRAL',
        behavior_note: '',
    });

    const availableStudents = useMemo(() => {
        const sObj = sessions.find((s) => String(s.id) === String(data.assessment_session_id));
        return sObj?.classroom?.students?.length ? sObj.classroom.students : students;
    }, [sessions, students, data.assessment_session_id]);

    const openCreateModal = () => {
        setEditingItem(null);
        clearErrors();
        const targetSessionId = sessionId || sessions[0]?.id || '';
        const sObj = sessions.find((s) => String(s.id) === String(targetSessionId));
        const firstStudentId = sObj?.classroom?.students?.[0]?.id || students[0]?.id || '';
        setData({
            assessment_session_id: targetSessionId,
            student_id: firstStudentId,
            behavior_tag: 'NETRAL',
            behavior_note: '',
        });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            assessment_session_id: item.assessment_session_id,
            student_id: item.student_id,
            behavior_tag: item.behavior_tag,
            behavior_note: item.behavior_note,
        });
        setIsFormOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/academic/behavior-notes/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/academic/behavior-notes', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const applyFilter = (nextSearch, nextSession, nextTag) => {
        router.get(
            '/academic/behavior-notes',
            {
                search: nextSearch,
                session_id: nextSession,
                behavior_tag: nextTag,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/academic/behavior-notes/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    return (
        <AppLayout
            title="Catatan Perilaku Siswa"
            breadcrumbs={[
                { label: 'Akademik & Penilaian' },
                { label: 'Catatan Perilaku' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500 ring-1 ring-rose-500/20">
                            <i className="ri-chat-check-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Catatan Perilaku Siswa (CATATAN)</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Observasi sikap & perilaku siswa pada sesi pembelajaran berkategori CATATAN.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        disabled={sessions.length === 0 || students.length === 0}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors shrink-0"
                    >
                        <i className="ri-add-line text-lg"></i>
                        <span>Tambah Catatan</span>
                    </button>
                </div>
            </div>

            {sessions.length === 0 && (
                <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-2.5">
                    <i className="ri-alert-line text-lg"></i>
                    <span>
                        Belum ada sesi berkategori CATATAN.{' '}
                        <Link href="/academic/sessions" className="underline font-semibold">
                            Buat Sesi CATATAN terlebih dahulu
                        </Link>
                        .
                    </span>
                </div>
            )}

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                applyFilter(search, sessionId, behaviorTag);
                            }}
                            className="flex items-center gap-2 w-full sm:w-64"
                        >
                            <div className="relative flex-1">
                                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari siswa atau isi catatan..."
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
                            value={sessionId}
                            onChange={(e) => {
                                setSessionId(e.target.value);
                                applyFilter(search, e.target.value, behaviorTag);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 max-w-xs"
                        >
                            <option value="">Semua Sesi CATATAN</option>
                            {sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.classroom?.name} • {s.subject?.code} ({String(s.assessed_at).slice(0, 10)})
                                </option>
                            ))}
                        </select>

                        <select
                            value={behaviorTag}
                            onChange={(e) => {
                                setBehaviorTag(e.target.value);
                                applyFilter(search, sessionId, e.target.value);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Tag Perilaku</option>
                            {behaviorTags.map((tag) => (
                                <option key={tag} value={tag}>{tag}</option>
                            ))}
                        </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{notes.total}</span> catatan
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Siswa</th>
                                <th className="py-3.5 px-6">Sesi Kelas & Mapel</th>
                                <th className="py-3.5 px-6">Tag</th>
                                <th className="py-3.5 px-6">Catatan Observasi</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {notes.data.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-chat-check-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada catatan perilaku siswa.
                                    </td>
                                </tr>
                            ) : (
                                notes.data.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-4 px-6 align-top">
                                            <div className="font-semibold text-slate-900 dark:text-white">
                                                {item.student?.full_name}
                                            </div>
                                            <div className="text-xs font-mono text-slate-400 mt-0.5">
                                                {item.student?.nis}
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 align-top">
                                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                                                {item.assessment_session?.classroom?.name} • {item.assessment_session?.subject?.name}
                                            </div>
                                            <div className="text-xs text-slate-400 mt-0.5">
                                                {item.assessment_session?.assessed_at
                                                    ? String(item.assessment_session.assessed_at).slice(0, 10)
                                                    : '-'}
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 align-top">
                                            <span
                                                className={`inline-flex items-center px-2.5 py-1 rounded-lg font-mono text-xs font-bold border ${
                                                    TAG_BADGE[item.behavior_tag] || TAG_BADGE.NETRAL
                                                }`}
                                            >
                                                {item.behavior_tag}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 max-w-md">
                                            <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line">
                                                {item.behavior_note}
                                            </p>
                                            <div className="text-xs text-slate-400 mt-1">
                                                Dicatat oleh: {item.recorded_by?.full_name || item.recorded_by?.username || '-'}
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 align-top text-right">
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
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <Pagination paginator={notes} />
            </div>

            {/* Create / Edit Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Catatan Perilaku' : 'Tambah Catatan Perilaku'}
                subtitle="Maksimal 1 catatan observasi per siswa untuk setiap sesi CATATAN."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Sesi Observasi (CATATAN) <span className="text-red-500">*</span>
                        </label>
                        <select
                            value={data.assessment_session_id}
                            onChange={(e) => setData('assessment_session_id', e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            required
                        >
                            <option value="">-- Pilih Sesi CATATAN --</option>
                            {sessions.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.classroom?.name} • {s.subject?.code} - {s.subject?.name} ({String(s.assessed_at).slice(0, 10)})
                                </option>
                            ))}
                        </select>
                        {errors.assessment_session_id && <p className="text-xs text-red-500 mt-1">{errors.assessment_session_id}</p>}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                                {availableStudents.map((st) => (
                                    <option key={st.id} value={st.id}>{st.nis} - {st.full_name}</option>
                                ))}
                            </select>
                            {errors.student_id && <p className="text-xs text-red-500 mt-1">{errors.student_id}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Tag Perilaku <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={data.behavior_tag}
                                onChange={(e) => setData('behavior_tag', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                {behaviorTags.map((tag) => (
                                    <option key={tag} value={tag}>{tag}</option>
                                ))}
                            </select>
                            {errors.behavior_tag && <p className="text-xs text-red-500 mt-1">{errors.behavior_tag}</p>}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Isi Catatan Observasi <span className="text-red-500">*</span>
                        </label>
                        <textarea
                            rows={4}
                            value={data.behavior_note}
                            onChange={(e) => setData('behavior_note', e.target.value)}
                            placeholder="Tuliskan observasi sikap, keaktifan, atau tindak lanjut pembinaan siswa..."
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            required
                        />
                        {errors.behavior_note && <p className="text-xs text-red-500 mt-1">{errors.behavior_note}</p>}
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
                            {editingItem ? 'Simpan Perubahan' : 'Simpan Catatan'}
                        </button>
                    </div>
                </form>
            </Modal>

            <DeleteConfirmModal
                isOpen={Boolean(deletingItem)}
                onClose={() => setDeletingItem(null)}
                onConfirm={handleDelete}
                processing={isDeleting}
                itemName={deletingItem ? `catatan ${deletingItem.student?.full_name}` : ''}
            />
        </AppLayout>
    );
}
