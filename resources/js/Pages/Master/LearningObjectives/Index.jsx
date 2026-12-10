import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';
import SearchBar from '../../../components/molecules/SearchBar';

export default function LearningObjectivesIndex({ learningObjectives, subjects, filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [subjectId, setSubjectId] = useState(filters?.subject_id || '');
    const [gradeLevel, setGradeLevel] = useState(filters?.grade_level || '');
    const [semester, setSemester] = useState(filters?.semester || '');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const defaultSubjectId = subjects[0]?.id || '';

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        subject_id: defaultSubjectId,
        grade_level: 10,
        semester: 'ganjil',
        code: '',
        title: '',
        description: '',
    });

    const openCreateModal = () => {
        setEditingItem(null);
        clearErrors();
        reset();
        setData({
            subject_id: defaultSubjectId,
            grade_level: 10,
            semester: semester || 'ganjil',
            code: '',
            title: '',
            description: '',
        });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            subject_id: item.subject_id,
            grade_level: item.grade_level,
            semester: item.semester || 'ganjil',
            code: item.code,
            title: item.title,
            description: item.description || '',
        });
        setIsFormOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/master/learning-objectives/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/master/learning-objectives', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const applyFilter = (nextSearch, nextSubject, nextGrade, nextSemester) => {
        router.get(
            '/master/learning-objectives',
            {
                search: nextSearch,
                subject_id: nextSubject,
                grade_level: nextGrade,
                semester: nextSemester,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/master/learning-objectives/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    return (
        <AppLayout
            title="Tujuan Pembelajaran (TP)"
            breadcrumbs={[
                { label: 'Master Data' },
                { label: 'Tujuan Pembelajaran' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-violet-500/10 text-violet-500 ring-1 ring-violet-500/20">
                            <i className="ri-focus-2-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Tujuan Pembelajaran (TP)</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Kelola kode, judul, semester (ganjil/genap), dan deskripsi TP per mata pelajaran & tingkat kelas.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        disabled={subjects.length === 0}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors shrink-0"
                    >
                        <i className="ri-add-line text-lg"></i>
                        <span>Tambah TP</span>
                    </button>
                </div>
            </div>

            {subjects.length === 0 && (
                <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-2.5">
                    <i className="ri-alert-line text-lg"></i>
                    <span>Belum ada Mata Pelajaran. Buat Mata Pelajaran terlebih dahulu di menu Prioritas 1.</span>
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
                            onSearch={(nextSearch) => applyFilter(nextSearch, subjectId, gradeLevel, semester)}
                            placeholder="Cari kode, judul, atau mapel TP..."
                            className="w-full sm:w-64"
                        />

                        <select
                            value={semester}
                            onChange={(e) => {
                                setSemester(e.target.value);
                                applyFilter(search, subjectId, gradeLevel, e.target.value);
                            }}
                            className="px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 outline-none text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Semester</option>
                            <option value="ganjil">Semester Ganjil</option>
                            <option value="genap">Semester Genap</option>
                        </select>

                        <select
                            value={subjectId}
                            onChange={(e) => {
                                setSubjectId(e.target.value);
                                applyFilter(search, e.target.value, gradeLevel, semester);
                            }}
                            className="px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 outline-none text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Mapel</option>
                            {subjects.map((sub) => (
                                <option key={sub.id} value={sub.id}>
                                    {sub.code} - {sub.name}
                                </option>
                            ))}
                        </select>

                        <select
                            value={gradeLevel}
                            onChange={(e) => {
                                setGradeLevel(e.target.value);
                                applyFilter(search, subjectId, e.target.value, semester);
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
                        Total: <span className="font-bold text-slate-800 dark:text-white">{learningObjectives.total}</span> TP
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Kode</th>
                                <th className="py-3.5 px-6">Mapel, Tingkat & Semester</th>
                                <th className="py-3.5 px-6">Judul & Deskripsi TP</th>
                                <th className="py-3.5 px-6">Penggunaan</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {learningObjectives.data.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-focus-2-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada data Tujuan Pembelajaran.
                                    </td>
                                </tr>
                            ) : (
                                learningObjectives.data.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-4 px-6 align-top">
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg font-mono text-xs font-bold bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-300 border border-violet-200/70 dark:border-violet-800/50">
                                                {item.code}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 align-top">
                                            <div className="font-semibold text-slate-800 dark:text-slate-200">
                                                {item.subject?.name || '-'}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                                <span className="text-xs text-slate-400">
                                                    {item.subject?.code} • Kelas {item.grade_level}
                                                </span>
                                                <span
                                                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize border ${
                                                        item.semester === 'ganjil'
                                                            ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200/70 dark:border-sky-800/50'
                                                            : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200/70 dark:border-indigo-800/50'
                                                    }`}
                                                >
                                                    {item.semester}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 max-w-md">
                                            <div className="font-semibold text-slate-900 dark:text-white">
                                                {item.title}
                                            </div>
                                            {item.description && (
                                                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                                                    {item.description}
                                                </p>
                                            )}
                                        </td>
                                        <td className="py-4 px-6 align-top text-xs text-slate-500 dark:text-slate-400">
                                            {item.assessment_sessions_count} sesi • {item.student_tp_points_count} log poin
                                        </td>
                                        <td className="py-4 px-6 align-top text-right">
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

                <Pagination paginator={learningObjectives} />
            </div>

            {/* Create / Edit Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Tujuan Pembelajaran' : 'Tambah Tujuan Pembelajaran'}
                subtitle="Setiap poin keaktifan siswa dan kolom Daftar Nilai akan mengikuti semester TP ini."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Mata Pelajaran <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={data.subject_id}
                                onChange={(e) => setData('subject_id', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Mapel --</option>
                                {subjects.map((sub) => (
                                    <option key={sub.id} value={sub.id}>
                                        {sub.code} - {sub.name}
                                    </option>
                                ))}
                            </select>
                            {errors.subject_id && <p className="text-xs text-red-500 mt-1">{errors.subject_id}</p>}
                        </div>

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Tingkat <span className="text-red-500">*</span>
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

                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Semester <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={data.semester}
                                onChange={(e) => setData('semester', e.target.value)}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                required
                            >
                                <option value="ganjil">Ganjil</option>
                                <option value="genap">Genap</option>
                            </select>
                            {errors.semester && <p className="text-xs text-red-500 mt-1">{errors.semester}</p>}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Kode TP <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={data.code}
                                onChange={(e) => setData('code', e.target.value.toUpperCase())}
                                placeholder="Contoh: TP-1"
                                maxLength={30}
                                className="w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                required
                            />
                            {errors.code && <p className="text-xs text-red-500 mt-1">{errors.code}</p>}
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                                Judul TP <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={data.title}
                                onChange={(e) => setData('title', e.target.value)}
                                placeholder="Contoh: Berpikir Komputasi"
                                maxLength={150}
                                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                required
                            />
                            {errors.title && <p className="text-xs text-red-500 mt-1">{errors.title}</p>}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Deskripsi <span className="text-xs font-normal text-slate-400">(Opsional)</span>
                        </label>
                        <textarea
                            rows={3}
                            value={data.description}
                            onChange={(e) => setData('description', e.target.value)}
                            placeholder="Penjelasan capaian kompetensi peserta didik pada TP ini..."
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white resize-none"
                        />
                        {errors.description && <p className="text-xs text-red-500 mt-1">{errors.description}</p>}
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

            <DeleteConfirmModal
                isOpen={Boolean(deletingItem)}
                onClose={() => setDeletingItem(null)}
                onConfirm={handleDelete}
                processing={isDeleting}
                itemName={deletingItem ? `${deletingItem.code}: ${deletingItem.title}` : ''}
                description="Menghapus TP ini akan menghapus catatan poin TP terkait serta melepas tautannya pada sesi penilaian."
            />
        </AppLayout>
    );
}
