import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';

export default function SubjectsIndex({ subjects, filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        code: '',
        name: '',
    });

    const openCreateModal = () => {
        setEditingItem(null);
        clearErrors();
        reset();
        setData({ code: '', name: '' });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            code: item.code,
            name: item.name,
        });
        setIsFormOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/master/subjects/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/master/subjects', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const handleSearch = (e) => {
        e.preventDefault();
        router.get('/master/subjects', { search }, { preserveState: true, replace: true });
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/master/subjects/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    return (
        <AppLayout
            title="Mata Pelajaran"
            breadcrumbs={[
                { label: 'Master Data' },
                { label: 'Mata Pelajaran' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-indigo-500/10 text-indigo-500 ring-1 ring-indigo-500/20">
                            <i className="ri-book-open-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Master Mata Pelajaran</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Kelola kode dan nama mata pelajaran untuk TP, kategori, dan sesi penilaian.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors shrink-0"
                    >
                        <i className="ri-add-line text-lg"></i>
                        <span>Tambah Mapel</span>
                    </button>
                </div>
            </div>

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm:max-w-sm">
                        <div className="relative flex-1">
                            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari kode atau nama mapel..."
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

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{subjects.total}</span> mata pelajaran
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">Kode Mapel</th>
                                <th className="py-3.5 px-6">Nama Mata Pelajaran</th>
                                <th className="py-3.5 px-6">Relasi Data</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {subjects.data.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-book-2-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada data mata pelajaran.
                                    </td>
                                </tr>
                            ) : (
                                subjects.data.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-4 px-6">
                                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg font-mono text-xs font-bold bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 border border-sky-200/70 dark:border-sky-800/60">
                                                {item.code}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white">
                                            {item.name}
                                        </td>
                                        <td className="py-4 px-6 text-xs text-slate-500 dark:text-slate-400">
                                            {item.learning_objectives_count} TP • {item.assessment_sessions_count} sesi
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

                <Pagination paginator={subjects} />
            </div>

            {/* Create / Edit Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
                subtitle="Kode mata pelajaran bersifat unik (maks. 20 karakter)."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Kode Mapel <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={data.code}
                            onChange={(e) => setData('code', e.target.value.toUpperCase())}
                            placeholder="Contoh: INF"
                            maxLength={20}
                            className="w-full px-3.5 py-2.5 text-sm font-mono uppercase rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            required
                        />
                        {errors.code && <p className="text-xs text-red-500 mt-1">{errors.code}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Nama Mata Pelajaran <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder="Contoh: Informatika"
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
                itemName={deletingItem ? `${deletingItem.code} - ${deletingItem.name}` : ''}
                description="Menghapus mata pelajaran akan menghapus TP, kategori, dan sesi penilaian terkait."
            />
        </AppLayout>
    );
}
