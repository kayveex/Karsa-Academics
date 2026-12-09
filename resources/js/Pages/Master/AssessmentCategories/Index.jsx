import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';

const CATEGORY_PRESETS = {
    KOGNITIF: {
        defaultName: 'Tugas & Kognitif',
        inputType: 'numeric',
        raporWeight: '100.00%',
        hint: 'Penilaian angka (skor numerik) dengan bobot rapor 100%.',
    },
    CATATAN: {
        defaultName: 'Catatan Perilaku Siswa',
        inputType: 'note_only',
        raporWeight: '0.00%',
        hint: 'Catatan observasi sikap/perilaku siswa di kelas tanpa bobot angka rapor.',
    },
};

export default function AssessmentCategoriesIndex({ categories, subjects, academicYears, filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [subjectId, setSubjectId] = useState(filters?.subject_id || '');
    const [academicYearId, setAcademicYearId] = useState(filters?.academic_year_id || '');

    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const defaultSubjectId = subjects[0]?.id || '';
    const defaultAcademicYearId = academicYears.find((ay) => ay.is_active)?.id || academicYears[0]?.id || '';

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        subject_id: defaultSubjectId,
        academic_year_id: defaultAcademicYearId,
        code: 'KOGNITIF',
        name: CATEGORY_PRESETS.KOGNITIF.defaultName,
    });

    const openCreateModal = () => {
        setEditingItem(null);
        clearErrors();
        reset();
        setData({
            subject_id: defaultSubjectId,
            academic_year_id: defaultAcademicYearId,
            code: 'KOGNITIF',
            name: CATEGORY_PRESETS.KOGNITIF.defaultName,
        });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            subject_id: item.subject_id,
            academic_year_id: item.academic_year_id,
            code: item.code,
            name: item.name,
        });
        setIsFormOpen(true);
    };

    const handleCodeChange = (nextCode) => {
        const currentIsDefault =
            data.name === CATEGORY_PRESETS.KOGNITIF.defaultName ||
            data.name === CATEGORY_PRESETS.CATATAN.defaultName ||
            data.name.trim() === '';

        setData((prev) => ({
            ...prev,
            code: nextCode,
            name: currentIsDefault ? CATEGORY_PRESETS[nextCode].defaultName : prev.name,
        }));
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/master/assessment-categories/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/master/assessment-categories', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const applyFilter = (nextSearch, nextSubject, nextYear) => {
        router.get(
            '/master/assessment-categories',
            {
                search: nextSearch,
                subject_id: nextSubject,
                academic_year_id: nextYear,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleSearch = (e) => {
        e.preventDefault();
        applyFilter(search, subjectId, academicYearId);
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/master/assessment-categories/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    const activePreset = CATEGORY_PRESETS[data.code] || CATEGORY_PRESETS.KOGNITIF;
    const isMissingDependencies = subjects.length === 0 || academicYears.length === 0;

    return (
        <AppLayout
            title="Kategori Penilaian"
            breadcrumbs={[
                { label: 'Master Data' },
                { label: 'Kategori Penilaian' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-500 ring-1 ring-rose-500/20">
                            <i className="ri-price-tag-3-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Master Kategori Penilaian</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Atur mode <span className="font-mono font-semibold">KOGNITIF</span> (100% rapor) &{' '}
                                <span className="font-mono font-semibold">CATATAN</span> (0% observasi perilaku) per mapel & tahun ajaran.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        disabled={isMissingDependencies}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 disabled:opacity-50 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors shrink-0"
                    >
                        <i className="ri-add-line text-lg"></i>
                        <span>Tambah Kategori</span>
                    </button>
                </div>
            </div>

            {isMissingDependencies && (
                <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-sm flex items-center gap-2.5">
                    <i className="ri-alert-line text-lg"></i>
                    <span>Pastikan data Mata Pelajaran dan Tahun Ajaran di Prioritas 1 sudah tersedia sebelum menambahkan kategori.</span>
                </div>
            )}

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 flex-1">
                        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm:w-64">
                            <div className="relative flex-1">
                                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari nama atau kode kategori..."
                                    className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                                />
                            </div>
                            <button
                                type="submit"
                                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
                            >
                                Cari
                            </button>
                        </form>

                        <select
                            value={subjectId}
                            onChange={(e) => {
                                setSubjectId(e.target.value);
                                applyFilter(search, e.target.value, academicYearId);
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
                            value={academicYearId}
                            onChange={(e) => {
                                setAcademicYearId(e.target.value);
                                applyFilter(search, subjectId, e.target.value);
                            }}
                            className="px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 outline-none text-slate-700 dark:text-slate-200"
                        >
                            <option value="">Semua Tahun Ajaran</option>
                            {academicYears.map((ay) => (
                                <option key={ay.id} value={ay.id}>
                                    {ay.name} ({ay.semester})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{categories.total}</span> kategori
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Mode & Tipe</th>
                                <th className="py-3.5 px-6">Nama Kategori</th>
                                <th className="py-3.5 px-6">Mata Pelajaran</th>
                                <th className="py-3.5 px-6">Tahun Ajaran</th>
                                <th className="py-3.5 px-6">Bobot Rapor</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {categories.data.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-price-tag-3-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada data kategori penilaian.
                                    </td>
                                </tr>
                            ) : (
                                categories.data.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-4 px-6">
                                            <div className="flex flex-col items-start gap-1">
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-lg font-mono text-xs font-bold border ${
                                                        item.code === 'KOGNITIF'
                                                            ? 'bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border-sky-200/70 dark:border-sky-800/50'
                                                            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 border-amber-200/70 dark:border-amber-800/50'
                                                    }`}
                                                >
                                                    {item.code}
                                                </span>
                                                <span className="text-[11px] font-mono text-slate-400">
                                                    {item.input_type}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white">
                                            <div>{item.name}</div>
                                            <div className="text-xs font-normal text-slate-400 mt-0.5">
                                                {item.assessment_sessions_count} sesi penilaian
                                            </div>
                                        </td>
                                        <td className="py-4 px-6">
                                            <div className="font-medium text-slate-800 dark:text-slate-200">
                                                {item.subject?.name || '-'}
                                            </div>
                                            <div className="text-xs font-mono text-slate-400">{item.subject?.code}</div>
                                        </td>
                                        <td className="py-4 px-6 text-slate-700 dark:text-slate-300">
                                            {item.academic_year ? (
                                                <span>
                                                    {item.academic_year.name}{' '}
                                                    <span className="text-xs capitalize text-slate-400">
                                                        ({item.academic_year.semester})
                                                    </span>
                                                </span>
                                            ) : (
                                                '-'
                                            )}
                                        </td>
                                        <td className="py-4 px-6">
                                            <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                                                {Number(item.rapor_weight).toFixed(0)}%
                                            </span>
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

                <Pagination paginator={categories} />
            </div>

            {/* Create / Edit Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Kategori Penilaian' : 'Tambah Kategori Penilaian'}
                subtitle="Setiap mapel dan tahun ajaran maksimal memiliki 1 KOGNITIF dan 1 CATATAN."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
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
                                        {ay.name} ({ay.semester})
                                    </option>
                                ))}
                            </select>
                            {errors.academic_year_id && <p className="text-xs text-red-500 mt-1">{errors.academic_year_id}</p>}
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Mode Kategori <span className="text-red-500">*</span>
                        </label>
                        <div className="grid grid-cols-2 gap-3">
                            {(['KOGNITIF', 'CATATAN']).map((mode) => {
                                const selected = data.code === mode;
                                return (
                                    <button
                                        key={mode}
                                        type="button"
                                        onClick={() => handleCodeChange(mode)}
                                        className={`p-3 rounded-xl border text-left transition-all ${
                                            selected
                                                ? 'border-sky-500 bg-sky-500/10 ring-2 ring-sky-500/20'
                                                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22] hover:border-slate-300'
                                        }`}
                                    >
                                        <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">{mode}</div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                            {CATEGORY_PRESETS[mode].inputType} • Bobot {CATEGORY_PRESETS[mode].raporWeight}
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                        {errors.code && <p className="text-xs text-red-500 mt-1">{errors.code}</p>}
                    </div>

                    <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200/80 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                        <i className="ri-information-line text-sky-500 text-base shrink-0"></i>
                        <span>{activePreset.hint}</span>
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Nama Kategori <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="Contoh: Tugas & Kognitif"
                            maxLength={100}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            required
                        />
                        {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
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
                itemName={deletingItem ? `${deletingItem.name} (${deletingItem.code})` : ''}
                description="Menghapus kategori penilaian akan menghapus seluruh sesi penilaian terkait."
            />
        </AppLayout>
    );
}
