import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';

export default function StudentsIndex({ students, filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [status, setStatus] = useState(filters?.status || 'all');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const { data, setData, post, put, processing, errors, reset, clearErrors } = useForm({
        nis: '',
        full_name: '',
        is_active: true,
    });

    const openCreateModal = () => {
        setEditingItem(null);
        clearErrors();
        reset();
        setData({ nis: '', full_name: '', is_active: true });
        setIsFormOpen(true);
    };

    const openEditModal = (item) => {
        setEditingItem(item);
        clearErrors();
        setData({
            nis: item.nis,
            full_name: item.full_name,
            is_active: Boolean(item.is_active),
        });
        setIsFormOpen(true);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        if (editingItem) {
            put(`/master/students/${editingItem.id}`, {
                onSuccess: () => setIsFormOpen(false),
            });
        } else {
            post('/master/students', {
                onSuccess: () => {
                    setIsFormOpen(false);
                    reset();
                },
            });
        }
    };

    const applyFilter = (nextSearch, nextStatus) => {
        router.get(
            '/master/students',
            { search: nextSearch, status: nextStatus },
            { preserveState: true, replace: true }
        );
    };

    const handleSearch = (e) => {
        e.preventDefault();
        applyFilter(search, status);
    };

    const handleStatusChange = (nextStatus) => {
        setStatus(nextStatus);
        applyFilter(search, nextStatus);
    };

    const handleDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/master/students/${deletingItem.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    return (
        <AppLayout
            title="Data Siswa"
            breadcrumbs={[
                { label: 'Master Data' },
                { label: 'Data Siswa' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-emerald-500/10 text-emerald-500 ring-1 ring-emerald-500/20">
                            <i className="ri-user-3-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Master Data Siswa</h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Kelola identitas siswa & NIS unik (digunakan juga untuk Excel Score Switch).
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={openCreateModal}
                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors shrink-0"
                    >
                        <i className="ri-user-add-line text-lg"></i>
                        <span>Tambah Siswa</span>
                    </button>
                </div>
            </div>

            {/* Table Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                <div className="p-4 sm:p-6 border-b border-slate-100 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
                        <form onSubmit={handleSearch} className="flex items-center gap-2 w-full sm:max-w-sm">
                            <div className="relative flex-1">
                                <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Cari NIS atau nama siswa..."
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
                            value={status}
                            onChange={(e) => handleStatusChange(e.target.value)}
                            className="px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 outline-none text-slate-700 dark:text-slate-200"
                        >
                            <option value="all">Semua Status</option>
                            <option value="active">Aktif</option>
                            <option value="inactive">Nonaktif</option>
                        </select>
                    </div>

                    <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Total: <span className="font-bold text-slate-800 dark:text-white">{students.total}</span> siswa
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/80 dark:bg-[#101c22]/60 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
                                <th className="py-3.5 px-6">NIS</th>
                                <th className="py-3.5 px-6">Nama Lengkap</th>
                                <th className="py-3.5 px-6">Status</th>
                                <th className="py-3.5 px-6">Kelas Terdaftar</th>
                                <th className="py-3.5 px-6 text-right">Aksi</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                            {students.data.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                        <i className="ri-user-unfollow-line text-4xl block mb-2 opacity-50"></i>
                                        Belum ada data siswa yang cocok.
                                    </td>
                                </tr>
                            ) : (
                                students.data.map((item) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="py-4 px-6">
                                            <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                                                {item.nis}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 font-semibold text-slate-900 dark:text-white">
                                            {item.full_name}
                                        </td>
                                        <td className="py-4 px-6">
                                            {item.is_active ? (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                                    Aktif
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                                    Nonaktif
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-4 px-6 text-xs text-slate-500 dark:text-slate-400">
                                            {item.classrooms_count} kelas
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

                <Pagination paginator={students} />
            </div>

            {/* Create / Edit Modal */}
            <Modal
                isOpen={isFormOpen}
                onClose={() => setIsFormOpen(false)}
                title={editingItem ? 'Edit Data Siswa' : 'Tambah Data Siswa'}
                subtitle="Pastikan NIS bersifat unik untuk setiap siswa."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            NIS <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={data.nis}
                            onChange={(e) => setData('nis', e.target.value)}
                            placeholder="Contoh: 20261001"
                            maxLength={30}
                            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            required
                        />
                        {errors.nis && <p className="text-xs text-red-500 mt-1">{errors.nis}</p>}
                    </div>

                    <div>
                        <label className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
                            Nama Lengkap <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={data.full_name}
                            onChange={(e) => setData('full_name', e.target.value)}
                            placeholder="Contoh: Ahmad Pratama"
                            maxLength={150}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 outline-none text-slate-900 dark:text-white"
                            required
                        />
                        {errors.full_name && <p className="text-xs text-red-500 mt-1">{errors.full_name}</p>}
                    </div>

                    <label className="flex items-center gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 cursor-pointer">
                        <input
                            type="checkbox"
                            checked={data.is_active}
                            onChange={(e) => setData('is_active', e.target.checked)}
                            className="w-4 h-4 rounded text-sky-500 focus:ring-sky-500"
                        />
                        <div>
                            <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                                Siswa Aktif
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                                Siswa aktif tampil dalam daftar pengisian nilai dan kelas.
                            </div>
                        </div>
                    </label>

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
                itemName={deletingItem ? `${deletingItem.full_name} (${deletingItem.nis})` : ''}
                description="Seluruh nilai, poin TP, dan catatan perilaku siswa ini akan ikut terhapus."
            />
        </AppLayout>
    );
}
