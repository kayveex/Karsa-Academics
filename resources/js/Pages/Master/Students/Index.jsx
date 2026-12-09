import { useMemo, useRef, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import * as XLSX from 'xlsx';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import Pagination from '../../../components/molecules/Pagination';

function parseIsActiveValue(raw) {
    if (raw === undefined || raw === null || String(raw).trim() === '') return true;
    const val = String(raw).trim().toLowerCase();
    if (['0', 'false', 'tidak', 'nonaktif', 'inactive', 'no'].includes(val)) {
        return false;
    }
    return true;
}

function parseStudentImportText(rawText) {
    if (!rawText || !rawText.trim()) return [];
    const lines = rawText
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

    const rows = [];
    lines.forEach((line, idx) => {
        const cols = line.includes('\t')
            ? line.split('\t')
            : line.includes(';')
                ? line.split(';')
                : line.split(',');

        const cleaned = cols.map((c) => c.trim().replace(/^"(.*)"$/, '$1').trim());
        const firstCol = (cleaned[0] || '').toLowerCase();

        // Skip header row automatically if detected on first line
        if (idx === 0 && (firstCol === 'nis' || firstCol === 'no' || firstCol === 'nomor induk')) {
            return;
        }

        const nis = cleaned[0] || '';
        const fullName = cleaned[1] || '';
        const isActive = parseIsActiveValue(cleaned[2]);

        if (nis && fullName) {
            rows.push({
                nis: nis.slice(0, 30),
                full_name: fullName.slice(0, 150),
                is_active: isActive,
            });
        }
    });

    return rows;
}

export default function StudentsIndex({ students, classrooms = [], filters }) {
    const [search, setSearch] = useState(filters?.search || '');
    const [status, setStatus] = useState(filters?.status || 'all');
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState(null);
    const [deletingItem, setDeletingItem] = useState(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Excel Switch & Template Import State
    const [isImportOpen, setIsImportOpen] = useState(false);
    const [importText, setImportText] = useState('');
    const [targetClassroomId, setTargetClassroomId] = useState('');
    const [importError, setImportError] = useState('');
    const [isImporting, setIsImporting] = useState(false);
    const fileInputRef = useRef(null);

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

    const parsedImportRows = useMemo(() => parseStudentImportText(importText), [importText]);

    const handleDownloadTemplate = () => {
        const rows = [
            ['NIS', 'Nama Lengkap', 'Status'],
            ['262710101', 'Andi Wijaya', 'Aktif'],
            ['262710102', 'Siti Rahmawati', 'Aktif'],
            ['262710103', 'Budi Pratama', 'Nonaktif'],
        ];

        const ws = XLSX.utils.aoa_to_sheet(rows);
        ws['!cols'] = [{ wch: 18 }, { wch: 32 }, { wch: 14 }];

        // Ensure NIS column cells are stored as text so Excel preserves exact digits
        for (let r = 1; r < rows.length; r++) {
            const cellRef = XLSX.utils.encode_cell({ r, c: 0 });
            if (ws[cellRef]) {
                ws[cellRef].t = 's';
                ws[cellRef].z = '@';
            }
        }

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');
        XLSX.writeFile(wb, 'template_import_siswa.xlsx');
    };

    const handleTemplateFileUpload = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setImportError('');

        const isExcel = /\.(xlsx|xls)$/i.test(file.name);
        const reader = new FileReader();

        reader.onload = (event) => {
            try {
                if (isExcel) {
                    const dataBuffer = new Uint8Array(event.target?.result);
                    const wb = XLSX.read(dataBuffer, { type: 'array' });
                    const firstSheetName = wb.SheetNames[0];
                    if (!firstSheetName) {
                        setImportError('File Excel tidak memiliki sheet yang dapat dibaca.');
                        return;
                    }
                    const sheet = wb.Sheets[firstSheetName];
                    const aoa = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: '' });
                    const tsv = aoa
                        .filter((row) => Array.isArray(row) && row.some((cell) => String(cell).trim() !== ''))
                        .map((row) => row.map((cell) => String(cell).trim()).join('\t'))
                        .join('\n');
                    setImportText(tsv);
                } else {
                    setImportText(String(event.target?.result || ''));
                }
            } catch {
                setImportError('Gagal membaca file template. Pastikan format file valid (.xlsx, .xls, .csv, atau .txt).');
            }
        };

        reader.onerror = () => {
            setImportError('Gagal membaca file template.');
        };

        if (isExcel) {
            reader.readAsArrayBuffer(file);
        } else {
            reader.readAsText(file);
        }

        e.target.value = '';
    };

    const handleBulkImportSubmit = (e) => {
        e.preventDefault();
        setImportError('');

        if (parsedImportRows.length === 0) {
            setImportError('Tidak ada data valid. Format tiap baris: NIS [Tab/Koma] Nama Lengkap [Opsional: Aktif/Nonaktif].');
            return;
        }

        setIsImporting(true);
        router.post(
            '/master/students/bulk-import',
            {
                classroom_id: targetClassroomId || null,
                rows: parsedImportRows,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsImporting(false),
                onSuccess: () => {
                    setImportText('');
                    setIsImportOpen(false);
                },
            }
        );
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

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => setIsImportOpen((prev) => !prev)}
                            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                                isImportOpen
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                            }`}
                        >
                            <i className="ri-file-excel-2-line text-lg"></i>
                            <span>{isImportOpen ? 'Tutup Excel Switch' : 'Excel Switch / Import'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold shadow-sm shadow-sky-500/25 transition-colors"
                        >
                            <i className="ri-user-add-line text-lg"></i>
                            <span>Tambah Siswa</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Panel Excel Switch & Import Template Siswa */}
            {isImportOpen && (
                <section className="mb-6 bg-slate-900 dark:bg-[#0d171d] text-white rounded-2xl border border-sky-500/40 shadow-xl p-5 space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                        <div className="flex items-start gap-3">
                            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 shrink-0 mt-0.5">
                                <i className="ri-file-excel-2-line text-xl"></i>
                            </div>
                            <div>
                                <div className="flex flex-wrap items-center gap-2">
                                    <h2 className="text-sm sm:text-base font-bold text-white">
                                        Excel Switch & Import Template Siswa
                                    </h2>
                                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30">
                                        Upsert by NIS
                                    </span>
                                </div>
                                <p className="text-xs text-slate-300 mt-0.5">
                                    Salin kolom <code className="text-emerald-300">NIS</code>, <code className="text-emerald-300">Nama Lengkap</code>, dan opsional <code className="text-emerald-300">Status</code> dari Excel lalu tekan <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded font-mono text-[11px]">Ctrl+V</kbd>, atau unggah file template Excel (<code className="text-sky-300">.xlsx</code> / <code className="text-sky-300">.csv</code>).
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={handleDownloadTemplate}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 transition-colors"
                            >
                                <i className="ri-download-2-line"></i>
                                <span>Download Template Excel (.xlsx)</span>
                            </button>

                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".xlsx,.xls,.csv,.txt"
                                onChange={handleTemplateFileUpload}
                                className="hidden"
                            />
                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 transition-colors"
                            >
                                <i className="ri-upload-2-line"></i>
                                <span>Upload File Excel / CSV</span>
                            </button>
                        </div>
                    </div>

                    <form onSubmit={handleBulkImportSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                        {/* Paste Area */}
                        <div className="lg:col-span-6 space-y-2">
                            <div className="flex items-center justify-between">
                                <label className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                                    Paste Data Excel (Ctrl+V) atau Hasil Upload CSV
                                </label>
                                <div className="flex items-center gap-3 text-[11px]">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setImportText(
                                                "262710101\tAndi Wijaya\tAktif\n262710102\tSiti Rahmawati\tAktif\n262710103\tBudi Pratama\tNonaktif"
                                            )
                                        }
                                        className="text-emerald-300 hover:underline font-medium"
                                    >
                                        Isi Contoh
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setImportText('');
                                            setImportError('');
                                        }}
                                        className="text-slate-400 hover:text-white"
                                    >
                                        Bersihkan
                                    </button>
                                </div>
                            </div>
                            <textarea
                                rows={6}
                                value={importText}
                                onChange={(e) => {
                                    setImportText(e.target.value);
                                    setImportError('');
                                }}
                                placeholder={"Contoh format (Tab / Koma / Titik Koma):\n262710101\tAndi Wijaya\tAktif\n262710102\tSiti Rahmawati\tAktif"}
                                className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 font-mono text-xs sm:text-sm text-emerald-300 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-400/40 focus:border-sky-400"
                            />
                            {importError && <p className="text-xs text-rose-400">{importError}</p>}
                        </div>

                        {/* Preview & Classroom Option */}
                        <div className="lg:col-span-6 space-y-3 bg-slate-800/60 p-4 rounded-xl border border-slate-700/80">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                                    Preview Data ({parsedImportRows.length} siswa terdeteksi)
                                </div>
                                <select
                                    value={targetClassroomId}
                                    onChange={(e) => setTargetClassroomId(e.target.value)}
                                    className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-sky-400"
                                >
                                    <option value="">-- Opsional: Masukkan ke Kelas --</option>
                                    {classrooms.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            Kelas {c.name} ({c.academic_year?.name})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="max-h-36 overflow-y-auto rounded-lg border border-slate-700/80 bg-slate-950/70 divide-y divide-slate-800 text-xs font-mono">
                                {parsedImportRows.length === 0 ? (
                                    <div className="py-6 text-center text-slate-500 italic">
                                        Menunggu data paste Excel atau file template...
                                    </div>
                                ) : (
                                    parsedImportRows.slice(0, 6).map((row, idx) => (
                                        <div key={`${row.nis}-${idx}`} className="px-3 py-2 flex items-center justify-between gap-3">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <span className="text-sky-400 shrink-0">{row.nis}</span>
                                                <span className="text-slate-200 truncate font-sans font-medium">{row.full_name}</span>
                                            </div>
                                            <span
                                                className={`px-2 py-0.5 rounded text-[10px] shrink-0 ${
                                                    row.is_active
                                                        ? 'bg-emerald-500/20 text-emerald-300'
                                                        : 'bg-slate-700 text-slate-300'
                                                }`}
                                            >
                                                {row.is_active ? 'Aktif' : 'Nonaktif'}
                                            </span>
                                        </div>
                                    ))
                                )}
                            </div>
                            {parsedImportRows.length > 6 && (
                                <div className="text-[11px] text-slate-400 text-right">
                                    + {parsedImportRows.length - 6} baris lainnya siap diimpor
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={isImporting || parsedImportRows.length === 0}
                                className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm shadow-md transition-colors inline-flex items-center justify-center gap-2"
                            >
                                <i className={isImporting ? 'ri-loader-4-line animate-spin' : 'ri-upload-cloud-2-line'}></i>
                                <span>
                                    {isImporting
                                        ? 'Mengimpor Data...'
                                        : `Import & Simpan ${parsedImportRows.length} Siswa`}
                                </span>
                            </button>
                        </div>
                    </form>
                </section>
            )}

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
