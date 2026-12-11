import { useMemo, useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';
import SearchBar from '../../../components/molecules/SearchBar';
import SearchSelect from '../../../components/molecules/SearchSelect';

const POINT_PRESETS = [
    { value: '2.00', label: '+2', tone: 'positive' },
    { value: '5.00', label: '+5', tone: 'positive' },
    { value: '10.00', label: '+10', tone: 'positive' },
    { value: '-2.00', label: '-2', tone: 'negative' },
    { value: '-5.00', label: '-5', tone: 'negative' },
];

const QUICK_REASON_TEMPLATES = [
    'Aktif bertanya dan berdiskusi saat pembelajaran.',
    'Membantu teman memahami materi TP.',
    'Menjawab soal latihan dengan tepat di kelas.',
    'Kurang fokus / terlambat mengikuti sesi pembelajaran.',
];

export default function StudentTpPointsIndex({
    tpPoints,
    leaderboard,
    summaryCounts = { total: 0, positive: 0, negative: 0, net_points: 0 },
    classrooms = [],
    learningObjectives = [],
    sessions = [],
    students = [],
    filters,
}) {
    const [search, setSearch] = useState(filters?.search || '');
    const [classroomId, setClassroomId] = useState(filters?.classroom_id || '');
    const [learningObjectiveId, setLearningObjectiveId] = useState(filters?.learning_objective_id || '');
    const [pointType, setPointType] = useState(filters?.point_type || '');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Searchable Student Picker inside modal (Golden Rule #7 & #8)
    const [studentSearchInput, setStudentSearchInput] = useState('');
    const [studentSearchQuery, setStudentSearchQuery] = useState('');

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

    const classroomOptions = useMemo(
        () =>
            classrooms.map((c) => ({
                value: String(c.id),
                label: `${c.name}`,
                sublabel: `TA ${c.academic_year?.name || '-'} • ${c.academic_year?.semester || '-'}`,
            })),
        [classrooms]
    );

    const tpOptions = useMemo(
        () =>
            learningObjectives.map((tp) => ({
                value: String(tp.id),
                label: `${tp.code}: ${tp.title}`,
                sublabel: `${tp.subject?.code || '-'} • Kls ${tp.grade_level} (${tp.semester || 'ganjil'})`,
            })),
        [learningObjectives]
    );

    const classroomStudents = useMemo(() => {
        const cls = classrooms.find((c) => String(c.id) === String(data.classroom_id));
        return cls?.students?.length ? cls.students : students;
    }, [classrooms, students, data.classroom_id]);

    const filteredModalStudents = useMemo(() => {
        const q = (studentSearchQuery || studentSearchInput).trim().toLowerCase();
        if (!q) return classroomStudents;
        return classroomStudents.filter(
            (st) => st.full_name.toLowerCase().includes(q) || st.nis.toLowerCase().includes(q)
        );
    }, [classroomStudents, studentSearchInput, studentSearchQuery]);

    const selectedStudentObj = useMemo(
        () => classroomStudents.find((st) => String(st.id) === String(data.student_id)) || null,
        [classroomStudents, data.student_id]
    );

    const filteredModalSessions = useMemo(() => {
        return sessions.filter((s) => {
            if (data.classroom_id && String(s.classroom_id) !== String(data.classroom_id)) {
                return false;
            }
            return true;
        });
    }, [sessions, data.classroom_id]);

    const openCreateModal = () => {
        setEditingItem(null);
        setStudentSearchInput('');
        setStudentSearchQuery('');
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
        setStudentSearchInput('');
        setStudentSearchQuery('');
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
        if (e) e.preventDefault();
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

    const applyFilter = (nextSearch, nextClass, nextTp, nextType) => {
        router.get(
            '/academic/tp-points',
            {
                search: nextSearch,
                classroom_id: nextClass,
                learning_objective_id: nextTp,
                point_type: nextType,
            },
            { preserveState: true, replace: true }
        );
    };

    const resetAllFilters = () => {
        setSearch('');
        setClassroomId('');
        setLearningObjectiveId('');
        setPointType('');
        applyFilter('', '', '', '');
    };

    const hasActiveFilters = Boolean(search || classroomId || learningObjectiveId || pointType);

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
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-5 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-500 ring-1 ring-amber-500/20">
                            <i className="ri-award-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                                Poin Keaktifan Berbasis TP
                            </h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Ledger poin keaktifan dan kedisiplinan siswa yang terikat pada Tujuan Pembelajaran (TP) dan kelas tertentu.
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

            {/* Golden Rule #3 & #2: Interactive Summary KPI Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-5">
                {[
                    {
                        key: '',
                        title: 'Total Entri Poin',
                        value: summaryCounts.total,
                        icon: 'ri-file-list-2-line',
                        color: 'text-sky-600 dark:text-sky-400 bg-sky-500/10',
                        filterable: true,
                    },
                    {
                        key: 'positive',
                        title: 'Poin Positif (+)',
                        value: summaryCounts.positive,
                        icon: 'ri-arrow-up-circle-line',
                        color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
                        filterable: true,
                    },
                    {
                        key: 'negative',
                        title: 'Pengurangan (-)',
                        value: summaryCounts.negative,
                        icon: 'ri-arrow-down-circle-line',
                        color: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
                        filterable: true,
                    },
                    {
                        key: 'net',
                        title: 'Akumulasi Poin',
                        value:
                            Number(summaryCounts.net_points) > 0
                                ? `+${Number(summaryCounts.net_points).toFixed(2)}`
                                : Number(summaryCounts.net_points).toFixed(2),
                        icon: 'ri-award-line',
                        color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
                        filterable: false,
                    },
                ].map((card) => {
                    const isSelected = card.filterable && pointType === card.key;
                    const Tag = card.filterable ? 'button' : 'div';
                    return (
                        <Tag
                            key={card.title}
                            {...(card.filterable
                                ? {
                                      type: 'button',
                                      onClick: () => {
                                          const nextType = isSelected && card.key !== '' ? '' : card.key;
                                          setPointType(nextType);
                                          applyFilter(search, classroomId, learningObjectiveId, nextType);
                                      },
                                  }
                                : {})}
                            className={`text-left bg-white dark:bg-[#18262d] rounded-2xl border p-4 shadow-sm transition-all ${
                                isSelected && card.key !== ''
                                    ? 'border-sky-500 ring-2 ring-sky-500/20'
                                    : card.filterable
                                      ? 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                      : 'border-slate-200 dark:border-slate-800'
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
                                    {card.value}
                                </span>
                                {card.filterable && card.key !== '' && (
                                    <span className="text-[11px] text-sky-500 font-medium">
                                        {isSelected ? 'Filter Aktif' : 'Filter →'}
                                    </span>
                                )}
                            </div>
                        </Tag>
                    );
                })}
            </div>

            {missingDeps && (
                <div className="mb-5 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-2.5">
                    <i className="ri-alert-line text-lg"></i>
                    <span>
                        Pastikan data Kelas, Siswa, dan Tujuan Pembelajaran (TP) sudah tersedia terlebih dahulu.{' '}
                        <Link href="/master/learning-objectives" className="underline font-semibold">
                            Kelola Data TP
                        </Link>
                        .
                    </span>
                </div>
            )}

            {/* TP-Scoped Aggregation Leaderboard when both Classroom & TP are filtered */}
            {classroomId && learningObjectiveId && (
                <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 mb-5 shadow-sm">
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
                                                  ? 'text-rose-500'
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
                {/* Filter Toolbar with SearchBar & SearchSelect (Golden Rule #7 & #8) */}
                <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 space-y-3">
                    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
                            <SearchBar
                                value={search}
                                onChange={setSearch}
                                syncedValue={filters?.search || ''}
                                onSearch={(nextSearch) =>
                                    applyFilter(nextSearch, classroomId, learningObjectiveId, pointType)
                                }
                                placeholder="Cari nama siswa, NIS, atau alasan..."
                                className="w-full sm:w-64"
                            />

                            <SearchSelect
                                options={classroomOptions}
                                value={classroomId}
                                onChange={(nextClass) => {
                                    setClassroomId(nextClass);
                                    applyFilter(search, nextClass, learningObjectiveId, pointType);
                                }}
                                emptyOptionLabel="Semua Kelas"
                                searchPlaceholder="Ketik nama kelas (mis. X-1)..."
                                className="w-full sm:w-52"
                            />

                            <SearchSelect
                                options={tpOptions}
                                value={learningObjectiveId}
                                onChange={(nextTp) => {
                                    setLearningObjectiveId(nextTp);
                                    applyFilter(search, classroomId, nextTp, pointType);
                                }}
                                emptyOptionLabel="Semua TP"
                                searchPlaceholder="Ketik kode atau judul TP..."
                                className="w-full sm:w-64"
                            />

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
                            Menampilkan <span className="font-bold text-slate-800 dark:text-white">{tpPoints.total}</span> entri
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Siswa & Tanggal</th>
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
                                        <p className="font-medium">
                                            {hasActiveFilters
                                                ? 'Tidak ada catatan poin TP yang cocok dengan filter.'
                                                : 'Belum ada catatan poin TP siswa.'}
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
                                tpPoints.data.map((item) => {
                                    const pts = Number(item.points);
                                    const isPositive = pts >= 0;
                                    return (
                                        <tr
                                            key={item.id}
                                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                                        >
                                            <td className="py-4 px-6 align-top">
                                                <div className="font-semibold text-slate-900 dark:text-white">
                                                    {item.student?.full_name}
                                                </div>
                                                <div className="text-xs font-mono text-slate-400 mt-0.5">
                                                    {item.student?.nis} • {String(item.awarded_at).slice(0, 10)}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 align-top">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300">
                                                        {item.classroom?.name || '-'}
                                                    </span>
                                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                                        {item.learning_objective?.subject?.code}
                                                    </span>
                                                </div>
                                                <div className="text-xs text-violet-600 dark:text-violet-300 mt-1">
                                                    {item.learning_objective?.code}: {item.learning_objective?.title}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 align-top">
                                                <span
                                                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-mono text-xs font-bold border ${
                                                        isPositive
                                                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                                                            : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/60'
                                                    }`}
                                                >
                                                    <i
                                                        className={
                                                            isPositive
                                                                ? 'ri-arrow-up-line'
                                                                : 'ri-arrow-down-line'
                                                        }
                                                    ></i>
                                                    <span>{pts > 0 ? `+${item.points}` : item.points}</span>
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 max-w-md align-top">
                                                <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                                                    {item.reason || <span className="italic text-slate-400">Tanpa keterangan</span>}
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
                                                        className="p-2 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-900/30 transition-colors"
                                                        title="Edit Poin TP"
                                                    >
                                                        <i className="ri-edit-line text-lg"></i>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingItem(item)}
                                                        className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                                                        title="Hapus Poin TP"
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

            {/* Create / Edit Modal (Structured by 8 Golden Rules) */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Poin TP Siswa' : 'Catat Poin TP Siswa'}
                subtitle="Langkah 1: Pilih Kelas & TP → Langkah 2: Cari Siswa → Langkah 3: Tentukan Poin & Alasan."
                maxWidth="max-w-2xl"
            >
                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* STEP 1: Searchable Classroom, TP & Optional Session */}
                    <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-[#101c22] border border-slate-200/80 dark:border-slate-700/80 space-y-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                            1. Konteks Kelas & Tujuan Pembelajaran (TP)
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    Kelas <span className="text-red-500">*</span>
                                </label>
                                <SearchSelect
                                    options={classroomOptions}
                                    value={String(data.classroom_id || '')}
                                    onChange={(nextClassId) => {
                                        const cls = classrooms.find((c) => String(c.id) === String(nextClassId));
                                        const firstSt = cls?.students?.[0]?.id || students[0]?.id || '';
                                        setData((prev) => ({
                                            ...prev,
                                            classroom_id: nextClassId,
                                            student_id: firstSt,
                                            assessment_session_id: '',
                                        }));
                                    }}
                                    emptyOptionLabel="-- Pilih Kelas --"
                                    searchPlaceholder="Ketik nama kelas (mis. X-1)..."
                                />
                                {errors.classroom_id && (
                                    <p className="text-xs text-red-500 mt-1">{errors.classroom_id}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    Tujuan Pembelajaran (TP) <span className="text-red-500">*</span>
                                </label>
                                <SearchSelect
                                    options={tpOptions}
                                    value={String(data.learning_objective_id || '')}
                                    onChange={(nextTpId) => setData('learning_objective_id', nextTpId)}
                                    emptyOptionLabel="-- Pilih TP --"
                                    searchPlaceholder="Ketik kode atau judul TP..."
                                />
                                {errors.learning_objective_id && (
                                    <p className="text-xs text-red-500 mt-1">{errors.learning_objective_id}</p>
                                )}
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                Sesi Penilaian Terkait <span className="font-normal text-slate-400">(Opsional)</span>
                            </label>
                            <select
                                value={data.assessment_session_id}
                                onChange={(e) => setData('assessment_session_id', e.target.value)}
                                className="w-full px-3 py-2 text-sm rounded-xl bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            >
                                <option value="">-- Tidak terikat sesi --</option>
                                {filteredModalSessions.map((s) => (
                                    <option key={s.id} value={s.id}>
                                        {s.classroom?.name} • {s.subject?.code} • {s.assessment_type} ({String(s.assessed_at).slice(0, 10)})
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>

                    {/* STEP 2: Searchable Student Picker */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                                2. Pilih Siswa <span className="text-red-500">*</span>
                            </span>
                            <span className="text-[11px] text-slate-400">
                                {filteredModalStudents.length} dari {classroomStudents.length} siswa
                            </span>
                        </div>

                        {selectedStudentObj && (
                            <div className="px-3 py-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800/60 flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                    <i className="ri-user-check-line text-sky-500 shrink-0"></i>
                                    <span className="font-semibold text-slate-900 dark:text-white truncate">
                                        {selectedStudentObj.full_name}
                                    </span>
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
                                            <span className="text-xs truncate">{st.full_name}</span>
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

                    {/* STEP 3: Point Presets + Date + Quick Reason Templates */}
                    <div className="space-y-3">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                            3. Jumlah Poin, Tanggal & Keterangan
                        </div>

                        {/* Quick Point Presets (Golden Rule #2) */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-slate-400 mr-1">Preset poin:</span>
                            {POINT_PRESETS.map((preset) => {
                                const isActive = Number(data.points) === Number(preset.value);
                                return (
                                    <button
                                        key={preset.value}
                                        type="button"
                                        onClick={() => setData('points', preset.value)}
                                        className={`px-2.5 py-1 rounded-lg font-mono text-xs font-bold border transition-all ${
                                            isActive
                                                ? preset.tone === 'positive'
                                                    ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20'
                                                    : 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300 ring-2 ring-rose-500/20'
                                                : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                                        }`}
                                    >
                                        {preset.label}
                                    </button>
                                );
                            })}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    Jumlah Poin <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    value={data.points}
                                    onChange={(e) => setData('points', e.target.value)}
                                    placeholder="5.00 atau -2.00"
                                    className="w-full px-3.5 py-2 text-sm font-mono rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                    required
                                />
                                {errors.points && <p className="text-xs text-red-500 mt-1">{errors.points}</p>}
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    Tanggal Pemberian <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="date"
                                    value={data.awarded_at}
                                    onChange={(e) => setData('awarded_at', e.target.value)}
                                    className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                    required
                                />
                                {errors.awarded_at && <p className="text-xs text-red-500 mt-1">{errors.awarded_at}</p>}
                            </div>
                        </div>

                        {/* Quick Reason Templates (Golden Rule #2 & #8) */}
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-slate-400 mr-1">Template alasan:</span>
                            {QUICK_REASON_TEMPLATES.map((tpl) => (
                                <button
                                    key={tpl}
                                    type="button"
                                    onClick={() => setData('reason', tpl)}
                                    className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-950/50 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 border border-slate-200/70 dark:border-slate-700 transition-colors"
                                >
                                    + {tpl}
                                </button>
                            ))}
                        </div>

                        <div>
                            <textarea
                                rows={2}
                                value={data.reason}
                                onChange={(e) => setData('reason', e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.ctrlKey && e.key === 'Enter' && data.classroom_id && data.learning_objective_id && data.student_id && data.points !== '') {
                                        handleSubmit();
                                    }
                                }}
                                maxLength={255}
                                placeholder="Alasan / keterangan (opsional)... Ctrl+Enter untuk simpan"
                                className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            />
                            <div className="flex items-center justify-between mt-1">
                                {errors.reason ? (
                                    <p className="text-xs text-red-500">{errors.reason}</p>
                                ) : (
                                    <span className="text-[11px] text-slate-400">
                                        Shortcut: <kbd className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono">Ctrl+Enter</kbd> untuk menyimpan
                                    </span>
                                )}
                                <span className="text-[11px] font-mono text-slate-400">
                                    {(data.reason || '').length}/255 karakter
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
                                !data.classroom_id ||
                                !data.learning_objective_id ||
                                !data.student_id ||
                                data.points === ''
                            }
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25 disabled:opacity-50 inline-flex items-center gap-2"
                        >
                            {processing && <i className="ri-loader-4-line animate-spin"></i>}
                            <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Poin'}</span>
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
