import Modal from './Modal';

export default function DeleteConfirmModal({ isOpen, onClose, onConfirm, processing, itemName, description }) {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Konfirmasi Hapus Data"
            maxWidth="max-w-md"
        >
            <div className="space-y-4">
                <div className="flex items-start gap-3.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50">
                    <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/50 text-red-600 dark:text-red-400 shrink-0">
                        <i className="ri-delete-bin-6-line text-xl"></i>
                    </div>
                    <div className="text-sm">
                        <p className="text-slate-700 dark:text-slate-200">
                            Apakah Anda yakin ingin menghapus{' '}
                            <span className="font-bold text-slate-900 dark:text-white">{itemName}</span>?
                        </p>
                        {description && (
                            <p className="text-xs text-red-600 dark:text-red-400 mt-1">{description}</p>
                        )}
                    </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                    <button
                        type="button"
                        onClick={onClose}
                        disabled={processing}
                        className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                        Batal
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        disabled={processing}
                        className="px-4 py-2 text-sm font-semibold rounded-xl bg-red-600 hover:bg-red-700 text-white shadow-sm shadow-red-500/20 disabled:opacity-50 transition-colors inline-flex items-center gap-2"
                    >
                        {processing && <i className="ri-loader-4-line animate-spin"></i>}
                        <span>Ya, Hapus</span>
                    </button>
                </div>
            </div>
        </Modal>
    );
}
