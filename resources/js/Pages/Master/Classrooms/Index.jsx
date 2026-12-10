import { useMemo, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';
import SearchBar from '../../../components/molecules/SearchBar';

export default function ClassroomsIndex({ classrooms, allClassrooms = [], academicYears, students, filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [academicYearId, setAcademicYearId] = useState(filters?.academic_year_id || '');
    const [gradeLevel, setGradeLevel] = useState(filters?.grade_level || '');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Modal Salin Kelas dari Periode Sebelumnya
    const [isCopyOpen, setIsCopyOpen] = useState(false);

    // Modal Anggota Siswa (classroom_student pivot)
    const [managingClassroom, setManagingClassroom] = useState(null);
    const [studentSearch, setStudentSearch] = useState('');
    const [selectedStudentIds, setSelectedStudentIds] = useState([]);
    const [isSyncingStudents, setIsSyncingStudents] = useState(false);

    const defaultAcademicYearId = academicYears.find((ay) => ay.is_active)?.id || academicYears[0]?.id || '';

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        academic_year_id: defaultAcademicYearId,
        name: '',
        grade_level: 10,
    });

    const copyForm = useForm({
        source_academic_year_id: '',
        target_academic_year_id: '',
        classroom_ids: [],
        copy_students: true,
    });

    const sourceClassrooms = useMemo(() => {
        if (!copyForm.data.source_academic_year_id) return [];
        return allClassrooms.filter(
            (c) => String(c.academic_year_id) === String(copyForm.data.source_academic_year_id)
        );
    }, [allClassrooms, copyForm.data.source_academic_year_id]);

    const openCopyModal = () => {
        copyForm.clearErrors();
        const yearWithClasses = academicYears.find((ay) =>
            allClassrooms.some((c) => Number(c.academic_year_id) === Number(ay.id))
        ) || academicYears[0];
        const otherYear = academicYears.find((ay) => ay.id !== yearWithClasses?.id) || academicYears[0];

        const initialSourceId = yearWithClasses?.id || '';
        const initialIds = allClassrooms
            .filter((c) => String(c.academic_year_id) === String(initialSourceId))
            .map((c) => c.id);

        copyForm.setData({
            source_academic_year_id: initialSourceId,
            target_academic_year_id: otherYear?.id || '',
            classroom_ids: initialIds,
            copy_students: true,
        });
        setIsCopyOpen(true);
    };

    const handleSourceYearChange = (nextSourceId) => {
        const nextIds = allClassrooms
            .filter((c) => String(c.academic_year_id) === String(nextSourceId))
            .map((c) => c.id);

        copyForm.setData((prev) => ({
            ...prev,
            source_academic_year_id: nextSourceId,
            classroom_ids: nextIds,
        }));
    };

    const toggleCopyClassroom = (id) => {
        copyForm.setData(
            'classroom_ids',
            copyForm.data.classroom_ids.includes(id)
                ? copyForm.data.classroom_ids.filter((item) => item !== id)
                : [...copyForm.data.classroom_ids, id]
        );
    };

    const handleCopySubmit = (e) => {
        e.preventDefault();
        copyForm.post('/master/classrooms/copy', {
            onSuccess: () => setIsCopyOpen(false),
        });
    };

    const openCreateModal = () => {
        setEditingItem(null);
        clearErrors();
        reset();
        setData({
            academic_year_id: defaultAcademicYearId,
            name: '',
            grade_level: 10,
        });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            academic_year_id: item.academic_year_id,
            name: item.name,
            grade_level: item.grade_level,
        });
        setIsFormOpen(true);
    };

    const openStudentsModal = (classroom) => {
        setManagingClassroom(classroom);
        setStudentSearch('');
        setSelectedStudentIds((classroom.students || []).map((s) => s.id));
    };

    const toggleStudentSelection = (studentId) => {
        setSelectedStudentIds((prev) =>
            prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]
        );
    };

    const filteredStudents = useMemo(() => {
        const q = studentSearch.trim().toLowerCase();
        if (!q) return students;
        return students.filter(
            (s) => s.full_name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
        );
    }, [students, studentSearch]);

    const handleSyncStudents = (e) => {
        e.preventDefault();
        if (!managingClassroom) return;
        setIsSyncingStudents(true);
        router.put(
            `/master/classrooms/${managingClassroom.id}/students`,
            { student_ids: selectedStudentIds },
            {
                onFinish: () => {
                    setIsSyncingStudents(false);
                    setManagingClassroom(null);
                },
            }
        );
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/master/classrooms/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/master/classrooms', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const applyFilter = (nextSearch, nextYear, nextGrade) => {
        router.get(
            '/master/classrooms',
            {
                search: nextSearch,
                academic_year_id: nextYear,
                grade_level: nextGrade,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleSearch = (e) => {
        e.preventDefault();
        applyFilter(search, academicYearId, gradeLevel);
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/master/classrooms/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    return (
        <AppLayout
            title="Data Kelas"
            breadcrumbs={[
                { label: 'Master Data' },
                { label: 'Data Kelas' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-sky-500/10 text-sky-500 ring-1 ring-sky-500/20">
                            <i className="ri-building-2-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Master Data Kelas & Anggota</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Kelola rombongan belajar per tahun ajaran dan penempatan siswa ke kelas.
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={openCopyModal}
                            disabled={academicYears.length < 2 || allClassrooms.length === 0}
                            title={academicYears.length < 2 ? 'Butuh minimal 2 periode tahun ajaran/semester' : 'Salin kelas dari periode sebelumnya'}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 disabled:opacity-50 text-sm font-semibold transition-colors"
                        >
                            <i className="ri-file-copy-line text-lg"></i>
                            <span>Salin Kelas</span>
                        </button>

                        <button
                            type="button"
                            onClick={openCreateModal}
                            disabled={academicYears.length === 0}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors"
                        >
                            <i className="ri-add-line text-lg"></i>
                            <span>Tambah Kelas</span>
                        </button>
                    </div>
                </div>
            </div>

            {academicYears.length === 0 && (
                <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-2.5">
                    <i className="ri-alert-line text-lg"></i>
                    <span>Belum ada data Tahun Ajaran. Buat Tahun Ajaran terlebih dahulu di menu Prioritas 1.</span>
                </div>
            )}

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
                        <SearchBar
                            value={search}
                            onChange={setSearch}
                            syncedValue={filters?.search || ''}
                            onSearch={(nextSearch) => applyFilter(nextSearch, academicYearId, gradeLevel)}
                            placeholder="Cari nama kelas atau tahun ajaran..."
                            className="w-full sm:w-64"
                        />

                        <select
                            value={academicYearId}
                            onChange={(e) => {
                                setAcademicYearId(e.target.value);
                                applyFilter(search, e.target.value, gradeLevel);
                            }}
                            className="px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 outline-none text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Tahun Ajaran</option>
                            {academicYears.map((ay) => (
                                <option key={ay.id} value={ay.id}>
                                    {ay.name} ({ay.semester}) {ay.is_active ? '• Aktif' : ''}
                                </option>
                            ))}
                        </select>

                        <select
                            value={gradeLevel}
                            onChange={(e) => {
                                setGradeLevel(e.target.value);
                                applyFilter(search, academicYearId, e.target.value);
                            }}
                            className="px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 outline-none text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Tingkat</option>
                            <option value="10">Kelas 10</option>
                            <option value="11">Kelas 11</option>
                            <option value="12">Kelas 12</option>
                        </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{classrooms.total}</span> kelas
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Nama Kelas</th>
                                <th className="py-3.5 px-6">Tingkat</th>
                                <th className="py-3.5 px-6">Tahun Ajaran</th>
                                <th className="py-3.5 px-6">Anggota Siswa</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {classrooms.data.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-building-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada data kelas.
                                    </td>
                                </tr>
                            ) : (
                                classrooms.data.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-4 px-6 font-bold text-slate-900 dark:text-white">
                                            {item.name}
                                        </td>
                                        <td className="py-4 px-6">
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/50">
                                                Tingkat {item.grade_level}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 text-slate-700 dark:text-slate-300">
                                            {item.academic_year ? (
                                                <span className="inline-flex items-center gap-1.5">
                                                    <span>{item.academic_year.name}</span>
                                                    <span className="text-xs capitalize text-slate-400">
                                                        ({item.academic_year.semester})
                                                    </span>
                                                    {item.academic_year.is_active && (
                                                        <span className="w-2 h-2 rounded-full bg-emerald-500" title="Periode Aktif"></span>
                                                    )}
                                                </span>
                                            ) : (
                                                '-'
                                            )}
                                        </td>
                                        <td className="py-4 px-6">
                                            <button
                                                type="button"
                                                onClick={() => openStudentsModal(item)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
                                            >
                                                <i className="ri-group-line"></i>
                                                <span>{item.students_count} Siswa • Kelola</span>
                                            </button>
                                        </td>
                                        <td className="py-4 px-6 text-right">
                                            <div className="inline-flex items-center gap-1.5">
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

                <Pagination paginator={classrooms} />
            </div>

            {/* Create / Edit Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Data Kelas' : 'Tambah Data Kelas'}
                subtitle="Kelas terikat pada satu periode tahun ajaran."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Tahun Ajaran <span className="text-red-500">*</span>
                        </label>
                        <select
                            value={data.academic_year_id}
                            onChange={(e) => setData('academic_year_id', e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            required
                        >
                            <option value="">-- Pilih Tahun Ajaran --</option>
                            {academicYears.map((ay) => (
                                <option key={ay.id} value={ay.id}>
                                    {ay.name} - {ay.semester} {ay.is_active ? '(Aktif)' : ''}
                                </option>
                            ))}
                        </select>
                        {errors.academic_year_id && <p className="text-xs text-red-500 mt-1">{errors.academic_year_id}</p>}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Nama Kelas <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={data.name}
                                onChange={(e) => setData('name', e.target.value)}
                                placeholder="Contoh: X-1, XI-3"
                                maxLength={30}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                required
                            />
                            {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Tingkat (Grade) <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={15}
                                value={data.grade_level}
                                onChange={(e) => setData('grade_level', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                required
                            />
                            {errors.grade_level && <p className="text-xs text-red-500 mt-1">{errors.grade_level}</p>}
                        </div>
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

            {/* Manage Classroom Students Modal */}
            <Modal
                isOpen={Boolean(managingClassroom)}
                onClose={() => setManagingClassroom(null)}
                title={managingClassroom ? `Anggota Kelas ${managingClassroom.name}` : 'Anggota Kelas'}
                subtitle={`Pilih siswa aktif yang tergabung di kelas ini (${selectedStudentIds.length} dipilih).`}
                maxWidth="max-w-xl"
            >
                <form onSubmit={handleSyncStudents} className="space-y-4">
                    <div className="flex items-center gap-2">
                        <div className="relative flex-1">
                            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                            <input
                                type="text"
                                value={studentSearch}
                                onChange={(e) => setStudentSearch(e.target.value)}
                                placeholder="Filter siswa berdasarkan nama atau NIS..."
                                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 outline-none text-slate-900 dark:text-white"
                            />
                        </div>
                        <button
                            type="button"
                            onClick={() => setSelectedStudentIds(students.map((s) => s.id))}
                            className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            Pilih Semua
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelectedStudentIds([])}
                            className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                        >
                            Kosongkan
                        </button>
                    </div>

                    <div className="max-h-72 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                        {filteredStudents.length === 0 ? (
                            <div className="py-8 text-center text-sm text-slate-400">
                                Tidak ada siswa aktif yang tersedia.
                            </div>
                        ) : (
                            filteredStudents.map((student) => {
                                const checked = selectedStudentIds.includes(student.id);
                                return (
                                    <label
                                        key={student.id}
                                        className={`flex items-center justify-between gap-3 px-4 py-2.5 cursor-pointer transition-colors ${
                                            checked
                                                ? 'bg-sky-50/70 dark:bg-sky-950/30'
                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={() => toggleStudentSelection(student.id)}
                                                className="w-4 h-4 rounded text-sky-500 focus:ring-sky-500"
                                            />
                                            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                                                {student.full_name}
                                            </span>
                                        </div>
                                        <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                                            {student.nis}
                                        </span>
                                    </label>
                                );
                            })
                        )}
                    </div>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={() => setManagingClassroom(null)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={isSyncingStudents}
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25 disabled:opacity-50 transition-colors inline-flex items-center gap-2"
                        >
                            {isSyncingStudents && <i className="ri-loader-4-line animate-spin"></i>}
                            <span>Simpan Anggota Kelas</span>
                        </button>
                    </div>
                </form>
            </Modal>

            <DeleteConfirmModal
                isOpen={Boolean(deletingItem)}
                onClose={() => setDeletingItem(null)}
                onConfirm={handleDelete}
                processing={isDeleting}
                itemName={deletingItem ? deletingItem.name : ''}
                description="Menghapus kelas akan menghapus penempatan siswa dan sesi penilaian pada kelas ini."
            />

            {/* Copy Classrooms From Previous Period Modal */}
            <Modal
                isOpen={isCopyOpen}
                onClose={() => setIsCopyOpen(false)}
                title="Salin Data Kelas ke Periode Lain"
                subtitle="Gandakan daftar kelas (beserta anggota siswanya) misalnya dari Semester Ganjil ke Genap."
                maxWidth="max-w-xl"
            >
                <form onSubmit={handleCopySubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                Dari Periode Sumber <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={copyForm.data.source_academic_year_id}
                                onChange={(e) => handleSourceYearChange(e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Sumber --</option>
                                {academicYears.map((ay) => {
                                    const count = allClassrooms.filter(
                                        (c) => Number(c.academic_year_id) === Number(ay.id)
                                    ).length;
                                    return (
                                        <option key={ay.id} value={ay.id}>
                                            {ay.name} ({ay.semester}) • {count} kelas
                                        </option>
                                    );
                                })}
                            </select>
                            {copyForm.errors.source_academic_year_id && (
                                <p className="text-xs text-red-500 mt-1">{copyForm.errors.source_academic_year_id}</p>
                            )}
                        </div>

                        <div>
                            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                                Ke Periode Tujuan <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={copyForm.data.target_academic_year_id}
                                onChange={(e) => copyForm.setData('target_academic_year_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Tujuan --</option>
                                {academicYears.map((ay) => (
                                    <option
                                        key={ay.id}
                                        value={ay.id}
                                        disabled={String(ay.id) === String(copyForm.data.source_academic_year_id)}
                                    >
                                        {ay.name} ({ay.semester}) {ay.is_active ? '• Aktif' : ''}
                                    </option>
                                ))}
                            </select>
                            {copyForm.errors.target_academic_year_id && (
                                <p className="text-xs text-red-500 mt-1">{copyForm.errors.target_academic_year_id}</p>
                            )}
                        </div>
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                Pilih Kelas yang Akan Disalin ({copyForm.data.classroom_ids.length}/{sourceClassrooms.length})
                            </label>
                            <div className="flex items-center gap-2 text-xs">
                                <button
                                    type="button"
                                    onClick={() => copyForm.setData('classroom_ids', sourceClassrooms.map((c) => c.id))}
                                    className="font-semibold text-sky-500 hover:underline"
                                >
                                    Pilih Semua
                                </button>
                                <span className="text-slate-300">|</span>
                                <button
                                    type="button"
                                    onClick={() => copyForm.setData('classroom_ids', [])}
                                    className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                >
                                    Kosongkan
                                </button>
                            </div>
                        </div>

                        <div className="max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/60 dark:bg-[#101c22]">
                            {sourceClassrooms.length === 0 ? (
                                <div className="py-6 text-center text-sm text-slate-400">
                                    Periode sumber ini belum memiliki kelas.
                                </div>
                            ) : (
                                sourceClassrooms.map((cls) => {
                                    const checked = copyForm.data.classroom_ids.includes(cls.id);
                                    return (
                                        <label
                                            key={cls.id}
                                            className={`flex items-center justify-between px-4 py-2.5 cursor-pointer transition-colors ${
                                                checked
                                                    ? 'bg-sky-50/70 dark:bg-sky-950/30'
                                                    : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                                            }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={() => toggleCopyClassroom(cls.id)}
                                                    className="w-4 h-4 rounded text-sky-500 focus:ring-sky-500"
                                                />
                                                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                                                    {cls.name}
                                                </span>
                                                <span className="text-xs text-slate-400">Tingkat {cls.grade_level}</span>
                                            </div>
                                            <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                {cls.students_count} siswa
                                            </span>
                                        </label>
                                    );
                                })
                            )}
                        </div>
                        {copyForm.errors.classroom_ids && (
                            <p className="text-xs text-red-500 mt-1">{copyForm.errors.classroom_ids}</p>
                        )}
                    </div>

                    <label className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={copyForm.data.copy_students}
                            onChange={(e) => copyForm.setData('copy_students', e.target.checked)}
                            className="w-4 h-4 rounded text-sky-500 focus:ring-sky-500"
                        />
                        <div>
                            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                                Ikut salin anggota siswa tiap kelas
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                Otomatis mendaftarkan siswa yang sama ke kelas baru di periode tujuan.
                            </div>
                        </div>
                    </label>

                    <div className="flex items-center justify-end gap-2.5 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsCopyOpen(false)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={copyForm.processing || copyForm.data.classroom_ids.length === 0}
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25 disabled:opacity-50 inline-flex items-center gap-2"
                        >
                            {copyForm.processing && <i className="ri-loader-4-line animate-spin"></i>}
                            <span>Salin {copyForm.data.classroom_ids.length} Kelas</span>
                        </button>
                    </div>
                </form>
            </Modal>
        </AppLayout>
    );
}
