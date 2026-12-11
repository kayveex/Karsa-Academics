import { Fragment, useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import * as XLSX from 'xlsx';
import AppLayout from '../../../Layouts/AppLayout';

function getPredikatBadge(score, kkm = 78) {
    if (score === null || Number.isNaN(score)) {
        return {
            grade: '-',
            label: 'Kosong',
            cls: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700',
        };
    }
    if (score >= 90) {
        return {
            grade: 'A',
            label: 'Sangat Baik',
            cls: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        };
    }
    if (score >= 82) {
        return {
            grade: 'B',
            label: 'Baik',
            cls: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
        };
    }
    if (score >= kkm) {
        return {
            grade: 'C',
            label: 'Tuntas',
            cls: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        };
    }
    return {
        grade: 'D',
        label: 'Remedial',
        cls: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 font-bold',
    };
}

export default function GradeListIndex({
    filters,
    classrooms,
    subjects,
    selectedClassroom,
    selectedSubject,
    students,
    tpGroups,
    nonTpColumns,
    gradesLookup,
    tpPointsLookup,
}) {
    const [searchQuery, setSearchQuery] = useState('');
    const [applyTpBooster, setApplyTpBooster] = useState(true);

    const handleFilterChange = (nextFilters) => {
        router.get(
            '/academic/grade-list',
            {
                semester: nextFilters.semester ?? filters.semester,
                classroom_id: nextFilters.classroom_id ?? filters.classroom_id,
                subject_id: nextFilters.subject_id ?? filters.subject_id,
            },
            { preserveState: false }
        );
    };

    const filteredStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return students || [];
        return (students || []).filter(
            (s) => s.full_name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q)
        );
    }, [students, searchQuery]);

    // Compute per-TP score and overall final score for a student
    const computeStudentMetrics = (studentId) => {
        const tpResults = {};
        const tpFinalScores = [];

        (tpGroups || []).forEach((tp) => {
            const allCols = [...tp.daily_columns, ...tp.task_columns];
            let sum = 0;
            let count = 0;

            allCols.forEach((col) => {
                const entry = gradesLookup[`${studentId}:${col.component_id}`];
                if (entry && entry.normalized_score !== null && entry.normalized_score !== undefined) {
                    sum += Number(entry.normalized_score);
                    count++;
                }
            });

            const baseAvg = count > 0 ? sum / count : null;
            const tpPoints = Number(tpPointsLookup[`${studentId}:${tp.id}`] ?? 0);

            let effectiveScore = baseAvg;
            if (baseAvg !== null && applyTpBooster && tpPoints !== 0) {
                effectiveScore = Math.max(0, Math.min(100, baseAvg + tpPoints));
            }

            if (effectiveScore !== null) {
                tpFinalScores.push(effectiveScore);
            }

            tpResults[tp.id] = {
                baseAvg,
                tpPoints,
                effectiveScore,
            };
        });

        // Also factor non-TP columns if any exist
        const nonTpScores = [];
        (nonTpColumns || []).forEach((col) => {
            const entry = gradesLookup[`${studentId}:${col.component_id}`];
            if (entry && entry.normalized_score !== null && entry.normalized_score !== undefined) {
                nonTpScores.push(Number(entry.normalized_score));
            }
        });

        const combined = [...tpFinalScores, ...nonTpScores];
        const finalScore = combined.length > 0
            ? combined.reduce((a, b) => a + b, 0) / combined.length
            : null;

        return { tpResults, finalScore };
    };

    const summaryStats = useMemo(() => {
        const finals = [];
        filteredStudents.forEach((s) => {
            const { finalScore } = computeStudentMetrics(s.id);
            if (finalScore !== null) finals.push(finalScore);
        });
        const avg = finals.length ? finals.reduce((a, b) => a + b, 0) / finals.length : 0;
        const passed = finals.filter((v) => v >= 78).length;
        return {
            totalStudents: filteredStudents.length,
            gradedCount: finals.length,
            avg: avg.toFixed(1),
            passed,
        };
    }, [filteredStudents, tpGroups, nonTpColumns, gradesLookup, tpPointsLookup, applyTpBooster]);

    const handleExportExcel = () => {
        if (!selectedClassroom || !selectedSubject) return;

        const headerRow1 = ['No', 'NIS', 'Nama Siswa'];
        const headerRow2 = ['', '', ''];

        (tpGroups || []).forEach((tp) => {
            const dailyCols = tp.daily_columns.length > 0 ? tp.daily_columns : [{ title: 'Penilaian Harian' }];
            const span = dailyCols.length + tp.task_columns.length + 2;

            headerRow1.push(`${tp.code}: ${tp.title}`);
            for (let i = 1; i < span; i++) headerRow1.push('');

            dailyCols.forEach((c) => headerRow2.push(c.title || 'Penilaian Harian'));
            tp.task_columns.forEach((c) => headerRow2.push(`${c.assessment_type}: ${c.title}`));
            headerRow2.push('Poin TP', 'Nilai TP');
        });

        if (nonTpColumns.length > 0) {
            headerRow1.push('Penilaian Umum (Non-TP)');
            for (let i = 1; i < nonTpColumns.length; i++) headerRow1.push('');
            nonTpColumns.forEach((c) => headerRow2.push(`${c.assessment_type}: ${c.title}`));
        }

        headerRow1.push('Nilai Akhir', 'Predikat');
        headerRow2.push('', '');

        const bodyRows = filteredStudents.map((student, idx) => {
            const { tpResults, finalScore } = computeStudentMetrics(student.id);
            const pred = getPredikatBadge(finalScore);
            const row = [idx + 1, student.nis, student.full_name];

            (tpGroups || []).forEach((tp) => {
                const dailyCols = tp.daily_columns.length > 0 ? tp.daily_columns : [null];
                dailyCols.forEach((c) => {
                    if (!c) {
                        row.push('');
                    } else {
                        const val = gradesLookup[`${student.id}:${c.component_id}`]?.normalized_score;
                        row.push(val !== null && val !== undefined ? val : '');
                    }
                });
                tp.task_columns.forEach((c) => {
                    const val = gradesLookup[`${student.id}:${c.component_id}`]?.normalized_score;
                    row.push(val !== null && val !== undefined ? val : '');
                });
                const res = tpResults[tp.id];
                row.push(res.tpPoints || 0);
                row.push(res.effectiveScore !== null ? Number(res.effectiveScore.toFixed(1)) : '');
            });

            nonTpColumns.forEach((c) => {
                const val = gradesLookup[`${student.id}:${c.component_id}`]?.normalized_score;
                row.push(val !== null && val !== undefined ? val : '');
            });

            row.push(finalScore !== null ? Number(finalScore.toFixed(1)) : '', pred.grade);
            return row;
        });

        const ws = XLSX.utils.aoa_to_sheet([headerRow1, headerRow2, ...bodyRows]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Daftar Nilai');
        XLSX.writeFile(
            wb,
            `Daftar_Nilai_${selectedSubject.code}_${selectedClassroom.name}_${filters.semester}.xlsx`
        );
    };

    return (
        <AppLayout
            title="Daftar Nilai Siswa"
            breadcrumbs={[
                { label: 'Akademik & Penilaian' },
                { label: 'Daftar Nilai Siswa' },
            ]}
        >
            {/* Header Card */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 mb-6 shadow-sm">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <div className="p-3 rounded-2xl bg-sky-500/10 text-sky-500 ring-1 ring-sky-500/20">
                            <i className="ri-table-line text-2xl"></i>
                        </div>
                        <div>
                            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                                Daftar Nilai Siswa (Horizontal per TP)
                            </h1>
                            <p className="text-sm text-slate-500 dark:text-slate-400">
                                Rekap nilai seluruh siswa per kelas & semester, disusun per kolom TP (Penilaian Harian diikuti Tugas-tugas).
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                            href="/academic/grades"
                            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22] hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-semibold transition-colors"
                        >
                            <i className="ri-edit-box-line text-sky-500"></i>
                            <span>Buka Input Nilai</span>
                        </Link>

                        <button
                            type="button"
                            onClick={handleExportExcel}
                            disabled={!selectedClassroom || !selectedSubject || filteredStudents.length === 0}
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold shadow-sm shadow-emerald-500/25 transition-colors"
                        >
                            <i className="ri-file-excel-2-line text-lg"></i>
                            <span>Export Excel (.xlsx)</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Filter & Summary Bar */}
            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 mb-6 shadow-sm space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                    {/* Filter Semester */}
                    <div className="lg:col-span-3">
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                            Semester
                        </label>
                        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700">
                            {(['ganjil', 'genap']).map((sem) => {
                                const active = filters.semester === sem;
                                return (
                                    <button
                                        key={sem}
                                        type="button"
                                        onClick={() => handleFilterChange({ semester: sem, classroom_id: '' })}
                                        className={`py-1.5 px-3 rounded-lg text-xs font-bold capitalize transition-all ${
                                            active
                                                ? 'bg-sky-500 text-white shadow-sm'
                                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                        }`}
                                    >
                                        {sem}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Filter Kelas */}
                    <div className="lg:col-span-3">
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                            Kelas
                        </label>
                        <select
                            value={filters.classroom_id}
                            onChange={(e) => handleFilterChange({ classroom_id: e.target.value })}
                            className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
                        >
                            {classrooms.length === 0 ? (
                                <option value="">Tidak ada kelas di semester {filters.semester}</option>
                            ) : (
                                classrooms.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name} (TA {c.academic_year?.name})
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    {/* Filter Mata Pelajaran */}
                    <div className="lg:col-span-3">
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                            Mata Pelajaran
                        </label>
                        <select
                            value={filters.subject_id}
                            onChange={(e) => handleFilterChange({ subject_id: e.target.value })}
                            className="w-full px-3.5 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
                        >
                            {subjects.map((s) => (
                                <option key={s.id} value={s.id}>
                                    {s.code} - {s.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Cari Siswa */}
                    <div className="lg:col-span-3">
                        <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                            Cari Siswa
                        </label>
                        <div className="relative">
                            <i className="ri-search-line absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"></i>
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Nama atau NIS..."
                                className="w-full pl-9 pr-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500/30"
                            />
                        </div>
                    </div>
                </div>

                {/* Strip Info & Toggle Poin TP */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium">
                            Siswa: <strong>{summaryStats.totalStudents}</strong>
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 font-medium">
                            Rata-rata: <strong className="font-mono">{summaryStats.avg}</strong>
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-medium">
                            Tuntas (≥78): <strong>{summaryStats.passed}/{summaryStats.gradedCount}</strong>
                        </span>
                    </div>

                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={applyTpBooster}
                            onChange={(e) => setApplyTpBooster(e.target.checked)}
                            className="w-4 h-4 rounded text-sky-500 focus:ring-sky-500"
                        />
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                            Terapkan Bonus Poin TP (Cap Max 100)
                        </span>
                    </label>
                </div>
            </div>

            {/* Horizontal Grade Table */}
            {!selectedClassroom || !selectedSubject ? (
                <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center text-slate-500 dark:text-slate-400">
                    <i className="ri-calendar-close-line text-4xl block mb-2 opacity-50"></i>
                    Tidak ada kelas pada semester <strong className="capitalize">{filters.semester}</strong>. Silakan pilih semester lain atau tambahkan kelas di Master Data.
                </div>
            ) : (
                <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                    <div className="overflow-x-auto max-h-[68vh] relative">
                        <table className="w-full border-collapse text-left text-sm">
                            <thead className="sticky top-0 z-20 text-xs">
                                {/* HEADER TIER 1: Grup per TP */}
                                <tr className="bg-slate-100 dark:bg-[#101c22] text-slate-700 dark:text-slate-200 border-b border-slate-200 dark:border-slate-700">
                                    <th
                                        rowSpan={2}
                                        className="py-3 px-3 w-12 text-center sticky left-0 z-30 bg-slate-100 dark:bg-[#101c22] border-r border-slate-200 dark:border-slate-700"
                                    >
                                        NO
                                    </th>
                                    <th
                                        rowSpan={2}
                                        className="py-3 px-3 w-28 sticky left-12 z-30 bg-slate-100 dark:bg-[#101c22] border-r border-slate-200 dark:border-slate-700 hidden sm:table-cell"
                                    >
                                        NIS
                                    </th>
                                    <th
                                        rowSpan={2}
                                        className="py-3 px-4 min-w-[200px] sticky left-12 sm:left-40 z-30 bg-slate-100 dark:bg-[#101c22] border-r border-slate-200 dark:border-slate-700"
                                    >
                                        Nama Siswa
                                    </th>

                                    {tpGroups.map((tp, tpIdx) => {
                                        const dailyCount = tp.daily_columns.length > 0 ? tp.daily_columns.length : 1;
                                        const colSpan = dailyCount + tp.task_columns.length + 2;
                                        const isEven = tpIdx % 2 === 0;
                                        const firstSessionId =
                                            tp.daily_columns[0]?.session_id ?? tp.task_columns[0]?.session_id;
                                        const tpEditHref = firstSessionId
                                            ? `/academic/grades?session_id=${firstSessionId}`
                                            : `/academic/grades`;

                                        return (
                                            <th
                                                key={tp.id}
                                                colSpan={colSpan}
                                                className={`py-2.5 px-3 text-center border-l border-slate-200 dark:border-slate-700 ${
                                                    isEven
                                                        ? 'bg-sky-50/90 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200'
                                                        : 'bg-indigo-50/90 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200'
                                                }`}
                                            >
                                                <div className="flex items-center justify-center gap-1.5">
                                                    <span className="font-mono font-bold text-xs">{tp.code}</span>
                                                    <Link
                                                        href={tpEditHref}
                                                        className="inline-flex items-center justify-center w-6 h-6 rounded-md text-slate-500 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-white/70 dark:hover:bg-slate-800/70 transition-colors"
                                                        title={
                                                            firstSessionId
                                                                ? `Edit nilai ${tp.code}`
                                                                : `Input nilai untuk ${tp.code}`
                                                        }
                                                        aria-label={`Edit nilai ${tp.code}`}
                                                    >
                                                        <i className="ri-edit-line text-xs"></i>
                                                    </Link>
                                                </div>
                                                <div className="text-[11px] font-medium opacity-80 truncate max-w-[280px] mx-auto" title={tp.title}>
                                                    {tp.title}
                                                </div>
                                            </th>
                                        );
                                    })}

                                    {nonTpColumns.length > 0 && (
                                        <th
                                            colSpan={nonTpColumns.length}
                                            className="py-2.5 px-3 text-center border-l border-slate-200 dark:border-slate-700 bg-amber-50/90 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200"
                                        >
                                            <div className="font-bold text-xs">Penilaian Umum</div>
                                            <div className="text-[11px] font-normal opacity-80">Non-TP (PTS / PAS / Lainnya)</div>
                                        </th>
                                    )}

                                    <th
                                        rowSpan={2}
                                        className="py-3 px-4 min-w-[95px] text-center bg-slate-200/80 dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 font-bold"
                                    >
                                        Nilai Akhir
                                    </th>
                                    <th
                                        rowSpan={2}
                                        className="py-3 px-4 min-w-[105px] text-center bg-slate-200/80 dark:bg-slate-800 border-l border-slate-200 dark:border-slate-700 font-bold"
                                    >
                                        Predikat
                                    </th>
                                </tr>

                                {/* HEADER TIER 2: Penilaian Harian -> Tugas-tugas -> Poin TP & Nilai TP */}
                                <tr className="bg-slate-50 dark:bg-[#152229] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700 text-[11px]">
                                    {tpGroups.map((tp) => {
                                        const hasDaily = tp.daily_columns.length > 0;
                                        return (
                                            <Fragment key={`hdr-${tp.id}`}>
                                                {/* 1. Penilaian Harian */}
                                                {hasDaily ? (
                                                    tp.daily_columns.map((col) => (
                                                        <th
                                                            key={`uh-${col.component_id}`}
                                                            className="py-2 px-3 min-w-[115px] text-center border-l border-slate-200 dark:border-slate-700"
                                                        >
                                                            <Link
                                                                href={`/academic/grades?session_id=${col.session_id}`}
                                                                className="group hover:text-sky-500 transition-colors block"
                                                                title="Klik untuk edit nilai sesi ini"
                                                            >
                                                                <div className="font-bold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1 group-hover:text-sky-500">
                                                                    <span>Penilaian Harian</span>
                                                                    <i className="ri-edit-line text-[11px] text-slate-400 group-hover:text-sky-500 transition-colors"></i>
                                                                </div>
                                                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[110px] mx-auto">
                                                                    {col.title} • {col.assessed_at}
                                                                </div>
                                                            </Link>
                                                        </th>
                                                    ))
                                                ) : (
                                                    <th
                                                        key={`uh-empty-${tp.id}`}
                                                        className="py-2 px-3 min-w-[110px] text-center border-l border-slate-200 dark:border-slate-700 text-slate-400"
                                                    >
                                                        <div className="font-semibold">Penilaian Harian</div>
                                                        <div className="text-[10px] italic">Belum ada UH</div>
                                                    </th>
                                                )}

                                                {/* 2. Tugas-tugas (jika ada) */}
                                                {tp.task_columns.map((col) => (
                                                    <th
                                                        key={`task-${col.component_id}`}
                                                        className="py-2 px-3 min-w-[115px] text-center border-l border-slate-200/80 dark:border-slate-700/80"
                                                    >
                                                        <Link
                                                            href={`/academic/grades?session_id=${col.session_id}`}
                                                            className="group hover:text-sky-500 transition-colors block"
                                                            title="Klik untuk edit nilai tugas ini"
                                                        >
                                                            <div className="font-semibold text-indigo-600 dark:text-indigo-400 inline-flex items-center justify-center gap-1 group-hover:text-sky-500">
                                                                <span>{col.assessment_type}</span>
                                                                <i className="ri-edit-line text-[11px] text-indigo-400/80 group-hover:text-sky-500 transition-colors"></i>
                                                            </div>
                                                            <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[110px] mx-auto">
                                                                {col.title}
                                                            </div>
                                                        </Link>
                                                    </th>
                                                ))}

                                                {/* 3. Poin TP & Nilai TP */}
                                                <th
                                                    key={`pts-${tp.id}`}
                                                    className="py-2 px-2.5 min-w-[75px] text-center border-l border-slate-200/80 dark:border-slate-700/80 bg-amber-50/40 dark:bg-amber-950/20"
                                                >
                                                    <Link
                                                        href="/academic/tp-points"
                                                        className="group inline-flex items-center justify-center gap-1 font-semibold text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 transition-colors"
                                                        title="Kelola Poin TP"
                                                    >
                                                        <span>Poin TP</span>
                                                        <i className="ri-edit-line text-[11px] opacity-70 group-hover:opacity-100"></i>
                                                    </Link>
                                                </th>
                                                <th
                                                    key={`avg-${tp.id}`}
                                                    className="py-2 px-2.5 min-w-[85px] text-center border-l border-slate-200/80 dark:border-slate-700/80 bg-slate-100/70 dark:bg-slate-800/50"
                                                >
                                                    <div className="font-bold text-slate-800 dark:text-white">Nilai TP</div>
                                                </th>
                                            </Fragment>
                                        );
                                    })}

                                    {/* Non-TP Columns */}
                                    {nonTpColumns.map((col) => (
                                        <th
                                            key={`nontp-${col.component_id}`}
                                            className="py-2 px-3 min-w-[115px] text-center border-l border-slate-200 dark:border-slate-700"
                                        >
                                            <Link
                                                href={`/academic/grades?session_id=${col.session_id}`}
                                                className="hover:text-sky-500 transition-colors block"
                                            >
                                                <div className="font-bold text-amber-700 dark:text-amber-300">
                                                    {col.assessment_type}
                                                </div>
                                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[110px] mx-auto">
                                                    {col.title}
                                                </div>
                                            </Link>
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                                {filteredStudents.length === 0 ? (
                                    <tr>
                                        <td colSpan={30} className="py-12 px-6 text-center text-slate-500 dark:text-slate-400">
                                            <i className="ri-user-search-line text-4xl block mb-2 opacity-50"></i>
                                            Tidak ada siswa yang terdaftar atau cocok di kelas {selectedClassroom.name}.
                                        </td>
                                    </tr>
                                ) : (
                                    filteredStudents.map((student, rowIdx) => {
                                        const { tpResults, finalScore } = computeStudentMetrics(student.id);
                                        const pred = getPredikatBadge(finalScore);

                                        return (
                                            <tr key={student.id} className="group hover:bg-sky-50/30 dark:hover:bg-slate-800/40 transition-colors">
                                                <td className="py-3 px-3 text-center font-mono text-xs text-slate-500 sticky left-0 z-10 bg-white dark:bg-[#18262d] group-hover:bg-sky-50/80 dark:group-hover:bg-slate-800 border-r border-slate-200/80 dark:border-slate-800">
                                                    {rowIdx + 1}.
                                                </td>
                                                <td className="py-3 px-3 font-mono text-xs text-slate-600 dark:text-slate-300 sticky left-12 z-10 bg-white dark:bg-[#18262d] group-hover:bg-sky-50/80 dark:group-hover:bg-slate-800 border-r border-slate-200/80 dark:border-slate-800 hidden sm:table-cell">
                                                    {student.nis}
                                                </td>
                                                <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white sticky left-12 sm:left-40 z-10 bg-white dark:bg-[#18262d] group-hover:bg-sky-50/80 dark:group-hover:bg-slate-800 border-r border-slate-200/80 dark:border-slate-800">
                                                    <div className="truncate max-w-[190px]" title={student.full_name}>
                                                        {student.full_name}
                                                    </div>
                                                    <div className="text-[11px] font-mono text-slate-400 sm:hidden">
                                                        {student.nis}
                                                    </div>
                                                </td>

                                                {tpGroups.map((tp) => {
                                                    const res = tpResults[tp.id];
                                                    const hasDaily = tp.daily_columns.length > 0;

                                                    return (
                                                        <Fragment key={`row-${student.id}-${tp.id}`}>
                                                            {/* Penilaian Harian cells */}
                                                            {hasDaily ? (
                                                                tp.daily_columns.map((col) => {
                                                                    const entry = gradesLookup[`${student.id}:${col.component_id}`];
                                                                    const norm = entry?.normalized_score;
                                                                    const below = norm !== null && norm !== undefined && norm < col.kkm;
                                                                    return (
                                                                        <td
                                                                            key={`cell-uh-${student.id}-${col.component_id}`}
                                                                            className={`py-3 px-3 text-center font-mono text-xs border-l border-slate-200/70 dark:border-slate-800 ${
                                                                                norm === null || norm === undefined
                                                                                    ? 'text-slate-400'
                                                                                    : below
                                                                                        ? 'text-rose-600 dark:text-rose-400 font-bold bg-rose-50/40 dark:bg-rose-950/20'
                                                                                        : 'text-slate-800 dark:text-slate-100 font-semibold'
                                                                            }`}
                                                                            title={entry?.inline_note || undefined}
                                                                        >
                                                                            {norm !== null && norm !== undefined ? norm : '—'}
                                                                        </td>
                                                                    );
                                                                })
                                                            ) : (
                                                                <td
                                                                    key={`cell-uh-empty-${student.id}-${tp.id}`}
                                                                    className="py-3 px-3 text-center font-mono text-xs border-l border-slate-200/70 dark:border-slate-800 text-slate-300 dark:text-slate-600"
                                                                >
                                                                    —
                                                                </td>
                                                            )}

                                                            {/* Tugas-tugas cells */}
                                                            {tp.task_columns.map((col) => {
                                                                const entry = gradesLookup[`${student.id}:${col.component_id}`];
                                                                const norm = entry?.normalized_score;
                                                                const below = norm !== null && norm !== undefined && norm < col.kkm;
                                                                return (
                                                                    <td
                                                                        key={`cell-task-${student.id}-${col.component_id}`}
                                                                        className={`py-3 px-3 text-center font-mono text-xs border-l border-slate-100 dark:border-slate-800 ${
                                                                            norm === null || norm === undefined
                                                                                ? 'text-slate-400'
                                                                                : below
                                                                                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                                                                    : 'text-slate-700 dark:text-slate-200'
                                                                        }`}
                                                                        title={entry?.inline_note || undefined}
                                                                    >
                                                                        {norm !== null && norm !== undefined ? norm : '—'}
                                                                    </td>
                                                                );
                                                            })}

                                                            {/* Poin TP */}
                                                            <td
                                                                key={`cell-pts-${student.id}-${tp.id}`}
                                                                className="py-3 px-2.5 text-center font-mono text-xs border-l border-slate-100 dark:border-slate-800 bg-amber-50/20 dark:bg-amber-950/10"
                                                            >
                                                                {res.tpPoints === 0 ? (
                                                                    <span className="text-slate-300 dark:text-slate-600">0</span>
                                                                ) : (
                                                                    <span
                                                                        className={`font-bold ${
                                                                            res.tpPoints > 0
                                                                                ? 'text-emerald-600 dark:text-emerald-400'
                                                                                : 'text-rose-500'
                                                                        }`}
                                                                    >
                                                                        {res.tpPoints > 0 ? `+${res.tpPoints}` : res.tpPoints}
                                                                    </span>
                                                                )}
                                                            </td>

                                                            {/* Nilai TP */}
                                                            <td
                                                                key={`cell-avg-${student.id}-${tp.id}`}
                                                                className={`py-3 px-2.5 text-center font-mono text-xs font-bold border-l border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 ${
                                                                    res.effectiveScore === null
                                                                        ? 'text-slate-400 font-normal'
                                                                        : res.effectiveScore < 78
                                                                            ? 'text-rose-600 dark:text-rose-400'
                                                                            : 'text-slate-900 dark:text-white'
                                                                }`}
                                                            >
                                                                {res.effectiveScore !== null ? res.effectiveScore.toFixed(1) : '—'}
                                                            </td>
                                                        </Fragment>
                                                    );
                                                })}

                                                {/* Non-TP cells */}
                                                {nonTpColumns.map((col) => {
                                                    const entry = gradesLookup[`${student.id}:${col.component_id}`];
                                                    const norm = entry?.normalized_score;
                                                    return (
                                                        <td
                                                            key={`cell-nontp-${student.id}-${col.component_id}`}
                                                            className="py-3 px-3 text-center font-mono text-xs border-l border-slate-200/70 dark:border-slate-800 text-slate-700 dark:text-slate-200"
                                                        >
                                                            {norm !== null && norm !== undefined ? norm : '—'}
                                                        </td>
                                                    );
                                                })}

                                                {/* Nilai Akhir & Predikat */}
                                                <td
                                                    className={`py-3 px-4 text-center font-mono text-sm font-bold border-l border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22]/60 ${
                                                        finalScore === null
                                                            ? 'text-slate-400'
                                                            : finalScore < 78
                                                                ? 'text-rose-600 dark:text-rose-400'
                                                                : 'text-slate-900 dark:text-white'
                                                    }`}
                                                >
                                                    {finalScore !== null ? finalScore.toFixed(1) : '—'}
                                                </td>
                                                <td className="py-3 px-4 text-center border-l border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22]/60">
                                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs border ${pred.cls}`}>
                                                        <span className="font-mono font-bold">{pred.grade}</span>
                                                        <span className="hidden xl:inline">• {pred.label}</span>
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="px-4 py-3 bg-slate-50 dark:bg-[#101c22]/60 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <div>
                            Menampilkan {filteredStudents.length} siswa • Kelas {selectedClassroom.name} • Semester{' '}
                            <span className="capitalize font-semibold">{filters.semester}</span> • {selectedSubject.name}
                        </div>
                        <div className="text-[11px]">
                            Tip: Klik header kolom <strong>Penilaian Harian</strong> atau <strong>Tugas</strong> untuk langsung mengedit nilainya.
                        </div>
                    </div>
                </div>
            )}
        </AppLayout>
    );
}
