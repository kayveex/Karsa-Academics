<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\AssessmentCategory;
use App\Models\AssessmentComponent;
use App\Models\AssessmentSession;
use App\Models\Classroom;
use App\Models\GradeAuditLog;
use App\Models\LearningObjective;
use App\Models\Student;
use App\Models\StudentBehaviorNote;
use App\Models\StudentGrade;
use App\Models\Subject;
use App\Models\Teacher;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class StudentGradeController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $allSessions = AssessmentSession::query()
            ->forUser($user)
            ->with([
                'classroom:id,academic_year_id,name,grade_level',
                'classroom.academicYear:id,name,semester,is_active',
                'subject:id,code,name',
                'assessmentCategory:id,code,name,input_type,rapor_weight',
                'learningObjective:id,code,title,subject_id,grade_level',
                'teacher:id,teacher_code,full_name',
                'components' => fn ($q) => $q->orderBy('sort_order')->orderBy('id'),
            ])
            ->orderByDesc('assessed_at')
            ->orderByDesc('id')
            ->get();

        $requestedSemester = $request->input('semester');
        if (! in_array($requestedSemester, ['all', 'ganjil', 'genap'], true)) {
            $requestedSemester = 'all';
        }

        $filteredSessions = $requestedSemester === 'all'
            ? $allSessions
            : $allSessions->filter(
                fn ($s) => $s->classroom?->academicYear?->semester === $requestedSemester
            )->values();

        $selectedSessionId = $request->input('session_id');
        $selectedSession = $selectedSessionId
            ? $allSessions->firstWhere('id', (int) $selectedSessionId)
            : ($filteredSessions->first(fn ($s) => $s->assessmentCategory?->code === 'KOGNITIF') ?? $filteredSessions->first());

        $students = collect();
        $grades = collect();
        $behaviorNotes = collect();

        if ($selectedSession) {
            $students = $selectedSession->classroom
                ->students()
                ->where('is_active', true)
                ->orderBy('full_name')
                ->get(['students.id', 'students.nis', 'students.full_name']);

            if ($selectedSession->assessmentCategory?->code === 'KOGNITIF') {
                $componentIds = $selectedSession->components->pluck('id');
                $grades = StudentGrade::query()
                    ->with(['assessmentComponent.assessmentSession:id,score_max'])
                    ->whereIn('assessment_component_id', $componentIds)
                    ->get()
                    ->each(fn (StudentGrade $grade) => $grade->append('normalized_score'));
            } else {
                $behaviorNotes = StudentBehaviorNote::query()
                    ->where('assessment_session_id', $selectedSession->id)
                    ->get();
            }
        }

        $recentAuditLogs = $user->isTeacherRole()
            ? collect()
            : GradeAuditLog::query()
                ->with('student:id,nis,full_name')
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit(10)
                ->get();

        return Inertia::render('Academic/Grades/Index', [
            'sessions' => $filteredSessions,
            'allSessions' => $allSessions,
            'selectedSemester' => $requestedSemester,
            'selectedSession' => $selectedSession,
            'students' => $students,
            'grades' => $grades,
            'behaviorNotes' => $behaviorNotes,
            'recentAuditLogs' => $recentAuditLogs,
            'classrooms' => Classroom::with('academicYear:id,name,semester,is_active')
                ->when($user->isTeacherRole(), fn ($q) => $q->whereIn('id', $user->assignedClassroomIds()))
                ->orderBy('grade_level')
                ->orderBy('name')
                ->get(['id', 'academic_year_id', 'name', 'grade_level']),
            'subjects' => Subject::query()
                ->when($user->isTeacherRole(), fn ($q) => $q->whereIn('id', $user->assignedSubjectIds()))
                ->orderBy('code')
                ->get(['id', 'code', 'name']),
            'categories' => AssessmentCategory::with('academicYear:id,name,semester')
                ->orderBy('subject_id')
                ->orderBy('code')
                ->get(['id', 'subject_id', 'academic_year_id', 'code', 'name', 'input_type', 'rapor_weight']),
            'learningObjectives' => LearningObjective::orderBy('subject_id')
                ->orderBy('grade_level')
                ->orderBy('semester')
                ->orderBy('code')
                ->get(['id', 'subject_id', 'grade_level', 'semester', 'code', 'title']),
            'teachers' => Teacher::orderBy('full_name')->get(['id', 'teacher_code', 'full_name']),
            'assessmentTypes' => AssessmentSessionController::ASSESSMENT_TYPES,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'assessment_component_id' => ['required', 'integer', 'exists:assessment_components,id'],
            'student_id' => ['required', 'integer', 'exists:students,id'],
            'raw_score' => ['nullable', 'numeric', 'min:0', 'max:9999.99'],
            'inline_note' => ['nullable', 'string', 'max:255'],
            'input_method' => ['nullable', Rule::in(['manual', 'excel_switch', 'batch_fill'])],
        ]);

        $component = AssessmentComponent::with([
            'assessmentSession.classroom:id,name',
            'assessmentSession.subject:id,name',
        ])->findOrFail($validated['assessment_component_id']);

        $session = $component->assessmentSession;
        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);
        $context = $this->buildContextSnapshot($session, $component);
        $method = $validated['input_method'] ?? 'manual';
        $inlineNote = isset($validated['inline_note']) && trim($validated['inline_note']) !== ''
            ? trim($validated['inline_note'])
            : null;

        DB::transaction(function () use ($validated, $component, $context, $method, $inlineNote) {
            $existing = StudentGrade::query()
                ->where('assessment_component_id', $component->id)
                ->where('student_id', $validated['student_id'])
                ->first();

            $oldScore = $existing?->raw_score;
            $oldNote = $existing?->inline_note;

            $grade = StudentGrade::updateOrCreate(
                [
                    'assessment_component_id' => $component->id,
                    'student_id' => $validated['student_id'],
                ],
                [
                    'raw_score' => $validated['raw_score'],
                    'inline_note' => $inlineNote,
                    'updated_by' => Auth::id(),
                ]
            );

            GradeAuditLog::recordChange($grade, (int) $validated['student_id'], $context, 'raw_score', $oldScore, $grade->raw_score, $method);
            GradeAuditLog::recordChange($grade, (int) $validated['student_id'], $context, 'inline_note', $oldNote, $grade->inline_note, $method);
        });

        return redirect()->route('academic.grades.index', ['session_id' => $session->id])
            ->with('success', 'Nilai siswa berhasil disimpan.');
    }

    /**
     * Save session metadata changes and bulk-upsert student grades / behavior notes inside DB::transaction().
     */
    public function bulkUpsert(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'session_id' => ['required', 'integer', 'exists:assessment_sessions,id'],
            'input_method' => ['required', Rule::in(['manual', 'excel_switch', 'batch_fill'])],
            'session_meta' => ['nullable', 'array'],
            'session_meta.assessment_type' => ['nullable', Rule::in(AssessmentSessionController::ASSESSMENT_TYPES)],
            'session_meta.assessed_at' => ['nullable', 'date'],
            'session_meta.learning_objective_id' => ['nullable', 'integer', 'exists:learning_objectives,id'],
            'session_meta.teacher_id' => ['nullable', 'integer', 'exists:teachers,id'],
            'session_meta.custom_teacher_name' => ['nullable', 'string', 'max:150'],
            'session_meta.topic' => ['nullable', 'string', 'max:255'],
            'session_meta.score_max' => ['nullable', 'numeric', 'min:1', 'max:9999'],
            'session_meta.kkm' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'session_meta.session_weight' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'rows' => ['nullable', 'array'],
            'rows.*.assessment_component_id' => ['required_with:rows', 'integer', 'exists:assessment_components,id'],
            'rows.*.nis' => ['nullable', 'string', 'max:30'],
            'rows.*.student_id' => ['nullable', 'integer', 'exists:students,id'],
            'rows.*.raw_score' => ['nullable', 'numeric', 'min:0', 'max:9999.99'],
            'rows.*.inline_note' => ['nullable', 'string', 'max:255'],
            'behavior_rows' => ['nullable', 'array'],
            'behavior_rows.*.student_id' => ['required_with:behavior_rows', 'integer', 'exists:students,id'],
            'behavior_rows.*.behavior_tag' => ['required_with:behavior_rows', Rule::in(StudentBehaviorNoteController::BEHAVIOR_TAGS)],
            'behavior_rows.*.behavior_note' => ['required_with:behavior_rows', 'string'],
        ]);

        $session = AssessmentSession::with(['classroom:id,name', 'subject:id,name', 'assessmentCategory:id,code', 'components'])
            ->findOrFail($validated['session_id']);

        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);

        $now = now();
        $userId = Auth::id();
        $savedCount = 0;

        DB::transaction(function () use ($validated, $session, $now, $userId, &$savedCount) {
            // Update session header metadata if provided
            if (! empty($validated['session_meta'])) {
                $meta = $validated['session_meta'];
                $isCatatan = $session->assessmentCategory?->code === 'CATATAN';

                $session->update([
                    'assessment_type' => $meta['assessment_type'] ?? $session->assessment_type,
                    'assessed_at' => $meta['assessed_at'] ?? $session->assessed_at,
                    'learning_objective_id' => array_key_exists('learning_objective_id', $meta)
                        ? ($meta['learning_objective_id'] ?: null)
                        : $session->learning_objective_id,
                    'teacher_id' => array_key_exists('teacher_id', $meta)
                        ? ($meta['teacher_id'] ?: null)
                        : $session->teacher_id,
                    'custom_teacher_name' => array_key_exists('custom_teacher_name', $meta)
                        ? (trim((string) $meta['custom_teacher_name']) !== '' ? trim((string) $meta['custom_teacher_name']) : null)
                        : $session->custom_teacher_name,
                    'topic' => array_key_exists('topic', $meta)
                        ? (trim((string) $meta['topic']) !== '' ? trim((string) $meta['topic']) : null)
                        : $session->topic,
                    'score_max' => $isCatatan ? 100.00 : ($meta['score_max'] ?? $session->score_max),
                    'kkm' => $isCatatan ? 78.00 : ($meta['kkm'] ?? $session->kkm),
                    'session_weight' => $isCatatan ? 1.00 : ($meta['session_weight'] ?? $session->session_weight),
                ]);
            }

            // Upsert KOGNITIF numeric grades + inline_note
            if (! empty($validated['rows'])) {
                $validComponentIds = $session->components->pluck('id')->all();
                $nisList = collect($validated['rows'])->pluck('nis')->filter()->unique()->values();
                $studentsByNis = Student::whereIn('nis', $nisList)->get()->keyBy('nis');

                $payloads = [];
                foreach ($validated['rows'] as $row) {
                    $componentId = (int) $row['assessment_component_id'];
                    if (! in_array($componentId, $validComponentIds, true)) {
                        continue;
                    }

                    $studentId = $row['student_id'] ?? ($studentsByNis[$row['nis'] ?? '']->id ?? null);
                    if (! $studentId) {
                        continue;
                    }

                    $payloads[] = [
                        'assessment_component_id' => $componentId,
                        'student_id' => (int) $studentId,
                        'raw_score' => $row['raw_score'] !== '' ? $row['raw_score'] : null,
                        'inline_note' => isset($row['inline_note']) && trim((string) $row['inline_note']) !== ''
                            ? trim((string) $row['inline_note'])
                            : null,
                        'updated_by' => $userId,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }

                if (count($payloads) > 0) {
                    $componentIds = collect($payloads)->pluck('assessment_component_id')->unique();
                    $studentIds = collect($payloads)->pluck('student_id')->unique();

                    $existingMap = StudentGrade::query()
                        ->whereIn('assessment_component_id', $componentIds)
                        ->whereIn('student_id', $studentIds)
                        ->get()
                        ->keyBy(fn (StudentGrade $g) => "{$g->assessment_component_id}:{$g->student_id}");

                    StudentGrade::upsert(
                        $payloads,
                        ['assessment_component_id', 'student_id'],
                        ['raw_score', 'inline_note', 'updated_by', 'updated_at']
                    );

                    $updatedMap = StudentGrade::query()
                        ->whereIn('assessment_component_id', $componentIds)
                        ->whereIn('student_id', $studentIds)
                        ->get()
                        ->keyBy(fn (StudentGrade $g) => "{$g->assessment_component_id}:{$g->student_id}");

                    $componentsById = $session->components->keyBy('id');

                    foreach ($payloads as $item) {
                        $key = "{$item['assessment_component_id']}:{$item['student_id']}";
                        $after = $updatedMap->get($key);
                        if (! $after) {
                            continue;
                        }

                        $before = $existingMap->get($key);
                        $component = $componentsById->get($item['assessment_component_id']);
                        $context = $this->buildContextSnapshot($session, $component);

                        GradeAuditLog::recordChange($after, $item['student_id'], $context, 'raw_score', $before?->raw_score, $after->raw_score, $validated['input_method']);
                        GradeAuditLog::recordChange($after, $item['student_id'], $context, 'inline_note', $before?->inline_note, $after->inline_note, $validated['input_method']);
                    }

                    $savedCount += count($payloads);
                }
            }

            // Upsert CATATAN behavior notes
            if (! empty($validated['behavior_rows']) && $session->assessmentCategory?->code === 'CATATAN') {
                $notePayloads = [];
                foreach ($validated['behavior_rows'] as $row) {
                    $noteText = trim((string) $row['behavior_note']);
                    if ($noteText === '') {
                        continue;
                    }
                    $notePayloads[] = [
                        'assessment_session_id' => $session->id,
                        'student_id' => (int) $row['student_id'],
                        'behavior_tag' => $row['behavior_tag'],
                        'behavior_note' => $noteText,
                        'recorded_by' => $userId,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }

                if (count($notePayloads) > 0) {
                    $studentIds = collect($notePayloads)->pluck('student_id')->unique();

                    $existingNotes = StudentBehaviorNote::query()
                        ->where('assessment_session_id', $session->id)
                        ->whereIn('student_id', $studentIds)
                        ->get()
                        ->keyBy('student_id');

                    StudentBehaviorNote::upsert(
                        $notePayloads,
                        ['assessment_session_id', 'student_id'],
                        ['behavior_tag', 'behavior_note', 'recorded_by', 'updated_at']
                    );

                    $updatedNotes = StudentBehaviorNote::query()
                        ->where('assessment_session_id', $session->id)
                        ->whereIn('student_id', $studentIds)
                        ->get()
                        ->keyBy('student_id');

                    $context = $this->buildContextSnapshot($session, null);

                    foreach ($notePayloads as $item) {
                        $after = $updatedNotes->get($item['student_id']);
                        if (! $after) {
                            continue;
                        }
                        $before = $existingNotes->get($item['student_id']);

                        GradeAuditLog::recordChange($after, $item['student_id'], $context, 'behavior_tag', $before?->behavior_tag, $after->behavior_tag, $validated['input_method']);
                        GradeAuditLog::recordChange($after, $item['student_id'], $context, 'behavior_note', $before?->behavior_note, $after->behavior_note, $validated['input_method']);
                    }

                    $savedCount += count($notePayloads);
                }
            }
        });

        return redirect()->route('academic.grades.index', ['session_id' => $session->id])
            ->with('success', $savedCount > 0
                ? "{$savedCount} entri berhasil disimpan & dicatat di Log Audit."
                : 'Metadata sesi berhasil diperbarui.');
    }

    /**
     * Quick-create a session from the Grading Workspace header and redirect to it.
     */
    public function storeQuickSession(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'classroom_id' => ['required', 'integer', 'exists:classrooms,id'],
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'assessment_category_id' => ['nullable', 'integer', 'exists:assessment_categories,id'],
            'category_code' => ['nullable', Rule::in(['KOGNITIF', 'CATATAN'])],
            'learning_objective_id' => ['nullable', 'integer', 'exists:learning_objectives,id'],
            'teacher_id' => ['nullable', 'integer', 'exists:teachers,id'],
            'custom_teacher_name' => ['nullable', 'string', 'max:150'],
            'assessment_type' => ['required', Rule::in(AssessmentSessionController::ASSESSMENT_TYPES)],
            'assessed_at' => ['required', 'date'],
            'topic' => ['nullable', 'string', 'max:255'],
            'score_max' => ['nullable', 'numeric', 'min:1', 'max:9999'],
            'kkm' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'session_weight' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        $classroom = Classroom::with('academicYear:id,semester')->findOrFail($validated['classroom_id']);
        $request->user()->authorizeTeaching((int) $classroom->id, (int) $validated['subject_id']);

        if (! empty($validated['assessment_category_id'])) {
            $category = AssessmentCategory::findOrFail($validated['assessment_category_id']);
        } else {
            $code = $validated['category_code'] ?? 'KOGNITIF';
            $isKognitif = $code === 'KOGNITIF';
            $category = AssessmentCategory::firstOrCreate(
                [
                    'subject_id' => $validated['subject_id'],
                    'academic_year_id' => $classroom->academic_year_id,
                    'code' => $code,
                ],
                [
                    'name' => $isKognitif ? 'Tugas & Kognitif' : 'Catatan Perilaku Siswa',
                    'input_type' => $isKognitif ? 'numeric' : 'note_only',
                    'rapor_weight' => $isKognitif ? 100.00 : 0.00,
                ]
            );
        }

        $isCatatan = $category->code === 'CATATAN';

        $session = DB::transaction(function () use ($validated, $category, $isCatatan) {
            $created = AssessmentSession::create([
                'classroom_id' => $validated['classroom_id'],
                'subject_id' => $validated['subject_id'],
                'assessment_category_id' => $category->id,
                'learning_objective_id' => $validated['learning_objective_id'] ?: null,
                'teacher_id' => $validated['teacher_id'] ?: null,
                'custom_teacher_name' => isset($validated['custom_teacher_name']) && trim($validated['custom_teacher_name']) !== ''
                    ? trim($validated['custom_teacher_name'])
                    : null,
                'assessment_type' => $validated['assessment_type'],
                'assessed_at' => $validated['assessed_at'],
                'topic' => isset($validated['topic']) && trim($validated['topic']) !== ''
                    ? trim($validated['topic'])
                    : null,
                'score_max' => $isCatatan ? 100.00 : ($validated['score_max'] ?? 100.00),
                'kkm' => $isCatatan ? 78.00 : ($validated['kkm'] ?? 78.00),
                'session_weight' => $isCatatan ? 1.00 : ($validated['session_weight'] ?? 1.00),
            ]);

            if (! $isCatatan) {
                $created->components()->create([
                    'title' => "Score ({$validated['assessment_type']})",
                    'weight_percentage' => 100.00,
                    'sort_order' => 1,
                ]);
            }

            return $created;
        });

        $semester = $classroom->academicYear?->semester ?? 'all';

        return redirect()->route('academic.grades.index', [
            'session_id' => $session->id,
            'semester' => $semester,
        ])->with('success', 'Sesi penilaian baru berhasil dibuat.');
    }

    /**
     * Quick-add a dynamic component column to the active KOGNITIF session.
     */
    public function storeQuickComponent(Request $request, AssessmentSession $session): RedirectResponse
    {
        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);
        $session->load('assessmentCategory:id,code');
        if ($session->assessmentCategory?->code !== 'KOGNITIF') {
            return redirect()->route('academic.grades.index', ['session_id' => $session->id])
                ->with('error', 'Kolom nilai hanya dapat ditambahkan pada sesi KOGNITIF.');
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'weight_percentage' => ['required', 'numeric', 'min:0.01', 'max:100'],
        ]);

        $nextOrder = ((int) $session->components()->max('sort_order')) + 1;

        $session->components()->create([
            'title' => trim($validated['title']),
            'weight_percentage' => $validated['weight_percentage'],
            'sort_order' => $nextOrder,
        ]);

        return redirect()->route('academic.grades.index', ['session_id' => $session->id])
            ->with('success', "Kolom \"{$validated['title']}\" berhasil ditambahkan.");
    }

    /**
     * Delete a dynamic component column from the active KOGNITIF session.
     */
    public function destroyQuickComponent(Request $request, AssessmentSession $session, AssessmentComponent $component): RedirectResponse
    {
        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);
        abort_if((int) $component->assessment_session_id !== (int) $session->id, 404);

        $title = $component->title;
        $component->delete();

        return redirect()->route('academic.grades.index', ['session_id' => $session->id])
            ->with('success', "Kolom \"{$title}\" berhasil dihapus.");
    }

    public function destroy(Request $request, StudentGrade $studentGrade): RedirectResponse
    {
        $studentGrade->load('assessmentComponent.assessmentSession:id,classroom_id,subject_id');
        $session = $studentGrade->assessmentComponent?->assessmentSession;
        if ($session) {
            $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);
        }
        $sessionId = $session?->id;
        $studentGrade->delete();

        return redirect()->route('academic.grades.index', $sessionId ? ['session_id' => $sessionId] : [])
            ->with('success', 'Entri nilai siswa berhasil dihapus.');
    }

    private function buildContextSnapshot(AssessmentSession $session, ?AssessmentComponent $component): string
    {
        $className = $session->classroom?->name ?? '-';
        $subjectName = $session->subject?->name ?? '-';
        $compTitle = $component?->title ?? $session->assessment_type;
        $date = $session->assessed_at?->format('d-m-Y') ?? '-';

        return "{$className} • {$subjectName} • {$compTitle} ({$date})";
    }
}
