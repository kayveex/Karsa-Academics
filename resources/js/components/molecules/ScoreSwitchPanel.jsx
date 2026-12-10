export default function ScoreSwitchPanel({
    isOpen,
    onClose,
    components,
    targetComponentIdx,
    setTargetComponentIdx,
    matchMode,
    setMatchMode,
    pasteText,
    setPasteText,
    parsedPreview,
    scoreMax = 100,
    onApply,
    onFillSample,
    onClear,
    isNoteOnly,
}) {
    if (!isOpen) return null;

    let validCellCount = 0;
    let invalidCellCount = 0;

    parsedPreview.forEach(({ values }) => {
        values.forEach((val, offset) => {
            const targetComp = components[targetComponentIdx + offset];
            if (!targetComp || val === null || Number.isNaN(val)) return;
            if (val < 0 || val > scoreMax) {
                invalidCellCount++;
            } else {
                validCellCount++;
            }
        });
    });

    return (
        <section className="bg-slate-900 dark:bg-[#0d171d] text-white rounded-2xl border border-sky-500/40 shadow-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-500/20 border border-sky-400/30 flex items-center justify-center text-sky-300 shrink-0 mt-0.5">
                        <i className="ri-file-excel-2-line text-xl"></i>
                    </div>
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-sm sm:text-base font-bold text-white">
                                Mode Score Switch — Copy & Paste Langsung dari Excel
                            </h2>
                            <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                                Excel Sync
                            </span>
                        </div>
                        <p className="text-xs text-slate-300 mt-0.5">
                            Copy 1 kolom (atau beberapa kolom bersebelahan) dari Excel lalu tekan{' '}
                            <kbd className="px-1.5 py-0.5 bg-slate-800 border border-slate-700 rounded font-mono text-[11px]">
                                Ctrl+V
                            </kbd>{' '}
                            di kotak di bawah. Mendukung angka saja per baris maupun pasangan{' '}
                            <code className="text-emerald-300">NIS [Tab] Nilai</code> (rentang valid 0–{scoreMax}).
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="self-end md:self-auto px-3 py-1.5 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors"
                >
                    Tutup Switch
                </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                {/* Kontrol Target Kolom & Mode Mapping */}
                <div className="lg:col-span-4 space-y-3 bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/80">
                    <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-sky-300 mb-1">
                            Target Kolom Mulai Paste
                        </label>
                        <select
                            value={targetComponentIdx}
                            onChange={(e) => setTargetComponentIdx(Number(e.target.value))}
                            disabled={isNoteOnly || components.length === 0}
                            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm font-medium text-white focus:outline-none focus:border-sky-400"
                        >
                            {isNoteOnly || components.length === 0 ? (
                                <option value={0}>Mode CATATAN (Gunakan Input Catatan)</option>
                            ) : (
                                components.map((comp, idx) => (
                                    <option key={comp.id} value={idx}>
                                        {comp.title} (Kolom ke-{idx + 1})
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    <div>
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-sky-300 mb-1">
                            Mode Pencocokan Baris
                        </label>
                        <select
                            value={matchMode}
                            onChange={(e) => setMatchMode(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm font-medium text-white focus:outline-none focus:border-sky-400"
                        >
                            <option value="AUTO">Otomatis (Deteksi NIS atau Urutan Baris)</option>
                            <option value="ROW_ORDER">Urutan Baris Tabel (No 1 s.d. N)</option>
                            <option value="NIS_LOOKUP">Cocokkan Berdasarkan NIS (Kolom 1 = NIS)</option>
                        </select>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 pt-1">
                        <span>Status Preview:</span>
                        <div className="flex items-center gap-2 font-mono font-semibold">
                            <span className="text-emerald-300">
                                {pasteText.trim()
                                    ? `${parsedPreview.length} siswa • ${validCellCount} sel`
                                    : 'Menunggu paste...'}
                            </span>
                            {invalidCellCount > 0 && (
                                <span className="text-rose-400">({invalidCellCount} invalid)</span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Textarea Paste Area dari Excel */}
                <div className="lg:col-span-5 space-y-2">
                    <div className="flex items-center justify-between">
                        <label className="text-[11px] font-semibold uppercase tracking-wider text-sky-300">
                            Area Paste Data Excel (Ctrl + V di sini)
                        </label>
                        <button
                            type="button"
                            onClick={onFillSample}
                            className="text-[11px] text-emerald-300 hover:underline font-medium"
                        >
                            Isi Contoh Data Excel
                        </button>
                    </div>
                    <textarea
                        rows={5}
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        placeholder={"Paste blok nilai dari Excel di sini...\nContoh (1 kolom):\n88\n92\n76\n85"}
                        className="w-full p-3 rounded-xl bg-slate-950 border border-slate-700 font-mono text-xs sm:text-sm text-emerald-300 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-400/40 focus:border-sky-400"
                    />
                </div>

                {/* Preview Singkat & Tombol Terapkan */}
                <div className="lg:col-span-3 space-y-3 bg-slate-800/60 p-3.5 rounded-xl border border-slate-700/80 flex flex-col justify-between h-full">
                    <div>
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-sky-300 mb-1.5">
                            Preview Pemetaan (4 Teratas)
                        </div>
                        <div className="space-y-1.5 text-xs font-mono text-slate-100 min-h-[84px]">
                            {!pasteText.trim() ? (
                                <div className="text-slate-400 italic">Belum ada angka yang di-paste.</div>
                            ) : parsedPreview.length === 0 ? (
                                <div className="text-amber-300">
                                    Tidak ada baris yang cocok dengan daftar NIS / siswa tampil.
                                </div>
                            ) : (
                                parsedPreview.slice(0, 4).map((item) => {
                                    const hasOutOfRange = item.values.some(
                                        (v) => v !== null && !Number.isNaN(v) && (v < 0 || v > scoreMax)
                                    );
                                    return (
                                        <div
                                            key={item.student.id}
                                            className={`flex items-center justify-between gap-2 px-2 py-1 rounded border ${
                                                hasOutOfRange
                                                    ? 'bg-rose-950/60 border-rose-700/80'
                                                    : 'bg-slate-900 border-slate-700'
                                            }`}
                                        >
                                            <span className="truncate text-slate-200">{item.student.full_name}</span>
                                            <span
                                                className={`font-bold shrink-0 ${
                                                    hasOutOfRange ? 'text-rose-300' : 'text-emerald-300'
                                                }`}
                                            >
                                                {item.values.map((v) => (v === null || Number.isNaN(v) ? '—' : v)).join(' | ')}
                                            </span>
                                        </div>
                                    );
                                })
                            )}
                        </div>
                    </div>

                    <div className="flex flex-col gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onApply}
                            disabled={isNoteOnly || components.length === 0 || (validCellCount === 0 && invalidCellCount === 0)}
                            className="w-full py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-white font-bold text-xs sm:text-sm shadow-md transition-colors"
                        >
                            {validCellCount > 0 ? `Terapkan ${validCellCount} Nilai ke Tabel` : 'Terapkan ke Tabel Nilai'}
                        </button>
                        <button
                            type="button"
                            onClick={onClear}
                            className="w-full py-1.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs border border-slate-700 transition-colors"
                        >
                            Bersihkan Kotak Paste
                        </button>
                    </div>
                </div>
            </div>
        </section>
    );
}
