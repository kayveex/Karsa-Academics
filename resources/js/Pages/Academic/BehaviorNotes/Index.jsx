import { useMemo, useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';
import SearchBar from '../../../components/molecules/SearchBar';
import SearchSelect from '../../../components/molecules/SearchSelect';

const TAG_META = {
    POSITIF: {
        label: 'Positif',
        icon: 'ri-emotion-happy-line',
        badge: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60',
        activeCard: 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20 text-emerald-700 dark:text-emerald-300',
    },
    NETRAL: {
        label: 'Netral',
        icon: 'ri-emotion-normal-line',
        badge: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700',
        activeCard: 'border-sky-500 bg-sky-500/10 ring-2 ring-sky-500/20 text-sky-700 dark:text-sky-300',
    },
    PERLU_PEMBINAAN: {
        label: 'Perlu Pembinaan',
        icon: 'ri-alert-line',
        badge: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60',
        activeCard: 'border-rose-500 bg-rose-500/10 ring-2 ring-rose-500/20 text-rose-700 dark:text-rose-300',
    },
};

const QUICK_NOTE_TEMPLATES = {
    POSITIF: [
        'Aktif berdiskusi & membantu teman memahami materi.',
        'Sangat teliti, disiplin, dan menyelesaikan tugas tepat waktu.',
    ],
    NETRAL: [
        'Mengikuti pembelajaran dengan tertib sesuai arahan.',
        'Menyelesaikan aktivitas kelas dengan baik.',
    ],
    PERLU_PEMBINAAN: [
        'Kurang fokus saat pembelajaran; perlu pendampingan berkala.',
        'Terlambat masuk kelas dan perlu pembinaan kedisiplinan.',
    ],
};

export default function BehaviorNotesIndex({
    notes,
    sessions,
    classrooms = [],
    students,
    behaviorTags,
    summaryCounts = { total: 0, positif: 0, netral: 0, perlu_pembinaan: 0 },
    recordedPairs = [],
    filters,
}) {
    const [search, setSearch] = useState(filters?.search || '');
    const [classroomId, setClassroomId] = useState(filters?.classroom_id || '');
    const [sessionId, setSessionId] = useState(filters?.session_id || '');
    const [behaviorTag, setBehaviorTag] = useState(filters?.behavior_tag || '');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Search Classroom & Student inside modal (Golden Rule #7 & #8)
    const [modalClassroomId, setModalClassroomId] = useState('');
    const [studentSearchInput, setStudentSearchInput] = useState('');
    const [studentSearchQuery, setStudentSearchQuery] = useState('');

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        assessment_session_id: sessionId || sessions[0]?.id || '',
        student_id: '',
        behavior_tag: 'NETRAL',
        behavior_note: '',
    });

    const recordedSet = useMemo(() => new Set(recordedPairs), [recordedPairs]);

    const classroomOptions = useMemo(
        () =>
            classrooms.map((c) => ({
                value: String(c.id),
                label: `${c.name}`,
                sublabel: `TA ${c.academic_year?.name || '-'} • ${c.academic_year?.semester || '-'}`,
            })),
        [classrooms]
    );

    const filteredToolbarSessions = useMemo(() => {
        if (!classroomId) return sessions;
        return sessions.filter((s) => String(s.classroom_id) === String(classroomId));
    }, [sessions, classroomId]);

    const filteredModalSessions = useMemo(() => {
        if (!modalClassroomId) return sessions;
        return sessions.filter((s) => String(s.classroom_id) === String(modalClassroomId));
    }, [sessions, modalClassroomId]);

    const availableStudents = useMemo(() => {
        const sObj = sessions.find((s) => String(s.id) === String(data.assessment_session_id));
        return sObj?.classroom?.students?.length ? sObj.classroom.students : students;
    }, [sessions, students, data.assessment_session_id]);

    const filteredModalStudents = useMemo(() => {
        const q = (studentSearchQuery || studentSearchInput).trim().toLowerCase();
        if (!q) return availableStudents;
        return availableStudents.filter(
            (st) => st.full_name.toLowerCase().includes(q) || st.nis.toLowerCase().includes(q)
        );
    }, [availableStudents, studentSearchInput, studentSearchQuery]);

    const selectedStudentObj = useMemo(
        () => availableStudents.find((st) => String(st.id) === String(data.student_id)) || null,
        [availableStudents, data.student_id]
    );

    const isAlreadyRecordedInSession = (stId) => {
        if (!data.assessment_session_id || !stId) return false;
        if (editingItem && String(editingItem.student_id) === String(stId) && String(editingItem.assessment_session_id) === String(data.assessment_session_id)) {
            return false;
        }
        return recordedSet.has(`${data.assessment_session_id}:${stId}`);
    };

    const openCreateModal = () => {
        setEditingItem(null);
        setStudentSearchInput('');
        setStudentSearchQuery('');
        clearErrors();

        const initialClassId = classroomId || '';
        setModalClassroomId(initialClassId);

        const candidateSessions = initialClassId
            ? sessions.filter((s) => String(s.classroom_id) === String(initialClassId))
            : sessions;
        const targetSessionId = sessionId || candidateSessions[0]?.id || sessions[0]?.id || '';
        const sObj = sessions.find((s) => String(s.id) === String(targetSessionId));
        const classStudents = sObj?.classroom?.students?.length ? sObj.classroom.students : students;

        // Smart default: pick first student who doesn't have a note yet on this session (Rule #5)
        const unrecordedStudent = classStudents.find(
            (st) => !recordedSet.has(`${targetSessionId}:${st.id}`)
        );
        const firstStudentId = unrecordedStudent?.id || classStudents[0]?.id || '';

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
        setStudentSearchInput('');
        setStudentSearchQuery('');
        setModalClassroomId(String(item.assessment_session?.classroom_id || ''));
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
        if (e) e.preventDefault();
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

    const applyFilter = (nextSearch, nextClass, nextSession, nextTag) => {
        router.get(
            '/academic/behavior-notes',
            {
                search: nextSearch,
                classroom_id: nextClass,
                session_id: nextSession,
                behavior_tag: nextTag,
            },
            { preserveState: true, replace: true }
        );
    };

    const resetAllFilters = () => {
        setSearch('');
        setClassroomId('');
        setSessionId('');
        setBehaviorTag('');
        applyFilter('', '', '', '');
    };

    const hasActiveFilters = Boolean(search || classroomId || sessionId || behaviorTag);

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
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500 ring-1 ring-rose-500/20">
                            <i className="ri-chat-check-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                                Catatan Perilaku Siswa (CATATAN)
                            </h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Observasi sikap & tindak lanjut pembinaan siswa per kelas dan sesi pembelajaran.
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

            {/* Golden Rule #3 & #2: Interactive Summary KPI Cards (click to quick-filter by tag) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
                {[
                    {
                        key: '',
                        title: 'Total Catatan',
                        count: summaryCounts.total,
                        icon: 'ri-file-list-2-line',
                        color: 'text-sky-600 dark:text-sky-400 bg-sky-500/10',
                    },
                    {
                        key: 'POSITIF',
                        title: 'Perilaku Positif',
                        count: summaryCounts.positif,
                        icon: 'ri-emotion-happy-line',
                        color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
                    },
                    {
                        key: 'NETRAL',
                        title: 'Netral / Tertib',
                        count: summaryCounts.netral,
                        icon: 'ri-emotion-normal-line',
                        color: 'text-slate-600 dark:text-slate-300 bg-slate-500/10',
                    },
                    {
                        key: 'PERLU_PEMBINAAN',
                        title: 'Perlu Pembinaan',
                        count: summaryCounts.perlu_pembinaan,
                        icon: 'ri-alert-line',
                        color: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
                    },
                ].map((card) => {
                    const isSelected = behaviorTag === card.key;
                    return (
                        <button
                            key={card.title}
                            type="button"
                            onClick={() => {
                                const nextTag = isSelected && card.key !== '' ? '' : card.key;
                                setBehaviorTag(nextTag);
                                applyFilter(search, classroomId, sessionId, nextTag);
                            }}
                            className={`text-left bg-white dark:bg-[#18262d] rounded-2xl border p-4 shadow-sm transition-all ${
                                isSelected && card.key !== ''
                                    ? 'border-sky-500 ring-2 ring-sky-500/20'
                                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                        >
                            <div className="flex items-center justify-between">
                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                    {card.title}
                                </span>
                                <span className={`p-1.5 rounded-lg ${card.color}`}>
                                    <i className={`${card.icon} text-base`}></i>
                                </span>
                            </div>
                            <div className="mt-2 flex items-baseline justify-between">
                                <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                                    {card.count}
                                </span>
                                {card.key !== '' && (
                                    <span className="text-[11px] text-sky-500 font-medium">
                                        {isSelected ? 'Filter Aktif' : 'Filter →'}
                                    </span>
                                )}
                            </div>
                        </button>
                    );
                })}
            </div>

            {sessions.length === 0 && (
                <div className="mb-5 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-2.5">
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
                {/* Filter Toolbar with Searchable Classroom Picker */}
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
                            <SearchBar
                                value={search}
                                onChange={setSearch}
                                syncedValue={filters?.search || ''}
                                onSearch={(nextSearch) => applyFilter(nextSearch, classroomId, sessionId, behaviorTag)}
                                placeholder="Cari nama siswa, NIS, atau catatan..."
                                className="w-full sm:w-64"
                            />

                            {/* Searchable Classroom Filter (Golden Rule #7 & #8) */}
                            <SearchSelect
                                options={classroomOptions}
                                value={classroomId}
                                onChange={(nextClass) => {
                                    setClassroomId(nextClass);
                                    setSessionId('');
                                    applyFilter(search, nextClass, '', behaviorTag);
                                }}
                                emptyOptionLabel="Semua Kelas"
                                searchPlaceholder="Ketik nama kelas (mis. X-1)..."
                                className="w-full sm:w-52"
                            />

                            <select
                                value={sessionId}
                                onChange={(e) => {
                                    setSessionId(e.target.value);
                                    applyFilter(search, classroomId, e.target.value, behaviorTag);
                                }}
                                className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 max-w-xs"
                            >
                                <option value="">Semua Sesi CATATAN</option>
                                {filteredToolbarSessions.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.classroom?.name} • {s.subject?.code} ({String(s.assessed_at).slice(0, 10)})
                                    </option>
                                ))}
                            </select>

                            <select
                                value={behaviorTag}
                                onChange={(e) => {
                                    setBehaviorTag(e.target.value);
                                    applyFilter(search, classroomId, sessionId, e.target.value);
                                }}
                                className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                            >
                                <option value="">Semua Tag Perilaku</option>
                                {behaviorTags.map((tag) => (
                                    <option key={tag} value={tag}>{TAG_META[tag]?.label || tag}</option>
                                ))}
                            </select>

                            {hasActiveFilters && (
                                <button
                                    type="button"
                                    onClick={resetAllFilters}
                                    className="px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-900/40 border border-rose-200/70 dark:border-rose-800/50 transition-colors inline-flex items-center justify-center gap-1"
                                >
                                    <i className="ri-filter-off-line"></i>
                                    <span>Reset Filter</span>
                                </button>
                            )}
                        </div>

                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                            Menampilkan <span className="font-bold text-slate-800 dark:text-white">{notes.total}</span> catatan
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Siswa</th>
                                <th className="py-3.5 px-6">Kelas & Sesi</th>
                                <th className="py-3.5 px-6">Tag Perilaku</th>
                                <th className="py-3.5 px-6">Catatan Observasi</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {notes.data.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-chat-check-line text-4xl block mb-2 opacity-50"></i>
                                        <p className="font-medium">
                                            {hasActiveFilters
                                                ? 'Tidak ada catatan perilaku yang cocok dengan filter.'
                                                : 'Belum ada catatan perilaku siswa.'}
                                        </p>
                                        {hasActiveFilters && (
                                            <button
                                                type="button"
                                                onClick={resetAllFilters}
                                                className="mt-2 text-xs font-semibold text-sky-500 hover:underline"
                                            >
                                                Reset Semua Filter
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                notes.data.map((item) => {
                                    const tagMeta = TAG_META[item.behavior_tag] || TAG_META.NETRAL;
                                    return (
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
                                                <div className="flex items-center gap-1.5">
                                                    <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                                                        {item.assessment_session?.classroom?.name || '-'}
                                                    </span>
                                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                                        {item.assessment_session?.subject?.name}
                                                    </span>
                                                </div>
                                                <div className="text-xs text-slate-400 mt-1">
                                                    {item.assessment_session?.assessed_at
                                                        ? String(item.assessment_session.assessed_at).slice(0, 10)
                                                        : '-'}
                                                    {item.assessment_session?.topic ? ` • ${item.assessment_session.topic}` : ''}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 align-top">
                                                <span
                                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${tagMeta.badge}`}
                                                >
                                                    <i className={tagMeta.icon}></i>
                                                    <span>{tagMeta.label}</span>
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 max-w-md">
                                                <p className="text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                                                    {item.behavior_note}
                                                </p>
                                                <div className="text-xs text-slate-400 mt-1.5">
                                                    Dicatat oleh: {item.recorded_by?.full_name || item.recorded_by?.username || '-'}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 align-top text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        className="p-2 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-900/30 transition-colors"
                                                        title="Edit Catatan"
                                                    >
                                                        <i className="ri-edit-line text-lg"></i>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingItem(item)}
                                                        className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                                                        title="Hapus Catatan"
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

                <Pagination paginator={notes} />
            </div>

            {/* Create / Edit Modal (Structured by 8 Golden Rules) */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Catatan Perilaku' : 'Tambah Catatan Perilaku'}
                subtitle="Langkah 1: Pilih Kelas & Sesi → Langkah 2: Cari Siswa → Langkah 3: Pilih Tag & Tulis Catatan."
                maxWidth="max-w-2xl"
            >
                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* STEP 1: Searchable Classroom + Session Selector */}
                    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#101c22] border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                            1. Konteks Kelas & Sesi Observasi
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    Cari & Filter Kelas
                                </label>
                                <SearchSelect
                                    options={classroomOptions}
                                    value={modalClassroomId}
                                    onChange={(nextClassId) => {
                                        setModalClassroomId(nextClassId);
                                        const candidate = nextClassId
                                            ? sessions.filter((s) => String(s.classroom_id) === String(nextClassId))
                                            : sessions;
                                        const nextSessId = candidate[0]?.id || '';
                                        const sObj = sessions.find((s) => String(s.id) === String(nextSessId));
                                        const classSt = sObj?.classroom?.students?.length ? sObj.classroom.students : students;
                                        setData((prev) => ({
                                            ...prev,
                                            assessment_session_id: nextSessId,
                                            student_id: classSt[0]?.id || prev.student_id,
                                        }));
                                    }}
                                    emptyOptionLabel="Semua Kelas"
                                    searchPlaceholder="Ketik nama kelas (mis. X-1)..."
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    Sesi CATATAN <span className="text-red-500">*</span>
                                </label>
                                <select
                                    value={data.assessment_session_id}
                                    onChange={(e) => {
                                        const nextId = e.target.value;
                                        const sObj = sessions.find((s) => String(s.id) === String(nextId));
                                        const firstSt = sObj?.classroom?.students?.[0]?.id || '';
                                        setData((prev) => ({
                                            ...prev,
                                            assessment_session_id: nextId,
                                            student_id: firstSt || prev.student_id,
                                        }));
                                    }}
                                    className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                    required
                                >
                                    <option value="">-- Pilih Sesi CATATAN --</option>
                                    {filteredModalSessions.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.classroom?.name} ({s.classroom?.academic_year?.semester}) • {s.subject?.code} ({String(s.assessed_at).slice(0, 10)})
                                        </option>
                                    ))}
                                </select>
                                {errors.assessment_session_id && (
                                    <p className="text-xs text-red-500 mt-1">{errors.assessment_session_id}</p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* STEP 2: Searchable Student Picker with Search Button & Duplicate Prevention */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                                2. Pilih Siswa <span className="text-red-500">*</span>
                            </span>
                            <span className="text-[11px] text-slate-400">
                                {filteredModalStudents.length} dari {availableStudents.length} siswa
                            </span>
                        </div>

                        {selectedStudentObj && (
                            <div className="px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                    <i className="ri-user-check-line text-sky-500 shrink-0"></i>
                                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                                        {selectedStudentObj.full_name}
                                    </span>
                                    {isAlreadyRecordedInSession(selectedStudentObj.id) && (
                                        <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-semibold shrink-0">
                                            Sudah ada catatan di sesi ini
                                        </span>
                                    )}
                                </div>
                                <span className="font-mono px-2 py-0.5 rounded bg-sky-500/15 text-sky-700 dark:text-sky-300 shrink-0">
                                    {selectedStudentObj.nis}
                                </span>
                            </div>
                        )}

                        <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm"></i>
                                <input
                                    type="text"
                                    value={studentSearchInput}
                                    onChange={(e) => {
                                        setStudentSearchInput(e.target.value);
                                        setStudentSearchQuery(e.target.value);
                                    }}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            setStudentSearchQuery(studentSearchInput);
                                        }
                                    }}
                                    placeholder="Ketik nama atau NIS siswa..."
                                    className="w-full pl-9 pr-8 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                />
                                {studentSearchInput && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setStudentSearchInput('');
                                            setStudentSearchQuery('');
                                        }}
                                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                    >
                                        <i className="ri-close-circle-line"></i>
                                    </button>
                                )}
                            </div>
                            <button
                                type="button"
                                onClick={() => setStudentSearchQuery(studentSearchInput)}
                                className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors"
                            >
                                <i className="ri-search-line"></i>
                                <span>Cari</span>
                            </button>
                        </div>

                        <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-[#101c22] divide-y divide-slate-100 dark:divide-slate-800">
                            {filteredModalStudents.length === 0 ? (
                                <div className="px-3.5 py-4 text-center text-xs text-slate-400">
                                    Siswa tidak ditemukan untuk "{studentSearchQuery || studentSearchInput}".
                                </div>
                            ) : (
                                filteredModalStudents.map((st) => {
                                    const selected = String(data.student_id) === String(st.id);
                                    const alreadyRecorded = isAlreadyRecordedInSession(st.id);
                                    return (
                                        <button
                                            key={st.id}
                                            type="button"
                                            onClick={() => setData('student_id', st.id)}
                                            className={`w-full px-3.5 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                                                selected
                                                    ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold'
                                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-800 dark:text-slate-200'
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="text-xs truncate">{st.full_name}</span>
                                                {alreadyRecorded && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 shrink-0">
                                                        Tercatat
                                                    </span>
                                                )}
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                    {st.nis}
                                                </span>
                                                {selected && <i className="ri-check-line text-sky-500"></i>}
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                        {errors.student_id && <p className="text-xs text-red-500 mt-1">{errors.student_id}</p>}
                    </div>

                    {/* STEP 3: Visual Tag Cards + Quick Templates + Note */}
                    <div className="space-y-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                            3. Tag Perilaku & Catatan Observasi
                        </div>

                        <div className="grid grid-cols-3 gap-2.5">
                            {behaviorTags.map((tag) => {
                                const meta = TAG_META[tag] || TAG_META.NETRAL;
                                const selected = data.behavior_tag === tag;
                                return (
                                    <button
                                        key={tag}
                                        type="button"
                                        onClick={() => setData('behavior_tag', tag)}
                                        className={`px-3 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                                            selected
                                                ? meta.activeCard
                                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22] text-slate-600 dark:text-slate-400 hover:border-slate-300'
                                        }`}
                                    >
                                        <i className={`${meta.icon} text-base`}></i>
                                        <span className="truncate">{meta.label}</span>
                                    </button>
                                );
                            })}
                        </div>
                        {errors.behavior_tag && <p className="text-xs text-red-500 mt-1">{errors.behavior_tag}</p>}

                        {/* Quick Note Templates (Golden Rule #2 & #8) */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-slate-400 mr-1">Template cepat:</span>
                            {(QUICK_NOTE_TEMPLATES[data.behavior_tag] || []).map((tpl) => (
                                <button
                                    key={tpl}
                                    type="button"
                                    onClick={() => setData('behavior_note', tpl)}
                                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 border border-slate-200/70 dark:border-slate-700 transition-colors"
                                >
                                    + {tpl}
                                </button>
                            ))}
                        </div>

                        <div>
                            <textarea
                                rows={3}
                                value={data.behavior_note}
                                onChange={(e) => setData('behavior_note', e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.ctrlKey && e.key === 'Enter' && data.student_id && data.behavior_note.trim()) {
                                        handleSubmit();
                                    }
                                }}
                                placeholder="Tuliskan observasi sikap, keaktifan, atau tindak lanjut pembinaan siswa... (Ctrl+Enter untuk simpan)"
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                required
                            />
                            <div className="flex items-center justify-between mt-1">
                                {errors.behavior_note ? (
                                    <p className="text-xs text-red-500">{errors.behavior_note}</p>
                                ) : (
                                    <span className="text-[11px] text-slate-400">
                                        Shortcut: <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">Ctrl+Enter</kbd> untuk menyimpan
                                    </span>
                                )}
                                <span className="text-[11px] font-mono text-slate-400">
                                    {data.behavior_note.length} karakter
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                        <button
                            type="button"
                            onClick={() => setIsFormOpen(false)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={
                                processing ||
                                !data.assessment_session_id ||
                                !data.student_id ||
                                !data.behavior_note.trim() ||
                                isAlreadyRecordedInSession(data.student_id)
                            }
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25 disabled:opacity-50 inline-flex items-center gap-2"
                        >
                            {processing && <i className="ri-loader-4-line animate-spin"></i>}
                            <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Catatan'}</span>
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
