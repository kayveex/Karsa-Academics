import { useMemo, useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';
import SearchBar from '../../../components/molecules/SearchBar';

export default function AssessmentSessionsIndex({
    sessions,
    classrooms,
    subjects,
    categories,
    learningObjectives,
    teachers,
    assessmentTypes,
    filters,
}) {
    const [search, setSearch] = useState(filters?.search || '');
    const [classroomId, setClassroomId] = useState(filters?.classroom_id || '');
    const [subjectId, setSubjectId] = useState(filters?.subject_id || '');
    const [categoryCode, setCategoryCode] = useState(filters?.category_code || '');
    const [semester, setSemester] = useState(filters?.semester || '');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Component Manager Modal
    const [managingSession, setManagingSession] = useState(null);
    const [editingComponent, setEditingComponent] = useState(null);
    const [deletingComponent, setDeletingComponent] = useState(null);
    const [isDeletingComponent, setIsDeletingComponent] = useState(false);

    const today = new Date().toISOString().slice(0, 10);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        classroom_id: classrooms[0]?.id || '',
        subject_id: subjects[0]?.id || '',
        assessment_category_id: '',
        learning_objective_id: '',
        teacher_id: '',
        custom_teacher_name: '',
        assessment_type: 'Tugas',
        assessed_at: today,
        topic: '',
        score_max: '100.00',
        kkm: '78.00',
        session_weight: '1.00',
    });

    const compForm = useForm({
        title: '',
        weight_percentage: '100.00',
        sort_order: 1,
    });

    // Filter categories matching selected subject & classroom's academic year
    const availableCategories = useMemo(() => {
        const selectedClass = classrooms.find((c) => String(c.id) === String(data.classroom_id));
        return categories.filter((cat) => {
            const matchSubject = !data.subject_id || String(cat.subject_id) === String(data.subject_id);
            const matchYear = !selectedClass || String(cat.academic_year_id) === String(selectedClass.academic_year_id);
            return matchSubject && matchYear;
        });
    }, [categories, classrooms, data.classroom_id, data.subject_id]);

    // Filter TP matching selected subject, classroom grade_level, & academic year semester
    const availableTps = useMemo(() => {
        const selectedClass = classrooms.find((c) => String(c.id) === String(data.classroom_id));
        const targetSemester = selectedClass?.academic_year?.semester;
        return learningObjectives.filter((tp) => {
            const matchSubject = !data.subject_id || String(tp.subject_id) === String(data.subject_id);
            const matchGrade = !selectedClass || Number(tp.grade_level) === Number(selectedClass.grade_level);
            const matchSemester = !targetSemester || !tp.semester || tp.semester === targetSemester;
            return matchSubject && matchGrade && matchSemester;
        });
    }, [learningObjectives, classrooms, data.classroom_id, data.subject_id]);

    const selectedCategoryObj = categories.find((c) => String(c.id) === String(data.assessment_category_id));
    const isCatatanSelected = selectedCategoryObj?.code === 'CATATAN';

    const openCreateModal = () => {
        setEditingItem(null);
        clearErrors();
        const defaultClass = classrooms[0];
        const defaultSub = subjects[0];
        const defaultCat = categories.find(
            (c) =>
                (!defaultSub || String(c.subject_id) === String(defaultSub.id)) &&
                (!defaultClass || String(c.academic_year_id) === String(defaultClass.academic_year_id))
        );
        setData({
            classroom_id: defaultClass?.id || '',
            subject_id: defaultSub?.id || '',
            assessment_category_id: defaultCat?.id || '',
            learning_objective_id: '',
            teacher_id: teachers[0]?.id || '',
            custom_teacher_name: '',
            assessment_type: defaultCat?.code === 'CATATAN' ? 'Observasi Perilaku' : 'Tugas',
            assessed_at: today,
            topic: '',
            score_max: '100.00',
            kkm: '78.00',
            session_weight: '1.00',
        });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            classroom_id: item.classroom_id,
            subject_id: item.subject_id,
            assessment_category_id: item.assessment_category_id,
            learning_objective_id: item.learning_objective_id || '',
            teacher_id: item.teacher_id || '',
            custom_teacher_name: item.custom_teacher_name || '',
            assessment_type: item.assessment_type,
            assessed_at: item.assessed_at ? String(item.assessed_at).slice(0, 10) : today,
            topic: item.topic || '',
            score_max: item.score_max ?? '100.00',
            kkm: item.kkm ?? '78.00',
            session_weight: item.session_weight ?? '1.00',
        });
        setIsFormOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/academic/sessions/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/academic/sessions', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const openComponentModal = (sessionItem) => {
        setManagingSession(sessionItem);
        setEditingComponent(null);
        compForm.clearErrors();
        compForm.setData({
            title: '',
            weight_percentage: '100.00',
            sort_order: (sessionItem.components?.length || 0) + 1,
        });
    };

    const startEditComponent = (comp) => {
        setEditingComponent(comp);
        compForm.clearErrors();
        compForm.setData({
            title: comp.title,
            weight_percentage: comp.weight_percentage,
            sort_order: comp.sort_order,
        });
    };

    const handleComponentSubmit = (e) => {
        e.preventDefault();
        if (!managingSession) return;

        if (editingComponent) {
            compForm.put(`/academic/components/${editingComponent.id}`, {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingComponent(null);
                    setManagingSession(null);
                },
            });
        } else {
            compForm.post(`/academic/sessions/${managingSession.id}/components`, {
                preserveScroll: true,
                onSuccess: () => {
                    compForm.reset();
                    setManagingSession(null);
                },
            });
        }
    };

    const handleDeleteComponent = () => {
        if (!deletingComponent) return;
        setIsDeletingComponent(true);
        router.delete(`/academic/components/${deletingComponent.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setIsDeletingComponent(false);
                setDeletingComponent(null);
                setManagingSession(null);
            },
        });
    };

    const applyFilter = (nextSearch, nextClass, nextSub, nextCat, nextSem = semester) => {
        router.get(
            '/academic/sessions',
            {
                search: nextSearch,
                classroom_id: nextClass,
                subject_id: nextSub,
                category_code: nextCat,
                semester: nextSem,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/academic/sessions/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    const missingDeps = classrooms.length === 0 || subjects.length === 0 || categories.length === 0;

    return (
        <AppLayout
            title="Sesi & Komponen Penilaian"
            breadcrumbs={[
                { label: 'Akademik & Penilaian' },
                { label: 'Sesi & Komponen' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-sky-500/10 text-sky-500 ring-1 ring-sky-500/20">
                            <i className="ri-calendar-check-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Sesi & Komponen Penilaian</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Kelola header sesi penilaian/observasi kelas beserta kolom komponen skor dinamis untuk mode KOGNITIF.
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
                        <span>Buat Sesi Penilaian</span>
                    </button>
                </div>
            </div>

            {missingDeps && (
                <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-2.5">
                    <i className="ri-alert-line text-lg"></i>
                    <span>Pastikan Data Kelas, Mata Pelajaran, dan Kategori Penilaian di Master Data sudah terisi.</span>
                </div>
            )}

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
                        <SearchBar
                            value={search}
                            onChange={setSearch}
                            syncedValue={filters?.search || ''}
                            onSearch={(nextSearch) => applyFilter(nextSearch, classroomId, subjectId, categoryCode, semester)}
                            placeholder="Cari materi / jenis / guru..."
                            className="w-full sm:w-64"
                        />

                        <select
                            value={semester}
                            onChange={(e) => {
                                setSemester(e.target.value);
                                applyFilter(search, classroomId, subjectId, categoryCode, e.target.value);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Semester</option>
                            <option value="ganjil">Ganjil</option>
                            <option value="genap">Genap</option>
                        </select>

                        <select
                            value={classroomId}
                            onChange={(e) => {
                                setClassroomId(e.target.value);
                                applyFilter(search, e.target.value, subjectId, categoryCode, semester);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Kelas</option>
                            {classrooms.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.name} ({c.academic_year?.semester})
                                </option>
                            ))}
                        </select>

                        <select
                            value={subjectId}
                            onChange={(e) => {
                                setSubjectId(e.target.value);
                                applyFilter(search, classroomId, e.target.value, categoryCode, semester);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Mapel</option>
                            {subjects.map((s) => (
                                <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                            ))}
                        </select>

                        <select
                            value={categoryCode}
                            onChange={(e) => {
                                setCategoryCode(e.target.value);
                                applyFilter(search, classroomId, subjectId, e.target.value, semester);
                            }}
                            className="px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Mode</option>
                            <option value="KOGNITIF">KOGNITIF</option>
                            <option value="CATATAN">CATATAN</option>
                        </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{sessions.total}</span> sesi
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Tanggal & Kelas</th>
                                <th className="py-3.5 px-6">Mapel & Kategori</th>
                                <th className="py-3.5 px-6">Jenis, Materi & TP</th>
                                <th className="py-3.5 px-6">Komponen / Catatan</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {sessions.data.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-calendar-check-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada sesi penilaian.
                                    </td>
                                </tr>
                            ) : (
                                sessions.data.map((item) => {
                                    const isKognitif = item.assessment_category?.code === 'KOGNITIF';
                                    const teacherDisplay = item.teacher?.full_name || item.custom_teacher_name || '-';

                                    return (
                                        <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="py-4 px-6 align-top">
                                                <div className="font-bold text-slate-900 dark:text-white">
                                                    {item.classroom?.name || '-'}
                                                </div>
                                                <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                                                    {String(item.assessed_at).slice(0, 10)}
                                                </div>
                                                <div className="text-xs text-slate-400 mt-0.5 truncate max-w-[160px]" title={teacherDisplay}>
                                                    Guru: {teacherDisplay}
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 align-top">
                                                <div className="font-semibold text-slate-800 dark:text-slate-200">
                                                    {item.subject?.name || '-'}
                                                </div>
                                                <span
                                                    className={`inline-flex items-center mt-1 px-2 py-0.5 rounded-md font-mono text-[11px] font-bold border ${
                                                        isKognitif
                                                            ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-200/70 dark:border-sky-800/50'
                                                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-800/50'
                                                    }`}
                                                >
                                                    {item.assessment_category?.code}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 align-top max-w-xs">
                                                <div className="font-semibold text-slate-900 dark:text-white">
                                                    {item.assessment_type}
                                                </div>
                                                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                                    {item.topic || <span className="italic">Tanpa materi</span>}
                                                </div>
                                                <div className="mt-1 text-xs">
                                                    {item.learning_objective ? (
                                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-300 font-medium">
                                                            {item.learning_objective.code}: {item.learning_objective.title}
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400 italic">TP: Tidak Perlu</span>
                                                    )}
                                                </div>
                                                {isKognitif && (
                                                    <div className="text-[11px] text-slate-400 mt-1 font-mono">
                                                        Max: {item.score_max} • KKM: {item.kkm} • Bobot: {item.session_weight}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-4 px-6 align-top">
                                                {isKognitif ? (
                                                    <div className="space-y-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openComponentModal(item)}
                                                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/50 hover:bg-indigo-100 transition-colors"
                                                        >
                                                            <i className="ri-layout-column-line"></i>
                                                            <span>{item.components_count} Komponen</span>
                                                        </button>
                                                        <div>
                                                            <Link
                                                                href={`/academic/grades?session_id=${item.id}`}
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                                                            >
                                                                <i className="ri-edit-box-line"></i>
                                                                <span>Input Nilai</span>
                                                            </Link>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-1.5">
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                            {item.behavior_notes_count} catatan
                                                        </span>
                                                        <div>
                                                            <Link
                                                                href={`/academic/behavior-notes?session_id=${item.id}`}
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400 hover:underline"
                                                            >
                                                                <i className="ri-chat-new-line"></i>
                                                                <span>Isi Catatan</span>
                                                            </Link>
                                                        </div>
                                                    </div>
                                                )}
                                            </td>
                                            <td className="py-4 px-6 align-top text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        className="p-2 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-900/30 transition-colors"
                                                        title="Edit Sesi"
                                                    >
                                                        <i className="ri-edit-line text-lg"></i>
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeletingItem(item)}
                                                        className="p-2 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                                                        title="Hapus Sesi"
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

                <Pagination paginator={sessions} />
            </div>

            {/* Create / Edit Session Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Sesi Penilaian' : 'Buat Sesi Penilaian Baru'}
                subtitle="Untuk mode KOGNITIF, 1 kolom komponen nilai awal akan otomatis dibuat."
                maxWidth="max-w-2xl"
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
                                    <option key={c.id} value={c.id}>
                                        {c.name} ({c.academic_year?.name} {c.academic_year?.semester})
                                    </option>
                                ))}
                            </select>
                            {errors.classroom_id && <p className="text-xs text-red-500 mt-1">{errors.classroom_id}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Mata Pelajaran <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={data.subject_id}
                                onChange={(e) => setData('subject_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Mapel --</option>
                                {subjects.map((s) => (
                                    <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                                ))}
                            </select>
                            {errors.subject_id && <p className="text-xs text-red-500 mt-1">{errors.subject_id}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Kategori Penilaian <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={data.assessment_category_id}
                                onChange={(e) => setData('assessment_category_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Kategori --</option>
                                {availableCategories.map((cat) => (
                                    <option key={cat.id} value={cat.id}>
                                        [{cat.code}] {cat.name}
                                    </option>
                                ))}
                            </select>
                            {availableCategories.length === 0 && (
                                <p className="text-xs text-amber-500 mt-1">
                                    Belum ada kategori untuk kombinasi mapel & tahun ajaran kelas ini.
                                </p>
                            )}
                            {errors.assessment_category_id && <p className="text-xs text-red-500 mt-1">{errors.assessment_category_id}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Tujuan Pembelajaran (TP)
                            </label>
                            <select
                                value={data.learning_objective_id}
                                onChange={(e) => setData('learning_objective_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            >
                                <option value="">Tidak Perlu</option>
                                {availableTps.map((tp) => (
                                    <option key={tp.id} value={tp.id}>
                                        {tp.code} - {tp.title}
                                    </option>
                                ))}
                            </select>
                            {errors.learning_objective_id && <p className="text-xs text-red-500 mt-1">{errors.learning_objective_id}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Jenis Penilaian <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={data.assessment_type}
                                onChange={(e) => setData('assessment_type', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                {assessmentTypes.map((type) => (
                                    <option key={type} value={type}>{type}</option>
                                ))}
                            </select>
                            {errors.assessment_type && <p className="text-xs text-red-500 mt-1">{errors.assessment_type}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Tanggal Penilaian <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={data.assessed_at}
                                onChange={(e) => setData('assessed_at', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            />
                            {errors.assessed_at && <p className="text-xs text-red-500 mt-1">{errors.assessed_at}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Guru Pengampu
                            </label>
                            <select
                                value={data.teacher_id}
                                onChange={(e) => setData('teacher_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            >
                                <option value="">-- Pilih / Ketik Manual --</option>
                                {teachers.map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.teacher_code ? `[${t.teacher_code}] ` : ''}{t.full_name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Nama Guru Manual <span className="text-xs font-normal text-slate-400">(Opsional)</span>
                            </label>
                            <input
                                type="text"
                                value={data.custom_teacher_name}
                                onChange={(e) => setData('custom_teacher_name', e.target.value)}
                                placeholder="Jika guru belum terdaftar"
                                maxLength={150}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Materi Pembelajaran <span className="text-xs font-normal text-slate-400">(Opsional)</span>
                        </label>
                        <input
                            type="text"
                            value={data.topic}
                            onChange={(e) => setData('topic', e.target.value)}
                            placeholder="Contoh: Algoritma & Dekomposisi Masalah"
                            maxLength={255}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        />
                    </div>

                    {!isCatatanSelected && (
                        <div className="grid grid-cols-3 gap-4 p-4 rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700">
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    Skor Maksimal
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="1"
                                    value={data.score_max}
                                    onChange={(e) => setData('score_max', e.target.value)}
                                    className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    KKM
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    max="100"
                                    value={data.kkm}
                                    onChange={(e) => setData('kkm', e.target.value)}
                                    className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                    Bobot Sesi
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={data.session_weight}
                                    onChange={(e) => setData('session_weight', e.target.value)}
                                    className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                />
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsFormOpen(false)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={processing}
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25 disabled:opacity-50 inline-flex items-center gap-2"
                        >
                            {processing && <i className="ri-loader-4-line animate-spin"></i>}
                            <span>{editingItem ? 'Simpan Perubahan' : 'Simpan Sesi'}</span>
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Manage Assessment Components Modal (assessment_components) */}
            <Modal
                isOpen={Boolean(managingSession)}
                onClose={() => setManagingSession(null)}
                title={managingSession ? `Komponen Nilai: ${managingSession.classroom?.name} • ${managingSession.assessment_type}` : 'Komponen Nilai'}
                subtitle="Atur kolom penilaian dinamis (urutan menentukan mapping paste multi-kolom Excel)."
                maxWidth="max-w-xl"
            >
                {managingSession && (
                    <div className="space-y-5">
                        <div className="border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
                            {(managingSession.components || []).length === 0 ? (
                                <div className="py-6 text-center text-sm text-slate-400">
                                    Belum ada komponen nilai pada sesi ini.
                                </div>
                            ) : (
                                managingSession.components.map((comp) => (
                                    <div key={comp.id} className="px-4 py-3 flex items-center justify-between gap-3">
                                        <div>
                                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                                                <span className="font-mono text-xs text-sky-500 mr-2">#{comp.sort_order}</span>
                                                {comp.title}
                                            </div>
                                            <div className="text-xs text-slate-400 font-mono">
                                                Bobot: {comp.weight_percentage}%
                                            </div>
                                        </div>
                                        <div className="inline-flex items-center gap-1">
                                            <button
                                                type="button"
                                                onClick={() => startEditComponent(comp)}
                                                className="p-1.5 rounded-lg text-sky-500 hover:bg-sky-50 dark:hover:bg-sky-900/30"
                                                title="Edit Komponen"
                                            >
                                                <i className="ri-edit-line"></i>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setDeletingComponent(comp)}
                                                className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30"
                                                title="Hapus Komponen"
                                            >
                                                <i className="ri-delete-bin-line"></i>
                                            </button>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>

                        <form onSubmit={handleComponentSubmit} className="p-4 rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 space-y-3">
                            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                {editingComponent ? `Edit Komponen: ${editingComponent.title}` : 'Tambah Komponen Baru'}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                                <div className="sm:col-span-2">
                                    <input
                                        type="text"
                                        value={compForm.data.title}
                                        onChange={(e) => compForm.setData('title', e.target.value)}
                                        placeholder="Judul (mis. Score Tugas 1)"
                                        className="w-full px-3 py-2 text-sm rounded-lg bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                        required
                                    />
                                </div>
                                <div>
                                    <input
                                        type="number"
                                        step="0.01"
                                        min="0"
                                        max="100"
                                        value={compForm.data.weight_percentage}
                                        onChange={(e) => compForm.setData('weight_percentage', e.target.value)}
                                        placeholder="Bobot %"
                                        className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                        required
                                    />
                                </div>
                                <div>
                                    <input
                                        type="number"
                                        min="1"
                                        value={compForm.data.sort_order}
                                        onChange={(e) => compForm.setData('sort_order', e.target.value)}
                                        placeholder="Urutan"
                                        className="w-full px-3 py-2 text-sm font-mono rounded-lg bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                        required
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2">
                                {editingComponent && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingComponent(null);
                                            compForm.reset();
                                        }}
                                        className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                                    >
                                        Batal Edit
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={compForm.processing}
                                    className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-sky-500 hover:bg-sky-600 text-white"
                                >
                                    {editingComponent ? 'Simpan Komponen' : 'Tambah Komponen'}
                                </button>
                            </div>
                        </form>
                    </div>
                )}
            </Modal>

            <DeleteConfirmModal
                isOpen={Boolean(deletingItem)}
                onClose={() => setDeletingItem(null)}
                onConfirm={handleDelete}
                processing={isDeleting}
                itemName={deletingItem ? `${deletingItem.classroom?.name} • ${deletingItem.subject?.name} (${deletingItem.assessment_type})` : ''}
                description="Menghapus sesi penilaian akan menghapus seluruh komponen nilai dan catatan perilaku terkait."
            />

            <DeleteConfirmModal
                isOpen={Boolean(deletingComponent)}
                onClose={() => setDeletingComponent(null)}
                onConfirm={handleDeleteComponent}
                processing={isDeletingComponent}
                itemName={deletingComponent ? deletingComponent.title : ''}
                description="Seluruh nilai siswa pada kolom komponen ini akan ikut terhapus."
            />
        </AppLayout>
    );
}
