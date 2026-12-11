import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';
import SearchBar from '../../../components/molecules/SearchBar';

export default function TeachersIndex({ teachers, users, classrooms = [], subjects = [], filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [userSearch, setUserSearch] = useState('');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Teaching Assignments modal state
    const [assigningTeacher, setAssigningTeacher] = useState(null);
    const [activeSubjectId, setActiveSubjectId] = useState('');
    const [assignmentPairs, setAssignmentPairs] = useState([]);
    const [isSavingAssignments, setIsSavingAssignments] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        user_id: '',
        teacher_code: '',
        full_name: '',
    });

    const openCreateModal = () => {
        setEditingItem(null);
        setUserSearch('');
        clearErrors();
        reset();
        setData({ user_id: '', teacher_code: '', full_name: '' });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        setUserSearch('');
        clearErrors();
        setData({
            user_id: item.user_id || '',
            teacher_code: item.teacher_code || '',
            full_name: item.full_name,
        });
        setIsFormOpen(true);
    };

    const filteredUsers = useMemo(() => {
        const q = userSearch.trim().toLowerCase();
        if (!q) return users;
        return users.filter(
            (u) =>
                u.username.toLowerCase().includes(q) ||
                (u.full_name || '').toLowerCase().includes(q) ||
                u.email.toLowerCase().includes(q) ||
                u.role.toLowerCase().includes(q)
        );
    }, [users, userSearch]);

    const selectedUserObj = useMemo(
        () => users.find((u) => String(u.id) === String(data.user_id)) || null,
        [users, data.user_id]
    );

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/master/teachers/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/master/teachers', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const applySearch = (nextSearch) => {
        router.get('/master/teachers', { search: nextSearch }, { preserveState: true, replace: true });
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/master/teachers/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    const openAssignmentModal = (teacher) => {
        setAssigningTeacher(teacher);
        const existing = (teacher.assignments || []).map(
            (a) => `${a.classroom_id}:${a.subject_id}`
        );
        setAssignmentPairs(existing);
        setActiveSubjectId(subjects[0]?.id ? String(subjects[0].id) : '');
    };

    const toggleAssignmentPair = (clsId, subjId) => {
        const key = `${clsId}:${subjId}`;
        setAssignmentPairs((prev) =>
            prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
        );
    };

    const selectAllClassroomsForSubject = (subjId) => {
        if (!subjId) return;
        setAssignmentPairs((prev) => {
            const next = new Set(prev);
            classrooms.forEach((c) => next.add(`${c.id}:${subjId}`));
            return Array.from(next);
        });
    };

    const clearClassroomsForSubject = (subjId) => {
        if (!subjId) return;
        setAssignmentPairs((prev) => prev.filter((k) => !k.endsWith(`:${subjId}`)));
    };

    const handleSaveAssignments = () => {
        if (!assigningTeacher) return;
        setIsSavingAssignments(true);
        const payload = assignmentPairs.map((pair) => {
            const [classroom_id, subject_id] = pair.split(':');
            return {
                classroom_id: Number(classroom_id),
                subject_id: Number(subject_id),
            };
        });
        router.put(
            `/master/teachers/${assigningTeacher.id}/assignments`,
            { assignments: payload },
            {
                onSuccess: () => setAssigningTeacher(null),
                onFinish: () => setIsSavingAssignments(false),
            }
        );
    };

    const groupTeacherAssignments = (assignments = []) => {
        const grouped = {};
        assignments.forEach((a) => {
            const subjCode = a.subject?.code || `Mapel #${a.subject_id}`;
            if (!grouped[subjCode]) grouped[subjCode] = [];
            if (a.classroom?.name) grouped[subjCode].push(a.classroom.name);
        });
        return Object.entries(grouped);
    };

    return (
        <AppLayout
            title="Data Guru"
            breadcrumbs={[
                { label: 'Master Data' },
                { label: 'Data Guru' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 ring-1 ring-amber-500/20">
                            <i className="ri-user-star-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Master Data Guru</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Kelola daftar pengajar, kode guru, dan tautan akun login pengguna (opsional).
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors shrink-0"
                    >
                        <i className="ri-add-line text-lg"></i>
                        <span>Tambah Guru</span>
                    </button>
                </div>
            </div>

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <SearchBar
                        value={search}
                        onChange={setSearch}
                        syncedValue={filters?.search || ''}
                        onSearch={applySearch}
                        placeholder="Cari kode, nama guru, atau akun..."
                    />

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{teachers.total}</span> guru
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Kode Guru</th>
                                <th className="py-3.5 px-6">Nama Lengkap</th>
                                <th className="py-3.5 px-6">Akun Login Terhubung</th>
                                <th className="py-3.5 px-6">Penugasan Mengajar</th>
                                <th className="py-3.5 px-6">Sesi</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {teachers.data.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-user-voice-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada data guru.
                                    </td>
                                </tr>
                            ) : (
                                teachers.data.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-4 px-6">
                                            {item.teacher_code ? (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-lg font-mono text-xs font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200/70 dark:border-amber-800/50">
                                                    {item.teacher_code}
                                                </span>
                                            ) : (
                                                <span className="text-xs text-slate-400 italic">-</span>
                                            )}
                                        </td>
                                        <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white">
                                            {item.full_name}
                                        </td>
                                        <td className="py-4 px-6">
                                            {item.user ? (
                                                <div className="flex items-center gap-2">
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200/60 dark:border-sky-800/50">
                                                        <i className="ri-link"></i>
                                                        {item.user.username}
                                                    </span>
                                                    <span className="text-xs text-slate-400">{item.user.email}</span>
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-400">Belum terhubung</span>
                                            )}
                                        </td>
                                        <td className="py-4 px-6">
                                            {(() => {
                                                const grouped = groupTeacherAssignments(item.assignments);
                                                if (grouped.length === 0) {
                                                    return (
                                                        <span className="text-xs text-slate-400 italic">
                                                            Belum diatur
                                                        </span>
                                                    );
                                                }
                                                return (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {grouped.map(([subjCode, clsNames]) => (
                                                            <span
                                                                key={subjCode}
                                                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50"
                                                            >
                                                                <span className="font-mono font-bold">{subjCode}:</span>
                                                                <span>{clsNames.join(', ')}</span>
                                                            </span>
                                                        ))}
                                                    </div>
                                                );
                                            })()}
                                        </td>
                                        <td className="py-4 px-6 text-xs text-slate-500 dark:text-slate-400">
                                            {item.assessment_sessions_count} sesi
                                        </td>
                                        <td className="py-4 px-6 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => openAssignmentModal(item)}
                                                    className="p-2 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 transition-colors"
                                                    title="Atur Penugasan Mengajar (Kelas & Mapel)"
                                                >
                                                    <i className="ri-book-open-line text-lg"></i>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(item)}
                                                    className="p-2 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-900/30 transition-colors"
                                                    title="Edit"
                                                >
                                                    <i className="ri-edit-line text-lg"></i>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeletingItem(item)}
                                                    className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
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

                <Pagination paginator={teachers} />
            </div>

            {/* Create / Edit Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Data Guru' : 'Tambah Data Guru'}
                subtitle="Kode guru dan tautan akun user bersifat opsional."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Nama Lengkap <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={data.full_name}
                            onChange={(e) => setData('full_name', e.target.value)}
                            placeholder="Contoh: Budi Santoso, S.Kom"
                            maxLength={150}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            required
                        />
                        {errors.full_name && <p className="text-xs text-red-500 mt-1">{errors.full_name}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Kode Guru <span className="text-xs font-normal text-slate-400">(Opsional)</span>
                        </label>
                        <input
                            type="text"
                            value={data.teacher_code}
                            onChange={(e) => setData('teacher_code', e.target.value.toUpperCase())}
                            placeholder="Contoh: INF19"
                            maxLength={20}
                            className="w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                        />
                        {errors.teacher_code && <p className="text-xs text-red-500 mt-1">{errors.teacher_code}</p>}
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200">
                                Tautkan ke Akun User <span className="text-xs font-normal text-slate-400">(Opsional)</span>
                            </label>
                            {selectedUserObj && (
                                <button
                                    type="button"
                                    onClick={() => setData('user_id', '')}
                                    className="text-xs font-semibold text-rose-500 hover:underline"
                                >
                                    Lepas Tautan
                                </button>
                            )}
                        </div>

                        {selectedUserObj && (
                            <div className="mb-2 px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                    <i className="ri-link text-sky-500 shrink-0"></i>
                                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                                        @{selectedUserObj.username}
                                    </span>
                                    <span className="text-slate-500 dark:text-slate-400 truncate">
                                        ({selectedUserObj.full_name || selectedUserObj.email})
                                    </span>
                                </div>
                                <span className="px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold capitalize shrink-0">
                                    {selectedUserObj.role}
                                </span>
                            </div>
                        )}

                        <div className="relative mb-2">
                            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm"></i>
                            <input
                                type="text"
                                value={userSearch}
                                onChange={(e) => setUserSearch(e.target.value)}
                                placeholder="Cari username, nama, email, atau role akun..."
                                className="w-full pl-9 pr-8 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            />
                            {userSearch && (
                                <button
                                    type="button"
                                    onClick={() => setUserSearch('')}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                >
                                    <i className="ri-close-circle-line"></i>
                                </button>
                            )}
                        </div>

                        <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-[#101c22] divide-y divide-slate-100 dark:divide-slate-800">
                            <button
                                type="button"
                                onClick={() => setData('user_id', '')}
                                className={`w-full px-3.5 py-2 text-left text-xs flex items-center justify-between transition-colors ${
                                    !data.user_id
                                        ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400 font-semibold'
                                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                                }`}
                            >
                                <span>-- Tidak ditautkan ke akun --</span>
                                {!data.user_id && <i className="ri-check-line text-sm"></i>}
                            </button>

                            {filteredUsers.length === 0 ? (
                                <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                                    Akun tidak ditemukan untuk "{userSearch}".
                                </div>
                            ) : (
                                filteredUsers.map((u) => {
                                    const selected = String(data.user_id) === String(u.id);
                                    return (
                                        <button
                                            key={u.id}
                                            type="button"
                                            onClick={() => setData('user_id', u.id)}
                                            className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                                                selected
                                                    ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300'
                                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                                            }`}
                                        >
                                            <div className="min-w-0">
                                                <div className="text-xs font-semibold truncate">
                                                    @{u.username}{' '}
                                                    {u.full_name && (
                                                        <span className="font-normal text-slate-500 dark:text-slate-400">
                                                            — {u.full_name}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="text-[11px] text-slate-400 truncate">{u.email}</div>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 capitalize font-medium">
                                                    {u.role}
                                                </span>
                                                {selected && <i className="ri-check-line text-sky-500"></i>}
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                        {errors.user_id && <p className="text-xs text-red-500 mt-1">{errors.user_id}</p>}
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-3">
                        <button
                            type="button"
                            onClick={() => setIsFormOpen(false)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25 disabled:opacity-50 transition-colors inline-flex items-center gap-2"
                        >
                            {processing && <i className="ri-loader-4-line animate-spin"></i>}
                            <span>{editingItem ? 'Simpan Perubahan' : 'Simpan'}</span>
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Teaching Assignments Modal */}
            <Modal
                isOpen={Boolean(assigningTeacher)}
                onClose={() => setAssigningTeacher(null)}
                title={
                    assigningTeacher
                        ? `Penugasan Mengajar: ${assigningTeacher.full_name}`
                        : 'Penugasan Mengajar'
                }
                subtitle="Pilih mata pelajaran lalu centang kelas yang diajar guru ini. Guru hanya dapat mengakses kelas & mapel yang ditugaskan."
                maxWidth="max-w-2xl"
            >
                <div className="space-y-4">
                    {subjects.length === 0 || classrooms.length === 0 ? (
                        <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-700 dark:text-amber-300">
                            Pastikan data Mata Pelajaran dan Kelas sudah tersedia terlebih dahulu.
                        </div>
                    ) : (
                        <>
                            <div>
                                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                                    1. Pilih Mata Pelajaran
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    {subjects.map((subj) => {
                                        const isActive = String(activeSubjectId) === String(subj.id);
                                        const count = assignmentPairs.filter((p) =>
                                            p.endsWith(`:${subj.id}`)
                                        ).length;
                                        return (
                                            <button
                                                key={subj.id}
                                                type="button"
                                                onClick={() => setActiveSubjectId(String(subj.id))}
                                                className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all inline-flex items-center gap-2 ${
                                                    isActive
                                                        ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/20'
                                                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22] text-slate-700 dark:text-slate-300 hover:border-slate-300'
                                                }`}
                                            >
                                                <span className="font-mono font-bold">{subj.code}</span>
                                                <span>{subj.name}</span>
                                                {count > 0 && (
                                                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-500 text-white">
                                                        {count}
                                                    </span>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                                        2. Centang Kelas yang Diajar
                                    </span>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => selectAllClassroomsForSubject(activeSubjectId)}
                                            className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                                        >
                                            Pilih Semua
                                        </button>
                                        <span className="text-slate-300 dark:text-slate-600">•</span>
                                        <button
                                            type="button"
                                            onClick={() => clearClassroomsForSubject(activeSubjectId)}
                                            className="text-[11px] font-semibold text-rose-500 hover:underline"
                                        >
                                            Kosongkan
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto p-1">
                                    {classrooms.map((cls) => {
                                        const checked = assignmentPairs.includes(
                                            `${cls.id}:${activeSubjectId}`
                                        );
                                        return (
                                            <button
                                                key={cls.id}
                                                type="button"
                                                onClick={() =>
                                                    toggleAssignmentPair(cls.id, activeSubjectId)
                                                }
                                                className={`px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                                                    checked
                                                        ? 'border-sky-500 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                                                        : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#101c22] text-slate-700 dark:text-slate-300 hover:border-slate-300'
                                                }`}
                                            >
                                                <div>
                                                    <div className="text-sm font-bold">{cls.name}</div>
                                                    <div className="text-[11px] text-slate-400">
                                                        TA {cls.academic_year?.name || '-'} •{' '}
                                                        {cls.academic_year?.semester || '-'}
                                                    </div>
                                                </div>
                                                <div
                                                    className={`w-5 h-5 rounded-md flex items-center justify-center border ${
                                                        checked
                                                            ? 'bg-sky-500 border-sky-500 text-white'
                                                            : 'border-slate-300 dark:border-slate-600'
                                                    }`}
                                                >
                                                    {checked && <i className="ri-check-line text-xs"></i>}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                        </>
                    )}

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                        <span className="text-xs text-slate-500 dark:text-slate-400">
                            Total penugasan dipilih:{' '}
                            <strong className="text-slate-800 dark:text-white">
                                {assignmentPairs.length}
                            </strong>
                        </span>
                        <div className="flex items-center gap-2.5">
                            <button
                                type="button"
                                onClick={() => setAssigningTeacher(null)}
                                className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            >
                                Batal
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveAssignments}
                                disabled={isSavingAssignments}
                                className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25 disabled:opacity-50 transition-colors inline-flex items-center gap-2"
                            >
                                {isSavingAssignments && (
                                    <i className="ri-loader-4-line animate-spin"></i>
                                )}
                                <span>Simpan Penugasan</span>
                            </button>
                        </div>
                    </div>
                </div>
            </Modal>

            <DeleteConfirmModal
                isOpen={Boolean(deletingItem)}
                onClose={() => setDeletingItem(null)}
                onConfirm={handleDelete}
                processing={isDeleting}
                itemName={deletingItem ? deletingItem.full_name : ''}
                description="Sesi penilaian terkait akan tetap ada namun kolom teacher_id menjadi kosong."
            />
        </AppLayout>
    );
}
