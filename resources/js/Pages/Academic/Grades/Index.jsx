import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, router, useForm } from '@inertiajs/react';
import AppLayout from '../../../Layouts/AppLayout';
import Modal from '../../../components/molecules/Modal';
import DeleteConfirmModal from '../../../components/molecules/DeleteConfirmModal';
import ScoreSwitchPanel from '../../../components/molecules/ScoreSwitchPanel';
import SearchSelect from '../../../components/molecules/SearchSelect';

function splitDateParts(dateStr) {
    if (!dateStr) return { day: '01', month: '01', year: '2026' };
    const clean = String(dateStr).slice(0, 10);
    const [year, month, day] = clean.split('-');
    return { day: day || '01', month: month || '01', year: year || '2026' };
}

function getPredikatInfo(score, kkm) {
    if (score === null || Number.isNaN(score)) {
        return {
            grade: '-',
            label: 'Kosong',
            badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700',
        };
    }
    if (score >= 90) {
        return {
            grade: 'A',
            label: 'Sangat Baik',
            badgeClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
        };
    }
    if (score >= 82) {
        return {
            grade: 'B',
            label: 'Baik',
            badgeClass: 'bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800',
        };
    }
    if (score >= kkm) {
        return {
            grade: 'C',
            label: 'Tuntas',
            badgeClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800',
        };
    }
    return {
        grade: 'D',
        label: 'Remedial',
        badgeClass: 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800 font-bold',
    };
}

export default function StudentGradesWorkspace({
    sessions,
    allSessions = [],
    selectedSemester = 'all',
    selectedSession,
    students,
    grades,
    behaviorNotes,
    recentAuditLogs,
    classrooms,
    subjects,
    categories,
    learningObjectives,
    teachers,
    assessmentTypes,
}) {
    const isCatatan = selectedSession?.assessment_category?.code === 'CATATAN';
    const components = selectedSession?.components || [];

    // Header Metadata State (synced with selectedSession)
    const initialDate = splitDateParts(selectedSession?.assessed_at);
    const [meta, setMeta] = useState({
        assessment_type: selectedSession?.assessment_type || 'Tugas',
        day: initialDate.day,
        month: initialDate.month,
        year: initialDate.year,
        learning_objective_id: selectedSession?.learning_objective_id || '',
        teacher_id: selectedSession?.teacher_id || '',
        custom_teacher_name: selectedSession?.custom_teacher_name || '',
        topic: selectedSession?.topic || '',
        score_max: Number(selectedSession?.score_max ?? 100),
        kkm: Number(selectedSession?.kkm ?? 78),
        session_weight: Number(selectedSession?.session_weight ?? 1),
    });
    const [metaDirty, setMetaDirty] = useState(false);

    // Draft vs Saved State for KOGNITIF (grades) and CATATAN (behaviorNotes)
    const [savedGradeMap, setSavedGradeMap] = useState({});
    const [draftGradeMap, setDraftGradeMap] = useState({});
    const [savedNoteMap, setSavedNoteMap] = useState({});
    const [draftNoteMap, setDraftNoteMap] = useState({});
    const [dirtyKeys, setDirtyKeys] = useState(new Set());
    const [lastInputMethod, setLastInputMethod] = useState('manual');
    const [isSaving, setIsSaving] = useState(false);

    // Filter & Search State
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('ALL');

    // Score Switch State
    const [switchOpen, setSwitchOpen] = useState(false);
    const [targetComponentIdx, setTargetComponentIdx] = useState(0);
    const [matchMode, setMatchMode] = useState('AUTO');
    const [pasteText, setPasteText] = useState('');

    // Modals & Local Toast
    const [isBatchOpen, setIsBatchOpen] = useState(false);
    const [batchTarget, setBatchTarget] = useState('ALL_EMPTY');
    const [batchScore, setBatchScore] = useState('80');

    const [isAddCompOpen, setIsAddCompOpen] = useState(false);
    const [deletingComponent, setDeletingComponent] = useState(null);
    const [isDeletingComponent, setIsDeletingComponent] = useState(false);
    const [isAuditOpen, setIsAuditOpen] = useState(false);
    const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
    const [modalSemesterFilter, setModalSemesterFilter] = useState(
        selectedSemester !== 'all' ? selectedSemester : 'all'
    );
    const [isHeaderCollapsed, setIsHeaderCollapsed] = useState(false);
    const [pendingNav, setPendingNav] = useState(null);
    const [localNotice, setLocalNotice] = useState(null);

    const gridRef = useRef(null);

    const compForm = useForm({
        title: '',
        weight_percentage: '25',
    });

    const todayStr = new Date().toISOString().slice(0, 10);
    const newSessionForm = useForm({
        classroom_id: selectedSession?.classroom_id || classrooms[0]?.id || '',
        subject_id: selectedSession?.subject_id || subjects[0]?.id || '',
        category_code: 'KOGNITIF',
        learning_objective_id: '',
        teacher_id: teachers[0]?.id || '',
        custom_teacher_name: '',
        assessment_type: 'Tugas',
        assessed_at: todayStr,
        topic: '',
        score_max: '100',
        kkm: '78',
        session_weight: '1',
    });

    // Hydrate state whenever selectedSession / grades / behaviorNotes change from server
    useEffect(() => {
        const d = splitDateParts(selectedSession?.assessed_at);
        setMeta({
            assessment_type: selectedSession?.assessment_type || 'Tugas',
            day: d.day,
            month: d.month,
            year: d.year,
            learning_objective_id: selectedSession?.learning_objective_id || '',
            teacher_id: selectedSession?.teacher_id || '',
            custom_teacher_name: selectedSession?.custom_teacher_name || '',
            topic: selectedSession?.topic || '',
            score_max: Number(selectedSession?.score_max ?? 100),
            kkm: Number(selectedSession?.kkm ?? 78),
            session_weight: Number(selectedSession?.session_weight ?? 1),
        });
        setMetaDirty(false);

        const nextGradeMap = {};
        for (const g of grades || []) {
            nextGradeMap[`${g.assessment_component_id}:${g.student_id}`] = {
                raw_score: g.raw_score !== null && g.raw_score !== undefined ? String(g.raw_score) : '',
                inline_note: g.inline_note || '',
            };
        }
        setSavedGradeMap(nextGradeMap);
        setDraftGradeMap(JSON.parse(JSON.stringify(nextGradeMap)));

        const nextNoteMap = {};
        for (const n of behaviorNotes || []) {
            nextNoteMap[n.student_id] = {
                behavior_tag: n.behavior_tag || 'NETRAL',
                behavior_note: n.behavior_note || '',
            };
        }
        setSavedNoteMap(nextNoteMap);
        setDraftNoteMap(JSON.parse(JSON.stringify(nextNoteMap)));
        setDirtyKeys(new Set());
        setLastInputMethod('manual');
        setTargetComponentIdx(0);
    }, [selectedSession?.id, grades, behaviorNotes]);

    const showLocalNotice = (message, type = 'info') => {
        setLocalNotice({ message, type });
        setTimeout(() => setLocalNotice(null), 3500);
    };

    const scoreMax = meta.score_max > 0 ? Number(meta.score_max) : 100;
    const kkm = meta.kkm >= 0 ? Number(meta.kkm) : 78;

    // All TPs matching current session's subject & grade level (matching semester sorted first)
    const availableTps = useMemo(() => {
        if (!selectedSession) return [];
        const targetSemester = selectedSession.classroom?.academic_year?.semester;
        return learningObjectives
            .filter(
                (tp) =>
                    Number(tp.subject_id) === Number(selectedSession.subject_id) &&
                    Number(tp.grade_level) === Number(selectedSession.classroom?.grade_level)
            )
            .sort((a, b) => {
                const aMatch = a.semester === targetSemester ? 0 : 1;
                const bMatch = b.semester === targetSemester ? 0 : 1;
                return aMatch - bMatch;
            });
    }, [learningObjectives, selectedSession]);

    // Filter classrooms & TPs inside New Session modal by modalSemesterFilter
    const modalClassrooms = useMemo(() => {
        if (modalSemesterFilter === 'all') return classrooms;
        return classrooms.filter((c) => c.academic_year?.semester === modalSemesterFilter);
    }, [classrooms, modalSemesterFilter]);

    const modalTps = useMemo(() => {
        const cls = classrooms.find((c) => String(c.id) === String(newSessionForm.data.classroom_id));
        const targetSem = cls?.academic_year?.semester || (modalSemesterFilter !== 'all' ? modalSemesterFilter : null);
        return learningObjectives.filter((tp) => {
            const mSub = !newSessionForm.data.subject_id || String(tp.subject_id) === String(newSessionForm.data.subject_id);
            const mGrade = !cls || Number(tp.grade_level) === Number(cls.grade_level);
            const mSem = !targetSem || !tp.semester || tp.semester === targetSem;
            return mSub && mGrade && mSem;
        });
    }, [learningObjectives, classrooms, newSessionForm.data.classroom_id, newSessionForm.data.subject_id, modalSemesterFilter]);

    const openQuickSessionModal = (defaultCode = 'KOGNITIF', preferredSemester = null) => {
        const sem = preferredSemester ?? (selectedSemester !== 'all' ? selectedSemester : 'all');
        setModalSemesterFilter(sem);
        const matchingClasses = sem === 'all'
            ? classrooms
            : classrooms.filter((c) => c.academic_year?.semester === sem);

        const defaultCls = (selectedSession && matchingClasses.some((c) => c.id === selectedSession.classroom_id))
            ? selectedSession.classroom_id
            : (matchingClasses[0]?.id || classrooms[0]?.id || '');

        newSessionForm.setData({
            classroom_id: defaultCls,
            subject_id: selectedSession?.subject_id || subjects[0]?.id || '',
            category_code: defaultCode,
            learning_objective_id: '',
            teacher_id: teachers[0]?.id || '',
            custom_teacher_name: '',
            assessment_type: defaultCode === 'CATATAN' ? 'Observasi Perilaku' : 'Tugas',
            assessed_at: todayStr,
            topic: '',
            score_max: '100',
            kkm: '78',
            session_weight: '1',
        });
        setIsNewSessionOpen(true);
    };

    // Compute normalized weighted final score for a student in KOGNITIF mode
    const calculateFinalScore = (studentId) => {
        if (isCatatan || components.length === 0) return null;

        let weightedSum = 0;
        let totalWeightUsed = 0;
        let hasAnyScore = false;

        for (const comp of components) {
            const entry = draftGradeMap[`${comp.id}:${studentId}`];
            const valStr = entry?.raw_score ?? '';
            if (valStr === '') continue;
            const num = Number(valStr);
            if (!Number.isNaN(num) && num >= 0 && num <= scoreMax) {
                const normalized = (num / scoreMax) * 100;
                const weight = Number(comp.weight_percentage || 0);
                weightedSum += normalized * weight;
                totalWeightUsed += weight;
                hasAnyScore = true;
            }
        }

        if (!hasAnyScore) return null;
        if (totalWeightUsed === 0) return null;
        return weightedSum / totalWeightUsed;
    };

    const isCellInvalid = (studentId, compId) => {
        const valStr = draftGradeMap[`${compId}:${studentId}`]?.raw_score ?? '';
        if (valStr === '') return false;
        const num = Number(valStr);
        return Number.isNaN(num) || num < 0 || num > scoreMax;
    };

    const isStudentRowInvalid = (studentId) => {
        if (isCatatan) return false;
        return components.some((c) => isCellInvalid(studentId, c.id));
    };

    const isStudentRowDirty = (studentId) => {
        for (const key of dirtyKeys) {
            if (key.endsWith(`:${studentId}`)) return true;
        }
        return false;
    };

    const isStudentRowIncomplete = (studentId) => {
        if (isCatatan) {
            return !(draftNoteMap[studentId]?.behavior_note || '').trim();
        }
        return components.some((c) => {
            const val = draftGradeMap[`${c.id}:${studentId}`]?.raw_score ?? '';
            return val === '';
        });
    };

    const visibleStudents = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return (students || []).filter((s) => {
            const matchSearch =
                !q || s.full_name.toLowerCase().includes(q) || s.nis.toLowerCase().includes(q);
            if (!matchSearch) return false;

            if (statusFilter === 'REMEDIAL') {
                const avg = calculateFinalScore(s.id);
                return avg !== null && avg < kkm;
            }
            if (statusFilter === 'INCOMPLETE') {
                return isStudentRowIncomplete(s.id);
            }
            if (statusFilter === 'UNSAVED') {
                return isStudentRowDirty(s.id);
            }
            return true;
        });
    }, [students, searchQuery, statusFilter, draftGradeMap, draftNoteMap, dirtyKeys, scoreMax, kkm]);

    // Real-time KPI Metrics
    const kpi = useMemo(() => {
        const list = students || [];
        if (isCatatan) {
            const filled = list.filter((s) => (draftNoteMap[s.id]?.behavior_note || '').trim() !== '').length;
            const pct = list.length ? Math.round((filled / list.length) * 100) : 0;
            return {
                isCatatan: true,
                completion: pct,
                emptyCount: list.length - filled,
            };
        }

        const finals = [];
        let totalCells = list.length * components.length;
        let emptyCells = 0;

        for (const s of list) {
            const avg = calculateFinalScore(s.id);
            if (avg !== null) finals.push(avg);
            for (const c of components) {
                const val = draftGradeMap[`${c.id}:${s.id}`]?.raw_score ?? '';
                if (val === '') emptyCells++;
            }
        }

        const avgClass = finals.length ? finals.reduce((a, b) => a + b, 0) / finals.length : 0;
        const passed = finals.filter((v) => v >= kkm).length;
        const passRate = finals.length ? Math.round((passed / finals.length) * 100) : 0;
        const highest = finals.length ? Math.max(...finals).toFixed(1) : '0';
        const lowest = finals.length ? Math.min(...finals).toFixed(1) : '0';
        const completion = totalCells > 0 ? Math.round(((totalCells - emptyCells) / totalCells) * 100) : 100;

        return {
            isCatatan: false,
            avgClass,
            passed,
            totalFinals: finals.length,
            passRate,
            highest,
            lowest,
            completion,
            emptyCells,
        };
    }, [students, components, draftGradeMap, draftNoteMap, isCatatan, scoreMax, kkm]);

    // Update a single grade cell or inline note in draft state
    const updateDraftGrade = (studentId, compId, field, value, method = 'manual') => {
        const mapKey = `${compId}:${studentId}`;
        setLastInputMethod(method);

        setDraftGradeMap((prev) => {
            const current = prev[mapKey] || { raw_score: '', inline_note: '' };
            const updated = { ...current, [field]: value };
            const saved = savedGradeMap[mapKey] || { raw_score: '', inline_note: '' };

            setDirtyKeys((prevDirty) => {
                const next = new Set(prevDirty);
                const dirtyId = `G:${compId}:${studentId}`;
                if (updated.raw_score !== saved.raw_score || updated.inline_note !== saved.inline_note) {
                    next.add(dirtyId);
                } else {
                    next.delete(dirtyId);
                }
                return next;
            });

            return { ...prev, [mapKey]: updated };
        });
    };

    // Update inline_note on the first component (consistent with prototype's per-row "Catatan Guru")
    const updateRowInlineNote = (studentId, value) => {
        const primaryComp = components[0];
        if (!primaryComp) return;
        updateDraftGrade(studentId, primaryComp.id, 'inline_note', value, 'manual');
    };

    // Update behavior note / tag for CATATAN mode
    const updateDraftBehavior = (studentId, field, value) => {
        setDraftNoteMap((prev) => {
            const current = prev[studentId] || { behavior_tag: 'NETRAL', behavior_note: '' };
            const updated = { ...current, [field]: value };
            const saved = savedNoteMap[studentId] || { behavior_tag: 'NETRAL', behavior_note: '' };

            setDirtyKeys((prevDirty) => {
                const next = new Set(prevDirty);
                const dirtyId = `N:${studentId}`;
                if (
                    updated.behavior_tag !== saved.behavior_tag ||
                    updated.behavior_note !== saved.behavior_note
                ) {
                    next.add(dirtyId);
                } else {
                    next.delete(dirtyId);
                }
                return next;
            });

            return { ...prev, [studentId]: updated };
        });
    };

    // Parse Excel clipboard text for Score Switch
    const parseExcelText = (rawText) => {
        if (!rawText.trim()) return [];
        const lines = rawText
            .replace(/\r\n/g, '\n')
            .replace(/\r/g, '\n')
            .split('\n')
            .filter((l) => l.trim() !== '');

        const studentByNis = {};
        (students || []).forEach((s) => {
            studentByNis[s.nis] = s;
        });

        const parsed = [];
        lines.forEach((line, idx) => {
            const cols = line.includes('\t') ? line.split('\t') : line.split(/[,;]/);
            const cleaned = cols.map((c) => c.trim().replace(',', '.'));
            const firstToken = cleaned[0] || '';
            const isNisFirst =
                matchMode === 'NIS_LOOKUP' ||
                (matchMode === 'AUTO' && cleaned.length >= 2 && Boolean(studentByNis[firstToken]));

            if (isNisFirst) {
                const student = studentByNis[firstToken];
                if (!student) return;
                const values = cleaned.slice(1).map((v) => (v === '' ? null : Number(v)));
                parsed.push({ student, values });
            } else {
                const student = visibleStudents[idx];
                if (!student) return;
                const values = cleaned.map((v) => (v === '' ? null : Number(v)));
                parsed.push({ student, values });
            }
        });

        return parsed;
    };

    const parsedSwitchPreview = useMemo(
        () => parseExcelText(pasteText),
        [pasteText, matchMode, visibleStudents, students]
    );

    const handleApplyExcelSwitch = () => {
        if (isCatatan || components.length === 0) {
            showLocalNotice('Score Switch angka hanya tersedia pada kategori KOGNITIF.', 'error');
            return;
        }
        if (parsedSwitchPreview.length === 0) {
            showLocalNotice('Tidak ada baris valid yang cocok dengan siswa tampil / NIS.', 'error');
            return;
        }

        let appliedCount = 0;
        const nextGradeMap = { ...draftGradeMap };
        const nextDirty = new Set(dirtyKeys);

        parsedSwitchPreview.forEach(({ student, values }) => {
            values.forEach((val, offset) => {
                const targetComp = components[targetComponentIdx + offset];
                if (!targetComp || val === null || Number.isNaN(val)) return;

                const mapKey = `${targetComp.id}:${student.id}`;
                const existing = nextGradeMap[mapKey] || { raw_score: '', inline_note: '' };
                const newValStr = String(val);
                const updated = { ...existing, raw_score: newValStr };
                nextGradeMap[mapKey] = updated;

                const saved = savedGradeMap[mapKey] || { raw_score: '', inline_note: '' };
                const dirtyId = `G:${targetComp.id}:${student.id}`;
                if (updated.raw_score !== saved.raw_score || updated.inline_note !== saved.inline_note) {
                    nextDirty.add(dirtyId);
                } else {
                    nextDirty.delete(dirtyId);
                }
                appliedCount++;
            });
        });

        setDraftGradeMap(nextGradeMap);
        setDirtyKeys(nextDirty);
        setLastInputMethod('excel_switch');
        showLocalNotice(
            `Score Switch: ${appliedCount} nilai ditempel ke draft tabel. Klik "Simpan Perubahan" untuk menyimpan ke database.`,
            'success'
        );
    };

    // Direct paste inside spreadsheet input cell
    const handleDirectCellPaste = (e, startRowIdx, startColIdx) => {
        const text = e.clipboardData?.getData('text') || '';
        if (!text || (!text.includes('\n') && !text.includes('\t'))) return;

        e.preventDefault();
        const lines = text
            .replace(/\r\n/g, '\n')
            .replace(/\r/g, '\n')
            .split('\n')
            .filter((l) => l.trim() !== '');

        let applied = 0;
        const nextGradeMap = { ...draftGradeMap };
        const nextDirty = new Set(dirtyKeys);

        lines.forEach((line, rOffset) => {
            const student = visibleStudents[startRowIdx + rOffset];
            if (!student) return;
            const cols = line.split('\t').map((c) => c.trim().replace(',', '.'));
            cols.forEach((valStr, cOffset) => {
                const comp = components[startColIdx + cOffset];
                if (!comp || valStr === '') return;
                const num = Number(valStr);
                if (Number.isNaN(num)) return;

                const mapKey = `${comp.id}:${student.id}`;
                const existing = nextGradeMap[mapKey] || { raw_score: '', inline_note: '' };
                const updated = { ...existing, raw_score: String(num) };
                nextGradeMap[mapKey] = updated;

                const saved = savedGradeMap[mapKey] || { raw_score: '', inline_note: '' };
                const dirtyId = `G:${comp.id}:${student.id}`;
                if (updated.raw_score !== saved.raw_score || updated.inline_note !== saved.inline_note) {
                    nextDirty.add(dirtyId);
                } else {
                    nextDirty.delete(dirtyId);
                }
                applied++;
            });
        });

        if (applied > 0) {
            setDraftGradeMap(nextGradeMap);
            setDirtyKeys(nextDirty);
            setLastInputMethod('excel_switch');
            showLocalNotice(`${applied} sel nilai berhasil di-paste langsung dari Excel.`, 'success');
        }
    };

    // Spreadsheet keyboard navigation (Enter / Arrows)
    const handleGridKeydown = (e, row, col) => {
        let targetRow = row;
        let targetCol = col;

        if (e.key === 'Enter' || e.key === 'ArrowDown') {
            e.preventDefault();
            targetRow = row + 1;
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            targetRow = row - 1;
        } else if (e.key === 'ArrowRight' && e.target.type === 'number') {
            e.preventDefault();
            targetCol = col + 1;
        } else if (e.key === 'ArrowLeft' && e.target.type === 'number') {
            e.preventDefault();
            targetCol = col - 1;
        } else {
            return;
        }

        const nextEl = gridRef.current?.querySelector(`[data-row="${targetRow}"][data-col="${targetCol}"]`);
        if (nextEl) {
            nextEl.focus();
            if (nextEl.select) nextEl.select();
        }
    };

    // Batch Fill empty cells
    const handleExecuteBatchFill = (e) => {
        e.preventDefault();
        const num = Number(batchScore);
        if (Number.isNaN(num) || num < 0 || num > scoreMax) {
            showLocalNotice(`Nilai harus antara 0 hingga ${scoreMax}.`, 'error');
            return;
        }

        let filled = 0;
        const nextGradeMap = { ...draftGradeMap };
        const nextDirty = new Set(dirtyKeys);

        (students || []).forEach((s) => {
            components.forEach((comp) => {
                if (batchTarget === 'ALL_EMPTY' || String(batchTarget) === String(comp.id)) {
                    const mapKey = `${comp.id}:${s.id}`;
                    const current = nextGradeMap[mapKey] || { raw_score: '', inline_note: '' };
                    if (current.raw_score === '') {
                        const updated = { ...current, raw_score: String(num) };
                        nextGradeMap[mapKey] = updated;
                        nextDirty.add(`G:${comp.id}:${s.id}`);
                        filled++;
                    }
                }
            });
        });

        setDraftGradeMap(nextGradeMap);
        setDirtyKeys(nextDirty);
        setLastInputMethod('batch_fill');
        setIsBatchOpen(false);
        showLocalNotice(
            filled > 0
                ? `${filled} sel kosong diisi dengan nilai ${num}. Klik "Simpan Perubahan" untuk menyimpan.`
                : 'Tidak ada sel kosong pada target yang dipilih.',
            filled > 0 ? 'success' : 'info'
        );
    };

    // Save all dirty entries + header metadata to database via bulkUpsert
    const handleSaveAll = () => {
        if (!selectedSession) return;

        if (!isCatatan) {
            for (const s of students) {
                if (isStudentRowInvalid(s.id)) {
                    showLocalNotice(`Gagal menyimpan: Ada nilai di luar rentang 0–${scoreMax}.`, 'error');
                    return;
                }
            }
        }

        if (dirtyKeys.size === 0 && !metaDirty) {
            showLocalNotice('Tidak ada perubahan baru untuk disimpan.', 'info');
            return;
        }

        const rows = [];
        const behaviorRows = [];

        dirtyKeys.forEach((dirtyId) => {
            if (dirtyId.startsWith('G:')) {
                const [, compId, studentId] = dirtyId.split(':');
                const entry = draftGradeMap[`${compId}:${studentId}`] || { raw_score: '', inline_note: '' };
                rows.push({
                    assessment_component_id: Number(compId),
                    student_id: Number(studentId),
                    raw_score: entry.raw_score === '' ? null : Number(entry.raw_score),
                    inline_note: entry.inline_note || null,
                });
            } else if (dirtyId.startsWith('N:')) {
                const [, studentId] = dirtyId.split(':');
                const entry = draftNoteMap[studentId] || { behavior_tag: 'NETRAL', behavior_note: '' };
                if (entry.behavior_note.trim() !== '') {
                    behaviorRows.push({
                        student_id: Number(studentId),
                        behavior_tag: entry.behavior_tag,
                        behavior_note: entry.behavior_note.trim(),
                    });
                }
            }
        });

        const paddedDay = String(meta.day || '01').padStart(2, '0');
        const paddedMonth = String(meta.month || '01').padStart(2, '0');
        const yearStr = String(meta.year || '2026').padStart(4, '20');
        const assessedAt = `${yearStr}-${paddedMonth}-${paddedDay}`;

        setIsSaving(true);
        router.post(
            '/academic/grades/bulk-upsert',
            {
                session_id: selectedSession.id,
                input_method: lastInputMethod,
                session_meta: {
                    assessment_type: meta.assessment_type,
                    assessed_at: assessedAt,
                    learning_objective_id: meta.learning_objective_id || null,
                    teacher_id: meta.teacher_id || null,
                    custom_teacher_name: meta.custom_teacher_name || null,
                    topic: meta.topic || null,
                    score_max: meta.score_max,
                    kkm: meta.kkm,
                    session_weight: meta.session_weight,
                },
                rows,
                behavior_rows: behaviorRows,
            },
            {
                preserveScroll: true,
                onFinish: () => setIsSaving(false),
            }
        );
    };

    // Switch between KOGNITIF and CATATAN category tabs for current classroom & subject
    const handleCategoryTabClick = (targetCode) => {
        if (!selectedSession) return;
        if (selectedSession.assessment_category?.code === targetCode) return;

        const pool = allSessions.length > 0 ? allSessions : sessions;
        const matchingSession = pool.find(
            (s) =>
                Number(s.classroom_id) === Number(selectedSession.classroom_id) &&
                Number(s.subject_id) === Number(selectedSession.subject_id) &&
                s.assessment_category?.code === targetCode
        );

        if (matchingSession) {
            router.get('/academic/grades', {
                session_id: matchingSession.id,
                semester: selectedSemester,
            });
            return;
        }

        openQuickSessionModal(targetCode, selectedSession.classroom?.academic_year?.semester || 'all');
    };

    const handleExportCSV = () => {
        if (!selectedSession) return;
        const headers = ['No', 'NIS', 'Nama Siswa'];
        if (!isCatatan) {
            components.forEach((c) => headers.push(`${c.title} (${c.weight_percentage}%)`));
            headers.push('Nilai Akhir', 'Predikat', 'Catatan');
        } else {
            headers.push('Tag Perilaku', 'Catatan Observasi');
        }

        const csvRows = [headers.join(',')];
        (students || []).forEach((s, idx) => {
            const row = [idx + 1, `"${s.nis}"`, `"${s.full_name}"`];
            if (!isCatatan) {
                components.forEach((c) => {
                    const v = draftGradeMap[`${c.id}:${s.id}`]?.raw_score ?? '';
                    row.push(v);
                });
                const finalScore = calculateFinalScore(s.id);
                const pred = getPredikatInfo(finalScore, kkm);
                const note = draftGradeMap[`${components[0]?.id}:${s.id}`]?.inline_note || '';
                row.push(finalScore !== null ? finalScore.toFixed(1) : '', pred.grade, `"${note.replace(/"/g, '""')}"`);
            } else {
                const b = draftNoteMap[s.id] || { behavior_tag: 'NETRAL', behavior_note: '' };
                row.push(b.behavior_tag, `"${(b.behavior_note || '').replace(/"/g, '""')}"`);
            }
            csvRows.push(row.join(','));
        });

        const blob = new Blob(['\uFEFF' + csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Nilai_${selectedSession.subject?.code || 'MAPEL'}_${selectedSession.classroom?.name || 'KELAS'}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleDeleteComponent = () => {
        if (!selectedSession || !deletingComponent) return;
        setIsDeletingComponent(true);
        router.delete(`/academic/grades/${selectedSession.id}/quick-component/${deletingComponent.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setIsDeletingComponent(false);
                setDeletingComponent(null);
            },
        });
    };

    const totalWeight = components.reduce((acc, c) => acc + Number(c.weight_percentage || 0), 0);
    const totalUnsavedCount = dirtyKeys.size + (metaDirty ? 1 : 0);

    const invalidCellCount = useMemo(() => {
        if (isCatatan) return 0;
        let count = 0;
        (students || []).forEach((s) => {
            components.forEach((c) => {
                if (isCellInvalid(s.id, c.id)) count++;
            });
        });
        return count;
    }, [students, components, draftGradeMap, scoreMax, isCatatan]);

    const sessionOptions = useMemo(
        () =>
            (sessions || []).map((s) => ({
                value: String(s.id),
                label: `[${s.assessment_category?.code}] ${s.classroom?.name} • ${s.subject?.code} • ${s.assessment_type}`,
                sublabel: `Semester ${s.classroom?.academic_year?.semester || '-'} • ${String(s.assessed_at).slice(0, 10)}${s.topic ? ` • ${s.topic}` : ''}`,
            })),
        [sessions]
    );

    // Golden Rule #6: Easy reversal (Revert all unsaved drafts back to saved state)
    const handleRevertDraft = () => {
        const d = splitDateParts(selectedSession?.assessed_at);
        setMeta({
            assessment_type: selectedSession?.assessment_type || 'Tugas',
            day: d.day,
            month: d.month,
            year: d.year,
            learning_objective_id: selectedSession?.learning_objective_id || '',
            teacher_id: selectedSession?.teacher_id || '',
            custom_teacher_name: selectedSession?.custom_teacher_name || '',
            topic: selectedSession?.topic || '',
            score_max: Number(selectedSession?.score_max ?? 100),
            kkm: Number(selectedSession?.kkm ?? 78),
            session_weight: Number(selectedSession?.session_weight ?? 1),
        });
        setMetaDirty(false);
        setDraftGradeMap(JSON.parse(JSON.stringify(savedGradeMap)));
        setDraftNoteMap(JSON.parse(JSON.stringify(savedNoteMap)));
        setDirtyKeys(new Set());
        setLastInputMethod('manual');
        showLocalNotice('Seluruh draft yang belum disimpan berhasil dibatalkan.', 'info');
    };

    // Golden Rule #5: Guard against accidental loss when leaving or switching sessions
    const navigateWithUnsavedGuard = (url, params) => {
        if (totalUnsavedCount > 0) {
            setPendingNav({ url, params });
            return;
        }
        router.get(url, params);
    };

    useEffect(() => {
        const handleBeforeUnload = (e) => {
            if (totalUnsavedCount > 0) {
                e.preventDefault();
                e.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [totalUnsavedCount]);

    // Golden Rule #2: Global keyboard shortcuts (Ctrl+S to save, Ctrl+Shift+E to toggle Score Switch)
    const saveAllRef = useRef(null);
    saveAllRef.current = handleSaveAll;

    useEffect(() => {
        const handleGlobalKeydown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
                e.preventDefault();
                saveAllRef.current?.();
            } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'e') {
                e.preventDefault();
                setSwitchOpen((prev) => !prev);
            }
        };
        window.addEventListener('keydown', handleGlobalKeydown);
        return () => window.removeEventListener('keydown', handleGlobalKeydown);
    }, []);

    return (
        <AppLayout
            title="Input Nilai & Score Switch"
            breadcrumbs={[
                { label: 'Akademik & Penilaian' },
                { label: 'Input Nilai & Score Switch' },
            ]}
        >
            <div className="space-y-5">
                {/* Local Toast Banner */}
                {localNotice && (
                    <div
                        className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between gap-3 shadow-sm ${
                            localNotice.type === 'error'
                                ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
                                : localNotice.type === 'success'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                                    : 'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300'
                        }`}
                    >
                        <span>{localNotice.message}</span>
                        <button type="button" onClick={() => setLocalNotice(null)} className="opacity-70 hover:opacity-100">
                            <i className="ri-close-line text-lg"></i>
                        </button>
                    </div>
                )}

                {/* WORKSPACE TOP BAR: Pemilih Sesi, Status Sinkronisasi, Riwayat & Simpan Perubahan */}
                <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1 min-w-0">
                        <div className="flex items-center gap-3 shrink-0">
                            <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-500 ring-1 ring-sky-500/20">
                                <i className="ri-table-line text-xl"></i>
                            </div>
                            <div>
                                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                                    Lembar Kerja Penilaian
                                </div>
                                <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                                    {selectedSession
                                        ? `${selectedSession.subject?.name} — ${selectedSession.classroom?.name}`
                                        : 'Belum Ada Sesi Penilaian'}
                                </h1>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 flex-1 max-w-2xl">
                            {/* Filter Semester Ganjil / Genap */}
                            <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 shrink-0">
                                {[
                                    { key: 'all', label: 'Semua' },
                                    { key: 'ganjil', label: 'Ganjil' },
                                    { key: 'genap', label: 'Genap' },
                                ].map((semOpt) => {
                                    const active = selectedSemester === semOpt.key;
                                    return (
                                        <button
                                            key={semOpt.key}
                                            type="button"
                                            onClick={() =>
                                                navigateWithUnsavedGuard('/academic/grades', { semester: semOpt.key })
                                            }
                                            className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                                                active
                                                    ? 'bg-sky-500 text-white shadow-xs'
                                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                            }`}
                                        >
                                            {semOpt.label}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Searchable Session Picker (Golden Rule #7 & #8) */}
                            <SearchSelect
                                options={sessionOptions}
                                value={selectedSession?.id ? String(selectedSession.id) : ''}
                                allowEmpty={false}
                                onChange={(nextId) =>
                                    navigateWithUnsavedGuard('/academic/grades', {
                                        session_id: nextId,
                                        semester: selectedSemester,
                                    })
                                }
                                placeholder={
                                    sessions.length === 0
                                        ? `-- Belum ada sesi ${selectedSemester !== 'all' ? `semester ${selectedSemester}` : ''} --`
                                        : 'Pilih sesi penilaian...'
                                }
                                searchPlaceholder="Cari kelas, mapel, jenis, atau tanggal..."
                                className="flex-1 min-w-[230px]"
                            />

                            <button
                                type="button"
                                onClick={() => openQuickSessionModal('KOGNITIF')}
                                title="Buat Sesi Baru"
                                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold shrink-0 inline-flex items-center gap-1"
                            >
                                <i className="ri-add-line"></i>
                                <span className="hidden sm:inline">Sesi</span>
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                        {invalidCellCount > 0 ? (
                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                <i className="ri-error-warning-fill"></i>
                                <span>{invalidCellCount} Nilai Tidak Valid</span>
                            </div>
                        ) : totalUnsavedCount > 0 ? (
                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping"></span>
                                <span>{totalUnsavedCount} Draft Belum Disimpan</span>
                            </div>
                        ) : (
                            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                <span>Semua Tersimpan</span>
                            </div>
                        )}

                        {totalUnsavedCount > 0 && (
                            <button
                                type="button"
                                onClick={handleRevertDraft}
                                title="Batalkan semua perubahan draft"
                                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5"
                            >
                                <i className="ri-arrow-go-back-line"></i>
                                <span className="hidden sm:inline">Reset Draft</span>
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() => setIsAuditOpen(true)}
                            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                            title="Lihat Riwayat Perubahan"
                        >
                            <i className="ri-history-line text-lg"></i>
                        </button>

                        <button
                            type="button"
                            onClick={handleSaveAll}
                            disabled={!selectedSession || isSaving || invalidCellCount > 0}
                            title="Simpan Perubahan (Ctrl+S)"
                            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-sky-500 hover:bg-sky-600 shadow-sm shadow-sky-500/25 disabled:opacity-50 transition-colors"
                        >
                            <i className={isSaving ? 'ri-loader-4-line animate-spin' : 'ri-check-line'}></i>
                            <span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                        </button>
                    </div>
                </div>

                {!selectedSession ? (
                    <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
                        <i className="ri-calendar-check-line text-5xl text-slate-300 dark:text-slate-600"></i>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                            Belum Ada Sesi Penilaian {selectedSemester !== 'all' ? `Semester ${selectedSemester.toUpperCase()}` : ''}
                        </h2>
                        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                            Buat sesi penilaian baru untuk semester{' '}
                            <span className="font-semibold capitalize">
                                {selectedSemester !== 'all' ? selectedSemester : 'ganjil atau genap'}
                            </span>{' '}
                            untuk mulai menginput nilai atau menggunakan Excel Score Switch.
                        </p>
                        <button
                            type="button"
                            onClick={() => openQuickSessionModal('KOGNITIF')}
                            className="px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold"
                        >
                            + Buat Sesi {selectedSemester !== 'all' ? `Semester ${selectedSemester}` : 'Penilaian'}
                        </button>
                    </div>
                ) : (
                    <>
                        {/* HEADER FORM PENILAIAN (2 BARIS + TAB KATEGORI + TOGGLE SWITCH) */}
                        <section className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-4 sm:p-5 space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                                <div className="flex items-center gap-2 min-w-0">
                                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 text-xs shrink-0">
                                        <i className="ri-settings-4-line"></i>
                                    </span>
                                    {isHeaderCollapsed ? (
                                        <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 truncate">
                                            <span className="font-bold text-slate-900 dark:text-white">{meta.assessment_type}</span>
                                            {' • '}
                                            {selectedSession.subject?.name}
                                            {' • '}
                                            Kelas {selectedSession.classroom?.name}
                                            {' • '}
                                            Tgl {meta.day}-{meta.month}-{meta.year}
                                            {meta.topic ? ` • "${meta.topic}"` : ''}
                                        </p>
                                    ) : (
                                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                            Detail &amp; Konfigurasi Sesi Penilaian
                                        </span>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsHeaderCollapsed((prev) => !prev)}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition shrink-0"
                                >
                                    <i className={isHeaderCollapsed ? 'ri-arrow-down-s-line' : 'ri-arrow-up-s-line'}></i>
                                    <span>{isHeaderCollapsed ? 'Tampilkan Detail Sesi' : 'Ringkas Header'}</span>
                                </button>
                            </div>

                            {!isHeaderCollapsed && (
                            <>
                            {/* Baris 1 */}
                            <div className="flex flex-wrap items-center gap-2.5 text-sm">
                                <div className="min-w-[155px]">
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                        Jenis Asesmen
                                    </label>
                                    <select
                                        value={meta.assessment_type}
                                        onChange={(e) => {
                                            setMeta({ ...meta, assessment_type: e.target.value });
                                            setMetaDirty(true);
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-sm font-semibold text-slate-800 dark:text-white"
                                    >
                                        {assessmentTypes.map((type) => (
                                            <option key={type} value={type}>{type}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="min-w-[180px]">
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                        Mata Pelajaran
                                    </label>
                                    <div className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22] text-sm font-bold text-indigo-600 dark:text-indigo-400">
                                        {selectedSession.subject?.code} • {selectedSession.subject?.name}
                                    </div>
                                </div>

                                {/* Tanggal DD - MM - YYYY */}
                                <div>
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                        Pada Tanggal (DD - MM - YYYY)
                                    </label>
                                    <div className="flex items-center gap-1.5">
                                        <input
                                            type="text"
                                            maxLength={2}
                                            value={meta.day}
                                            onChange={(e) => {
                                                setMeta({ ...meta, day: e.target.value });
                                                setMetaDirty(true);
                                            }}
                                            className="w-12 text-center font-mono text-sm py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-slate-900 dark:text-white"
                                        />
                                        <span className="text-slate-400 font-bold">-</span>
                                        <input
                                            type="text"
                                            maxLength={2}
                                            value={meta.month}
                                            onChange={(e) => {
                                                setMeta({ ...meta, month: e.target.value });
                                                setMetaDirty(true);
                                            }}
                                            className="w-12 text-center font-mono text-sm py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-slate-900 dark:text-white"
                                        />
                                        <span className="text-slate-400 font-bold">-</span>
                                        <input
                                            type="text"
                                            maxLength={4}
                                            value={meta.year}
                                            onChange={(e) => {
                                                setMeta({ ...meta, year: e.target.value });
                                                setMetaDirty(true);
                                            }}
                                            className="w-16 text-center font-mono text-sm py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-slate-900 dark:text-white"
                                        />
                                    </div>
                                </div>

                                {/* Kelas & Tahun Ajaran */}
                                <div className="min-w-[220px]">
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                        Kelas • {selectedSession.classroom?.academic_year?.name || 'TA'} ({selectedSession.classroom?.academic_year?.semester})
                                    </label>
                                    <div className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22] text-sm font-bold text-slate-900 dark:text-white">
                                        Kelas {selectedSession.classroom?.name} (Tingkat {selectedSession.classroom?.grade_level})
                                    </div>
                                </div>

                                {/* Dengan TP */}
                                <div className="flex-1 min-w-[220px]">
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                        Dengan TP (Tujuan Pembelajaran)
                                    </label>
                                    <select
                                        value={meta.learning_objective_id}
                                        onChange={(e) => {
                                            setMeta({ ...meta, learning_objective_id: e.target.value });
                                            setMetaDirty(true);
                                        }}
                                        className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-sm font-medium text-slate-800 dark:text-white"
                                    >
                                        <option value="">Tidak Perlu</option>
                                        {availableTps.map((tp) => (
                                            <option key={tp.id} value={tp.id}>
                                                [{tp.semester === 'genap' ? 'Genap' : 'Ganjil'}] {tp.code} — {tp.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Baris 2 */}
                            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                                {!isCatatan ? (
                                    <div className="lg:col-span-5 flex flex-wrap items-center gap-3">
                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                                Score Max
                                            </label>
                                            <input
                                                type="number"
                                                min="1"
                                                value={meta.score_max}
                                                onChange={(e) => {
                                                    setMeta({ ...meta, score_max: Number(e.target.value) || 100 });
                                                    setMetaDirty(true);
                                                }}
                                                className="w-20 text-center font-mono text-sm font-semibold py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-slate-900 dark:text-white"
                                            />
                                        </div>

                                        <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-xs space-y-0.5">
                                            <div className="text-slate-500 dark:text-slate-400">
                                                Skala Nilai: <strong className="font-mono text-slate-800 dark:text-white">{scoreMax}</strong>
                                            </div>
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-bold text-slate-700 dark:text-slate-300">KKM :</span>
                                                <input
                                                    type="number"
                                                    min="0"
                                                    max="100"
                                                    value={meta.kkm}
                                                    onChange={(e) => {
                                                        setMeta({ ...meta, kkm: Number(e.target.value) || 0 });
                                                        setMetaDirty(true);
                                                    }}
                                                    className="w-12 text-center font-mono font-bold text-sky-600 dark:text-sky-400 bg-white dark:bg-[#18262d] border border-slate-200 dark:border-slate-700 rounded px-1 py-0.5 text-xs"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                                Bobot Sesi
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="0.1"
                                                value={meta.session_weight}
                                                onChange={(e) => {
                                                    setMeta({ ...meta, session_weight: Number(e.target.value) || 0 });
                                                    setMetaDirty(true);
                                                }}
                                                className="w-20 text-center font-mono text-sm font-semibold py-2 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-slate-900 dark:text-white"
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="lg:col-span-5">
                                        <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs text-amber-800 dark:text-amber-300">
                                            Mode <strong>CATATAN</strong> (Observasi Perilaku) • Bobot Rapor <strong>0%</strong>
                                        </div>
                                    </div>
                                )}

                                {/* Guru */}
                                <div className="lg:col-span-4">
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                        Guru (Pilih atau Ketik Manual)
                                    </label>
                                    <div className="flex items-center gap-2">
                                        <select
                                            value={meta.teacher_id}
                                            onChange={(e) => {
                                                setMeta({ ...meta, teacher_id: e.target.value });
                                                setMetaDirty(true);
                                            }}
                                            className="w-1/2 px-3 py-2 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/60 dark:bg-amber-950/20 text-sm font-semibold text-slate-900 dark:text-white"
                                        >
                                            <option value="">Guru Manual...</option>
                                            {teachers.map((t) => (
                                                <option key={t.id} value={t.id}>{t.full_name}</option>
                                            ))}
                                        </select>
                                        <input
                                            type="text"
                                            value={meta.custom_teacher_name}
                                            onChange={(e) => {
                                                setMeta({ ...meta, custom_teacher_name: e.target.value });
                                                setMetaDirty(true);
                                            }}
                                            placeholder="Nama guru manual..."
                                            className="w-1/2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-sm text-slate-800 dark:text-white"
                                        />
                                    </div>
                                </div>

                                {/* Materi Pembelajaran */}
                                <div className="lg:col-span-3">
                                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                        Materi Pembelajaran
                                    </label>
                                    <input
                                        type="text"
                                        value={meta.topic}
                                        onChange={(e) => {
                                            setMeta({ ...meta, topic: e.target.value });
                                            setMetaDirty(true);
                                        }}
                                        placeholder="Topik materi pembelajaran..."
                                        className="w-full px-3 py-2 rounded-xl border border-amber-300/80 dark:border-amber-700/60 bg-amber-50/50 dark:bg-[#101c22] text-sm font-medium text-slate-900 dark:text-white"
                                    />
                                </div>
                            </div>
                            </>
                            )}

                            {/* Tab Kategori Penilaian (Strict 2 Modes: KOGNITIF & CATATAN) + Toggle Score Switch */}
                            <div className="border-t border-slate-100 dark:border-slate-800 pt-3 flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                                    <button
                                        type="button"
                                        onClick={() => handleCategoryTabClick('KOGNITIF')}
                                        className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition flex items-center gap-2 ${
                                            !isCatatan
                                                ? 'bg-slate-900 dark:bg-sky-500 text-white shadow-xs'
                                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        <span>Kognitif (100% Rapor)</span>
                                        {!isCatatan && (
                                            <span className="text-[11px] font-mono px-1.5 py-0.5 rounded-md bg-white/15 text-white">
                                                {components.length}
                                            </span>
                                        )}
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => handleCategoryTabClick('CATATAN')}
                                        className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition flex items-center gap-2 ${
                                            isCatatan
                                                ? 'bg-slate-900 dark:bg-amber-500 text-white shadow-xs'
                                                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        <span>Catatan Perilaku (0%)</span>
                                    </button>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => setSwitchOpen((prev) => !prev)}
                                    title="Buka/Tutup panel Score Switch (Ctrl+Shift+E)"
                                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition ${
                                        switchOpen
                                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                                            : 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/40'
                                    }`}
                                >
                                    <i className="ri-arrow-left-right-line"></i>
                                    <span>
                                        {switchOpen ? 'Score Switch: Aktif (Paste Excel)' : 'Score Switch: Aktifkan Paste Excel'}
                                    </span>
                                    <kbd className="hidden md:inline-block text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/10 dark:bg-white/10">
                                        Ctrl+Shift+E
                                    </kbd>
                                </button>
                            </div>
                        </section>

                        {/* PANEL SCORE SWITCH */}
                        <ScoreSwitchPanel
                            isOpen={switchOpen}
                            onClose={() => setSwitchOpen(false)}
                            components={components}
                            targetComponentIdx={targetComponentIdx}
                            setTargetComponentIdx={setTargetComponentIdx}
                            matchMode={matchMode}
                            setMatchMode={setMatchMode}
                            pasteText={pasteText}
                            setPasteText={setPasteText}
                            parsedPreview={parsedSwitchPreview}
                            scoreMax={scoreMax}
                            onApply={handleApplyExcelSwitch}
                            onFillSample={() => {
                                const sample = visibleStudents.map((_, i) => Math.min(scoreMax, 76 + ((i * 3) % 23)));
                                setPasteText(sample.join('\n'));
                            }}
                            onClear={() => setPasteText('')}
                            isNoteOnly={isCatatan}
                        />

                        {/* RINGKASAN KPI KELAS REAL-TIME (KLIK UNTUK FILTER CEPAT) */}
                        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                            <button
                                type="button"
                                onClick={() => setStatusFilter('ALL')}
                                className={`text-left bg-white dark:bg-[#18262d] rounded-2xl border p-4 shadow-sm transition cursor-pointer ${
                                    statusFilter === 'ALL'
                                        ? 'border-sky-400 dark:border-sky-600 ring-2 ring-sky-500/15'
                                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Rata-rata Kelas</span>
                                    <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400">
                                        <i className="ri-line-chart-line"></i>
                                    </span>
                                </div>
                                <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                                    <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                                        {kpi.isCatatan ? 'N/A' : kpi.avgClass.toFixed(1)}
                                    </span>
                                    {kpi.isCatatan ? (
                                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300">
                                            Mode Deskripsi
                                        </span>
                                    ) : (
                                        <span
                                            className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                                                kpi.avgClass >= kkm
                                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                                                    : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                            }`}
                                        >
                                            {kpi.avgClass >= kkm ? 'Di atas KKM' : 'Di bawah KKM'}
                                        </span>
                                    )}
                                </div>
                                <div className="mt-1 text-[11px] text-slate-400">
                                    Klik: Tampilkan semua siswa
                                </div>
                            </button>

                            <button
                                type="button"
                                disabled={kpi.isCatatan}
                                onClick={() =>
                                    !kpi.isCatatan && setStatusFilter((prev) => (prev === 'REMEDIAL' ? 'ALL' : 'REMEDIAL'))
                                }
                                className={`text-left bg-white dark:bg-[#18262d] rounded-2xl border p-4 shadow-sm transition ${
                                    kpi.isCatatan ? 'cursor-default' : 'cursor-pointer'
                                } ${
                                    statusFilter === 'REMEDIAL'
                                        ? 'border-rose-400 dark:border-rose-600 ring-2 ring-rose-500/20'
                                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                                        Ketuntasan (KKM {kkm})
                                    </span>
                                    <span className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400">
                                        <i className="ri-checkbox-circle-line"></i>
                                    </span>
                                </div>
                                <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                                    <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                                        {kpi.isCatatan ? '—' : `${kpi.passRate}%`}
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                        {kpi.isCatatan ? 'Penilaian kualitatif' : `${kpi.passed}/${kpi.totalFinals} siswa tuntas`}
                                    </span>
                                </div>
                                {!kpi.isCatatan && (
                                    <div className="mt-1 text-[11px] text-slate-400">
                                        {statusFilter === 'REMEDIAL' ? 'Filter aktif: Di bawah KKM' : 'Klik: Filter di bawah KKM'}
                                    </div>
                                )}
                            </button>

                            <div className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Tertinggi / Terendah</span>
                                    <span className="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400">
                                        <i className="ri-arrow-up-down-line"></i>
                                    </span>
                                </div>
                                <div className="mt-2 flex items-baseline gap-2">
                                    <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                                        {kpi.isCatatan ? '—' : `${kpi.highest} / ${kpi.lowest}`}
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400">rentang nilai</span>
                                </div>
                                <div className="mt-1 text-[11px] text-slate-400">
                                    Skala maksimal sesi: {scoreMax}
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => setStatusFilter((prev) => (prev === 'INCOMPLETE' ? 'ALL' : 'INCOMPLETE'))}
                                className={`text-left bg-white dark:bg-[#18262d] rounded-2xl border p-4 shadow-sm transition cursor-pointer ${
                                    statusFilter === 'INCOMPLETE'
                                        ? 'border-amber-400 dark:border-amber-600 ring-2 ring-amber-500/20'
                                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                }`}
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Kelengkapan Input</span>
                                    <span className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                        <i className="ri-file-list-3-line"></i>
                                    </span>
                                </div>
                                <div className="mt-2 flex items-baseline gap-2 flex-wrap">
                                    <span className="text-2xl font-bold font-mono text-slate-900 dark:text-white">
                                        {kpi.completion}%
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400">
                                        {kpi.isCatatan ? `${kpi.emptyCount} catatan kosong` : `${kpi.emptyCells} sel kosong`}
                                    </span>
                                </div>
                                <div className="mt-1 text-[11px] text-slate-400">
                                    {statusFilter === 'INCOMPLETE' ? 'Filter aktif: Belum lengkap' : 'Klik: Filter belum lengkap'}
                                </div>
                            </button>
                        </section>

                        {/* TOOLBAR TABEL & SPREADSHEET */}
                        <section className="bg-white dark:bg-[#18262d] rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden flex flex-col">
                            <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50/50 dark:bg-[#101c22]/40">
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <div className="relative w-full sm:w-64">
                                        <i className="ri-search-line text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"></i>
                                        <input
                                            type="text"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Cari nama atau NIS siswa..."
                                            className="w-full pl-9 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-sky-500/30"
                                        />
                                        {searchQuery && (
                                            <button
                                                type="button"
                                                onClick={() => setSearchQuery('')}
                                                title="Bersihkan pencarian"
                                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                                            >
                                                <i className="ri-close-line"></i>
                                            </button>
                                        )}
                                    </div>

                                    <select
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value)}
                                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#101c22] text-sm text-slate-700 dark:text-slate-200"
                                    >
                                        <option value="ALL">Semua Siswa</option>
                                        {!isCatatan && <option value="REMEDIAL">Di Bawah KKM</option>}
                                        <option value="INCOMPLETE">Belum Lengkap</option>
                                        <option value="UNSAVED">Belum Disimpan</option>
                                    </select>

                                    {(searchQuery.trim() !== '' || statusFilter !== 'ALL') && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setSearchQuery('');
                                                setStatusFilter('ALL');
                                            }}
                                            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition"
                                        >
                                            <i className="ri-filter-off-line"></i>
                                            <span>Reset Filter</span>
                                        </button>
                                    )}
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                    {!isCatatan && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setIsBatchOpen(true)}
                                                disabled={components.length === 0 || students.length === 0}
                                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                                            >
                                                <i className="ri-flashlight-line text-indigo-500"></i>
                                                <span>Isi Kosong (Batch)</span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={() => {
                                                    compForm.reset();
                                                    setIsAddCompOpen(true);
                                                }}
                                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                                            >
                                                <i className="ri-add-line text-emerald-500"></i>
                                                <span>Tambah Kolom Nilai</span>
                                            </button>
                                        </>
                                    )}

                                    <button
                                        type="button"
                                        onClick={handleExportCSV}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                                    >
                                        <i className="ri-download-2-line text-slate-400"></i>
                                        <span>Export CSV</span>
                                    </button>
                                </div>
                            </div>

                            {/* Active Context & Total Weight Bar */}
                            {!isCatatan && (
                                <div className="px-4 py-2.5 bg-sky-50/60 dark:bg-sky-950/30 border-b border-sky-100 dark:border-sky-900/40 flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div className="flex flex-wrap items-center gap-1.5 text-slate-700 dark:text-slate-300">
                                        <span className="font-semibold text-slate-900 dark:text-white">Sesi Aktif:</span>
                                        <span>
                                            {meta.assessment_type} • {selectedSession.subject?.name} • Tgl {meta.day}-{meta.month}-{meta.year}
                                            {meta.topic ? ` • Materi: "${meta.topic}"` : ''}
                                        </span>
                                    </div>
                                    <span
                                        className={`font-mono font-semibold px-2.5 py-0.5 rounded-md ${
                                            Math.round(totalWeight) === 100
                                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                                : 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                        }`}
                                    >
                                        Total Bobot: {totalWeight.toFixed(0)}%
                                        {Math.round(totalWeight) !== 100 && ' (Idealnya 100%)'}
                                    </span>
                                </div>
                            )}

                            {/* Spreadsheet Table */}
                            <div className="overflow-x-auto max-h-[62vh] relative" ref={gridRef}>
                                <table className="w-full border-collapse text-left text-sm">
                                    <thead className="bg-slate-100 dark:bg-[#101c22] text-slate-600 dark:text-slate-400 text-xs uppercase tracking-wider sticky top-0 z-10 border-b border-slate-200 dark:border-slate-800">
                                        <tr>
                                            <th className="py-3 px-3 w-12 text-center sticky left-0 z-20 bg-slate-100 dark:bg-[#101c22] border-r border-slate-200 dark:border-slate-800">
                                                NO
                                            </th>
                                            <th className="py-3 px-3 w-28 sticky left-12 z-20 bg-slate-100 dark:bg-[#101c22] border-r border-slate-200 dark:border-slate-800 hidden sm:table-cell">
                                                NIS
                                            </th>
                                            <th className="py-3 px-4 min-w-[215px] sticky left-12 sm:left-40 z-20 bg-slate-100 dark:bg-[#101c22] border-r border-slate-200 dark:border-slate-800">
                                                Nama Siswa
                                            </th>

                                            {!isCatatan ? (
                                                <>
                                                    {components.map((comp, idx) => (
                                                        <th key={comp.id} className="py-2.5 px-3 min-w-[160px] text-center border-l border-slate-200/80 dark:border-slate-800">
                                                            <div className="font-semibold text-slate-800 dark:text-slate-200 normal-case text-xs leading-snug flex items-center justify-center gap-1.5">
                                                                <span>{comp.title}</span>
                                                                {idx === 0 && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setSwitchOpen(true)}
                                                                        className="text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-200 transition"
                                                                        title="Buka mode paste dari Excel"
                                                                    >
                                                                        Switch
                                                                    </button>
                                                                )}
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setDeletingComponent(comp)}
                                                                    className="p-1 rounded-md text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                                                                    title={`Hapus Kolom ${comp.title}`}
                                                                >
                                                                    <i className="ri-delete-bin-line text-xs"></i>
                                                                </button>
                                                            </div>
                                                            <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400 mt-0.5">
                                                                Bobot {comp.weight_percentage}% • Max {scoreMax}
                                                            </div>
                                                        </th>
                                                    ))}
                                                    <th className="py-3 px-3 min-w-[105px] text-center bg-slate-200/60 dark:bg-slate-800/60 border-l border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200">
                                                        Nilai Akhir
                                                    </th>
                                                    <th className="py-3 px-3 min-w-[105px] text-center bg-slate-200/60 dark:bg-slate-800/60 text-slate-800 dark:text-slate-200">
                                                        Predikat
                                                    </th>
                                                    <th className="py-3 px-4 min-w-[220px] border-l border-slate-200/80 dark:border-slate-800">
                                                        Catatan Guru
                                                    </th>
                                                </>
                                            ) : (
                                                <>
                                                    <th className="py-3 px-4 w-48 border-l border-slate-200/80 dark:border-slate-800">
                                                        Tag Perilaku
                                                    </th>
                                                    <th className="py-3 px-4 min-w-[320px] border-l border-slate-200/80 dark:border-slate-800">
                                                        Catatan Observasi Perilaku
                                                    </th>
                                                </>
                                            )}

                                            <th className="py-3 px-3 w-24 text-center border-l border-slate-200/80 dark:border-slate-800">
                                                Status
                                            </th>
                                        </tr>
                                    </thead>

                                    <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 bg-white dark:bg-[#18262d]">
                                        {visibleStudents.length === 0 ? (
                                            <tr>
                                                <td colSpan={12} className="py-12 text-center text-slate-500 dark:text-slate-400">
                                                    <div className="text-sm font-medium">
                                                        Tidak ada data siswa yang cocok dengan filter.
                                                    </div>
                                                    {(searchQuery || statusFilter !== 'ALL') && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSearchQuery('');
                                                                setStatusFilter('ALL');
                                                            }}
                                                            className="mt-2 text-xs font-semibold text-sky-500 hover:underline"
                                                        >
                                                            Reset Filter Pencarian
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ) : (
                                            visibleStudents.map((student, rowIdx) => {
                                                const invalid = isStudentRowInvalid(student.id);
                                                const dirty = isStudentRowDirty(student.id);
                                                const finalScore = calculateFinalScore(student.id);
                                                const predikat = getPredikatInfo(finalScore, kkm);
                                                const primaryCompId = components[0]?.id;
                                                const rowNoteVal = primaryCompId
                                                    ? draftGradeMap[`${primaryCompId}:${student.id}`]?.inline_note || ''
                                                    : '';
                                                const behaviorEntry = draftNoteMap[student.id] || {
                                                    behavior_tag: 'NETRAL',
                                                    behavior_note: '',
                                                };

                                                return (
                                                    <tr key={student.id} className="group hover:bg-sky-50/30 dark:hover:bg-slate-800/40 transition-colors">
                                                        <td className="py-2 px-3 text-center font-mono text-xs text-slate-500 sticky left-0 z-10 bg-white dark:bg-[#18262d] group-hover:bg-sky-50/80 dark:group-hover:bg-slate-800 border-r border-slate-200/80 dark:border-slate-800">
                                                            {rowIdx + 1}.
                                                        </td>
                                                        <td className="py-2 px-3 font-mono text-xs text-slate-600 dark:text-slate-300 sticky left-12 z-10 bg-white dark:bg-[#18262d] group-hover:bg-sky-50/80 dark:group-hover:bg-slate-800 border-r border-slate-200/80 dark:border-slate-800 hidden sm:table-cell">
                                                            {student.nis}
                                                        </td>
                                                        <td className="py-2 px-4 font-medium text-slate-800 dark:text-slate-100 sticky left-12 sm:left-40 z-10 bg-white dark:bg-[#18262d] group-hover:bg-sky-50/80 dark:group-hover:bg-slate-800 border-r border-slate-200/80 dark:border-slate-800">
                                                            <div className="truncate max-w-[205px]" title={student.full_name}>
                                                                {student.full_name}
                                                            </div>
                                                            <div className="text-[11px] font-mono text-slate-400 sm:hidden">
                                                                {student.nis}
                                                            </div>
                                                        </td>

                                                        {!isCatatan ? (
                                                            <>
                                                                {components.map((comp, colIdx) => {
                                                                    const cell = draftGradeMap[`${comp.id}:${student.id}`] || { raw_score: '', inline_note: '' };
                                                                    const valStr = cell.raw_score;
                                                                    const cellInvalid = isCellInvalid(student.id, comp.id);
                                                                    const cellDirty = dirtyKeys.has(`G:${comp.id}:${student.id}`);
                                                                    const normalized = valStr !== '' ? (Number(valStr) / scoreMax) * 100 : null;

                                                                    let inputClass =
                                                                        'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-[#101c22] text-slate-900 dark:text-white focus:bg-white dark:focus:bg-[#18262d] focus:border-sky-500';
                                                                    if (cellInvalid) {
                                                                        inputClass =
                                                                            'border-rose-500 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-bold focus:border-rose-600';
                                                                    } else if (cellDirty) {
                                                                        inputClass =
                                                                            'border-amber-400 bg-amber-50/70 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 font-semibold focus:border-amber-500';
                                                                    } else if (normalized !== null && normalized < kkm) {
                                                                        inputClass =
                                                                            'border-slate-200 dark:border-slate-700 bg-rose-50/40 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 font-semibold focus:border-sky-500';
                                                                    }

                                                                    return (
                                                                        <td key={comp.id} className="py-1.5 px-2.5 text-center border-l border-slate-100 dark:border-slate-800">
                                                                            <input
                                                                                type="number"
                                                                                min="0"
                                                                                max={scoreMax}
                                                                                step="0.5"
                                                                                value={valStr}
                                                                                placeholder="—"
                                                                                data-row={rowIdx}
                                                                                data-col={colIdx}
                                                                                onFocus={(e) => e.target.select()}
                                                                                onPaste={(e) => handleDirectCellPaste(e, rowIdx, colIdx)}
                                                                                onChange={(e) => updateDraftGrade(student.id, comp.id, 'raw_score', e.target.value)}
                                                                                onKeyDown={(e) => handleGridKeydown(e, rowIdx, colIdx)}
                                                                                className={`w-20 mx-auto block text-center font-mono text-sm py-1.5 px-2 rounded-lg border transition focus:outline-none focus:ring-2 focus:ring-sky-500/25 ${inputClass}`}
                                                                            />
                                                                            {scoreMax !== 100 && normalized !== null && !cellInvalid && (
                                                                                <div className="text-[10px] font-mono text-slate-400 mt-0.5 leading-none">
                                                                                    = {normalized.toFixed(1)}
                                                                                </div>
                                                                            )}
                                                                        </td>
                                                                    );
                                                                })}

                                                                <td
                                                                    className={`py-2 px-3 text-center font-mono text-sm bg-slate-50/70 dark:bg-[#101c22]/60 border-l border-slate-200/80 dark:border-slate-800 ${
                                                                        finalScore === null
                                                                            ? 'text-slate-400'
                                                                            : finalScore < kkm
                                                                                ? 'text-rose-600 dark:text-rose-400 font-bold'
                                                                                : 'text-slate-900 dark:text-white font-bold'
                                                                    }`}
                                                                >
                                                                    {finalScore !== null ? finalScore.toFixed(1) : '—'}
                                                                </td>

                                                                <td className="py-2 px-3 text-center bg-slate-50/70 dark:bg-[#101c22]/60">
                                                                    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs border ${predikat.badgeClass}`}>
                                                                        <span className="font-mono font-bold">{predikat.grade}</span>
                                                                        <span className="hidden xl:inline">• {predikat.label}</span>
                                                                    </span>
                                                                </td>

                                                                <td className="py-1.5 px-3 border-l border-slate-100 dark:border-slate-800">
                                                                    <input
                                                                        type="text"
                                                                        value={rowNoteVal}
                                                                        placeholder="Tambahkan catatan singkat..."
                                                                        data-row={rowIdx}
                                                                        data-col={components.length}
                                                                        onChange={(e) => updateRowInlineNote(student.id, e.target.value)}
                                                                        onKeyDown={(e) => handleGridKeydown(e, rowIdx, components.length)}
                                                                        className="w-full text-xs py-1.5 px-2.5 rounded-lg border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-sky-500 focus:bg-white dark:focus:bg-[#101c22] bg-transparent text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                                                                    />
                                                                </td>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <td className="py-1.5 px-3 border-l border-slate-100 dark:border-slate-800">
                                                                    <select
                                                                        value={behaviorEntry.behavior_tag}
                                                                        onChange={(e) => updateDraftBehavior(student.id, 'behavior_tag', e.target.value)}
                                                                        className="w-full px-2.5 py-1.5 text-xs font-mono font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#101c22] text-slate-800 dark:text-white"
                                                                    >
                                                                        <option value="POSITIF">POSITIF</option>
                                                                        <option value="NETRAL">NETRAL</option>
                                                                        <option value="PERLU_PEMBINAAN">PERLU_PEMBINAAN</option>
                                                                    </select>
                                                                </td>
                                                                <td className="py-1.5 px-3 border-l border-slate-100 dark:border-slate-800">
                                                                    <input
                                                                        type="text"
                                                                        value={behaviorEntry.behavior_note}
                                                                        onChange={(e) => updateDraftBehavior(student.id, 'behavior_note', e.target.value)}
                                                                        placeholder="Tuliskan catatan perilaku siswa di kelas..."
                                                                        className="w-full text-xs py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-[#101c22] text-slate-800 dark:text-white focus:border-sky-500 focus:outline-none"
                                                                    />
                                                                </td>
                                                            </>
                                                        )}

                                                        <td className="py-2 px-3 text-center border-l border-slate-100 dark:border-slate-800">
                                                            {invalid ? (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                                                    Invalid
                                                                </span>
                                                            ) : dirty ? (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                                                    Draft
                                                                </span>
                                                            ) : (
                                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                                                    Saved
                                                                </span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {/* Table Footer */}
                            <div className="px-4 py-3 bg-slate-50 dark:bg-[#101c22]/60 border-t border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                                <div className="flex flex-wrap items-center gap-3">
                                    <span>
                                        Menampilkan <strong className="text-slate-700 dark:text-slate-200">{visibleStudents.length}</strong> dari{' '}
                                        <strong className="text-slate-700 dark:text-slate-200">{students.length}</strong> siswa ({selectedSession.classroom?.name})
                                    </span>
                                    <span className="hidden md:inline-flex items-center gap-2 text-[11px] text-slate-400">
                                        <span>• Pintasan:</span>
                                        <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">Enter / Panah</kbd>
                                        <span>navigasi</span>
                                        <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">Ctrl+V</kbd>
                                        <span>paste Excel</span>
                                        <kbd className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono">Ctrl+S</kbd>
                                        <span>simpan</span>
                                    </span>
                                </div>
                                <div className="flex flex-wrap items-center gap-4">
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500"></span> Tersimpan
                                    </span>
                                    <span className="flex items-center gap-1.5">
                                        <span className="w-2.5 h-2.5 rounded-xs bg-amber-400"></span> Belum Disimpan
                                    </span>
                                    {!isCatatan && (
                                        <span className="flex items-center gap-1.5">
                                            <span className="w-2.5 h-2.5 rounded-xs bg-rose-500"></span> Tidak Valid (0–{scoreMax})
                                        </span>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* FLOATING STICKY DRAFT ACTION BAR */}
                        {totalUnsavedCount > 0 && (
                            <div className="sticky bottom-4 z-30 flex justify-center pointer-events-none">
                                <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-900/95 dark:bg-slate-950/95 backdrop-blur-md text-white shadow-xl border border-slate-700/80 max-w-2xl w-full">
                                    <div className="flex items-center gap-2.5 text-xs sm:text-sm">
                                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0"></span>
                                        <span>
                                            <strong>{totalUnsavedCount}</strong> perubahan belum disimpan
                                        </span>
                                        {invalidCellCount > 0 && (
                                            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-xs font-semibold">
                                                {invalidCellCount} sel tidak valid
                                            </span>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 ml-auto">
                                        <button
                                            type="button"
                                            onClick={handleRevertDraft}
                                            disabled={isSaving}
                                            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition disabled:opacity-50"
                                        >
                                            <i className="ri-arrow-go-back-line mr-1"></i>
                                            Reset Draft
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleSaveAll}
                                            disabled={isSaving || invalidCellCount > 0}
                                            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-white shadow-sm transition disabled:opacity-50"
                                        >
                                            <i className="ri-save-3-line"></i>
                                            <span>{isSaving ? 'Menyimpan...' : 'Simpan (Ctrl+S)'}</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* MODAL: ISI NILAI KOSONG (BATCH FILL) */}
            <Modal
                isOpen={isBatchOpen}
                onClose={() => setIsBatchOpen(false)}
                title="Isi Nilai Kosong (Batch Fill)"
                subtitle="Terapkan nilai default ke seluruh sel yang masih kosong."
                maxWidth="max-w-md"
            >
                <form onSubmit={handleExecuteBatchFill} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                            Target Komponen
                        </label>
                        <select
                            value={batchTarget}
                            onChange={(e) => setBatchTarget(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        >
                            <option value="ALL_EMPTY">Semua Komponen Kosong di Sesi Ini</option>
                            {components.map((c) => (
                                <option key={c.id} value={c.id}>
                                    {c.title} ({c.weight_percentage}%)
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                            Nilai Default (0–{scoreMax})
                        </label>
                        <input
                            type="number"
                            min="0"
                            max={scoreMax}
                            step="0.5"
                            value={batchScore}
                            onChange={(e) => setBatchScore(e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            required
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsBatchOpen(false)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white"
                        >
                            Terapkan ke Sel Kosong
                        </button>
                    </div>
                </form>
            </Modal>

            {/* MODAL: TAMBAH KOLOM KOMPONEN NILAI */}
            <Modal
                isOpen={isAddCompOpen}
                onClose={() => setIsAddCompOpen(false)}
                title="Tambah Kolom Komponen Nilai"
                subtitle="Kolom baru akan langsung ditambahkan ke sesi KOGNITIF aktif."
                maxWidth="max-w-md"
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!selectedSession) return;
                        compForm.post(`/academic/grades/${selectedSession.id}/quick-component`, {
                            preserveScroll: true,
                            onSuccess: () => setIsAddCompOpen(false),
                        });
                    }}
                    className="space-y-4"
                >
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                            Nama Komponen / Tugas
                        </label>
                        <input
                            type="text"
                            value={compForm.data.title}
                            onChange={(e) => compForm.setData('title', e.target.value)}
                            placeholder="Contoh: Proyek Flowchart"
                            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                            Bobot (%)
                        </label>
                        <input
                            type="number"
                            min="1"
                            max="100"
                            step="0.5"
                            value={compForm.data.weight_percentage}
                            onChange={(e) => compForm.setData('weight_percentage', e.target.value)}
                            className="w-full px-3.5 py-2.5 text-sm font-mono rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            required
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsAddCompOpen(false)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={compForm.processing}
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white"
                        >
                            Tambahkan Kolom
                        </button>
                    </div>
                </form>
            </Modal>

            {/* MODAL: BUAT SESI PENILAIAN CEPAT */}
            <Modal
                isOpen={isNewSessionOpen}
                onClose={() => setIsNewSessionOpen(false)}
                title="Buat Sesi Penilaian Baru"
                subtitle="Buat sesi KOGNITIF atau CATATAN untuk semester ganjil maupun genap."
                maxWidth="max-w-lg"
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        newSessionForm.post('/academic/grades/quick-session', {
                            onSuccess: () => setIsNewSessionOpen(false),
                        });
                    }}
                    className="space-y-4"
                >
                    <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                            Filter Semester Kelas
                        </label>
                        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700">
                            {[
                                { key: 'all', label: 'Semua' },
                                { key: 'ganjil', label: 'Ganjil' },
                                { key: 'genap', label: 'Genap' },
                            ].map((opt) => (
                                <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => {
                                        setModalSemesterFilter(opt.key);
                                        const matched = opt.key === 'all'
                                            ? classrooms
                                            : classrooms.filter((c) => c.academic_year?.semester === opt.key);
                                        if (matched.length > 0) {
                                            newSessionForm.setData('classroom_id', matched[0].id);
                                        }
                                    }}
                                    className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                                        modalSemesterFilter === opt.key
                                            ? 'bg-sky-500 text-white shadow-xs'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                                    }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Kelas</label>
                            <select
                                value={newSessionForm.data.classroom_id}
                                onChange={(e) => newSessionForm.setData('classroom_id', e.target.value)}
                                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Kelas --</option>
                                {modalClassrooms.map((c) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name} (TA {c.academic_year?.name} • {c.academic_year?.semester})
                                    </option>
                                ))}
                            </select>
                            {modalClassrooms.length === 0 && (
                                <p className="text-[11px] text-amber-500 mt-1">
                                    Belum ada kelas di semester {modalSemesterFilter}. Buat kelas di Master → Data Kelas.
                                </p>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Mata Pelajaran</label>
                            <select
                                value={newSessionForm.data.subject_id}
                                onChange={(e) => newSessionForm.setData('subject_id', e.target.value)}
                                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="">-- Pilih Mapel --</option>
                                {subjects.map((s) => (
                                    <option key={s.id} value={s.id}>{s.code} - {s.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Mode Kategori</label>
                            <select
                                value={newSessionForm.data.category_code}
                                onChange={(e) => newSessionForm.setData('category_code', e.target.value)}
                                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                <option value="KOGNITIF">[KOGNITIF] Nilai Angka (100%)</option>
                                <option value="CATATAN">[CATATAN] Observasi Perilaku (0%)</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Jenis Asesmen</label>
                            <select
                                value={newSessionForm.data.assessment_type}
                                onChange={(e) => newSessionForm.setData('assessment_type', e.target.value)}
                                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            >
                                {assessmentTypes.map((t) => (
                                    <option key={t} value={t}>{t}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">
                                Tujuan Pembelajaran (TP)
                            </label>
                            <select
                                value={newSessionForm.data.learning_objective_id}
                                onChange={(e) => newSessionForm.setData('learning_objective_id', e.target.value)}
                                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                            >
                                <option value="">Tidak Perlu</option>
                                {modalTps.map((tp) => (
                                    <option key={tp.id} value={tp.id}>
                                        [{tp.semester}] {tp.code} — {tp.title}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Tanggal</label>
                            <input
                                type="date"
                                value={newSessionForm.data.assessed_at}
                                onChange={(e) => newSessionForm.setData('assessed_at', e.target.value)}
                                className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Materi (Opsional)</label>
                        <input
                            type="text"
                            value={newSessionForm.data.topic}
                            onChange={(e) => newSessionForm.setData('topic', e.target.value)}
                            placeholder="Topik pembelajaran..."
                            className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-[#101c22] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white"
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setIsNewSessionOpen(false)}
                            className="px-4 py-2 text-sm font-medium rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                        >
                            Batal
                        </button>
                        <button
                            type="submit"
                            disabled={newSessionForm.processing}
                            className="px-4 py-2 text-sm font-semibold rounded-xl bg-sky-500 hover:bg-sky-600 text-white"
                        >
                            Buat & Buka Sesi
                        </button>
                    </div>
                </form>
            </Modal>

            {/* MODAL: JEJAK AUDIT TERBARU */}
            <Modal
                isOpen={isAuditOpen}
                onClose={() => setIsAuditOpen(false)}
                title="Jejak Audit Perubahan Nilai"
                subtitle="10 aktivitas perubahan terakhir pada database."
                maxWidth="max-w-lg"
            >
                <div className="space-y-3">
                    <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        {(recentAuditLogs || []).length === 0 ? (
                            <div className="py-8 text-center text-sm text-slate-400">Belum ada log audit.</div>
                        ) : (
                            recentAuditLogs.map((log) => (
                                <div key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                                    <div>
                                        <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                            {log.student?.full_name || '-'}{' '}
                                            <span className="font-normal text-slate-400">• {log.field_changed}</span>
                                        </div>
                                        <div className="text-[11px] text-slate-400 mt-0.5">
                                            {log.context_snapshot} • oleh {log.actor_name}
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                            {log.old_value ?? 'NULL'} → {log.new_value ?? 'NULL'}
                                        </span>
                                        <div className="text-[10px] font-mono text-slate-400 mt-1">
                                            {log.input_method}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <Link
                            href="/academic/audit-logs"
                            className="text-xs font-semibold text-sky-500 hover:underline"
                        >
                            Buka Log Audit Lengkap →
                        </Link>
                        <button
                            type="button"
                            onClick={() => setIsAuditOpen(false)}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            </Modal>

            <DeleteConfirmModal
                isOpen={Boolean(deletingComponent)}
                onClose={() => setDeletingComponent(null)}
                onConfirm={handleDeleteComponent}
                processing={isDeletingComponent}
                itemName={deletingComponent ? `kolom "${deletingComponent.title}"` : ''}
                description="Seluruh nilai siswa yang sudah tersimpan pada kolom ini akan ikut terhapus permanen."
            />

            {/* MODAL: KONFIRMASI PERUBAHAN BELUM DISIMPAN */}
            <Modal
                isOpen={Boolean(pendingNav)}
                onClose={() => setPendingNav(null)}
                title="Perubahan Belum Disimpan"
                subtitle="Anda memiliki perubahan nilai atau metadata sesi yang masih berstatus draft."
                maxWidth="max-w-md"
            >
                <div className="space-y-4">
                    <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs sm:text-sm text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                        <i className="ri-error-warning-line text-lg shrink-0 mt-0.5"></i>
                        <span>
                            Terdapat <strong>{totalUnsavedCount}</strong> perubahan belum disimpan. Jika berpindah sesi atau semester sekarang, seluruh draft tersebut akan hilang.
                        </span>
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={() => setPendingNav(null)}
                            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700"
                        >
                            Tetap di Sini
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const navTarget = pendingNav;
                                setPendingNav(null);
                                if (navTarget) {
                                    router.get(navTarget.url, navTarget.params);
                                }
                            }}
                            className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-rose-500 hover:bg-rose-600 text-white"
                        >
                            Buang Perubahan &amp; Pindah
                        </button>
                    </div>
                </div>
            </Modal>
        </AppLayout>
    );
}
