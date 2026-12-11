<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\AssessmentCategory;
use App\Models\AssessmentComponent;
use App\Models\AssessmentSession;
use App\Models\Classroom;
use App\Models\LearningObjective;
use App\Models\Subject;
use App\Models\Teacher;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AssessmentSessionController extends Controller
{
    public const ASSESSMENT_TYPES = [
        'Tugas',
        'Ulangan Harian',
        'Praktik',
        'PTS',
        'PAS',
        'Observasi Perilaku',
    ];

    public function index(Request $request): Response
    {
        $user = $request->user();
        $search = trim((string) $request->input('search', ''));
        $classroomId = $request->input('classroom_id', '');
        $subjectId = $request->input('subject_id', '');
        $categoryCode = $request->input('category_code', '');
        $semester = $request->input('semester', '');

        $sessions = AssessmentSession::query()
            ->forUser($user)
            ->with([
                'classroom:id,name,grade_level,academic_year_id',
                'classroom.academicYear:id,name,semester',
                'subject:id,code,name',
                'assessmentCategory:id,code,name,input_type',
                'learningObjective:id,code,title,subject_id,grade_level,semester',
                'teacher:id,teacher_code,full_name',
                'components' => fn ($q) => $q->orderBy('sort_order')->orderBy('id'),
            ])
            ->withCount(['components', 'behaviorNotes'])
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('topic', 'like', "%{$search}%")
                        ->orWhere('assessment_type', 'like', "%{$search}%")
                        ->orWhere('custom_teacher_name', 'like', "%{$search}%");
                });
            })
            ->when($classroomId !== '', fn ($query) => $query->where('classroom_id', $classroomId))
            ->when($subjectId !== '', fn ($query) => $query->where('subject_id', $subjectId))
            ->when($categoryCode !== '', function ($query) use ($categoryCode) {
                $query->whereHas('assessmentCategory', fn ($q) => $q->where('code', $categoryCode));
            })
            ->when(in_array($semester, ['ganjil', 'genap'], true), function ($query) use ($semester) {
                $query->whereHas('classroom.academicYear', fn ($q) => $q->where('semester', $semester));
            })
            ->orderByDesc('assessed_at')
            ->orderByDesc('id')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('Academic/Sessions/Index', [
            'sessions' => $sessions,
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
                ->get(['id', 'subject_id', 'academic_year_id', 'code', 'name', 'input_type']),
            'learningObjectives' => LearningObjective::orderBy('subject_id')
                ->orderBy('grade_level')
                ->orderBy('semester')
                ->orderBy('code')
                ->get(['id', 'subject_id', 'grade_level', 'semester', 'code', 'title']),
            'teachers' => Teacher::orderBy('full_name')->get(['id', 'teacher_code', 'full_name']),
            'assessmentTypes' => self::ASSESSMENT_TYPES,
            'filters' => [
                'search' => $search,
                'classroom_id' => $classroomId,
                'subject_id' => $subjectId,
                'category_code' => $categoryCode,
                'semester' => $semester,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $this->validateSession($request);
        $request->user()->authorizeTeaching((int) $validated['classroom_id'], (int) $validated['subject_id']);
        $category = AssessmentCategory::findOrFail($validated['assessment_category_id']);

        DB::transaction(function () use ($validated, $category) {
            $session = AssessmentSession::create($this->buildSessionPayload($validated, $category));

            if ($category->code === 'KOGNITIF') {
                $session->components()->create([
                    'title' => "Nilai ({$validated['assessment_type']})",
                    'weight_percentage' => 100.00,
                    'sort_order' => 1,
                ]);
            }
        });

        return redirect()->route('academic.sessions.index')
            ->with('success', 'Sesi penilaian berhasil dibuat.');
    }

    public function update(Request $request, AssessmentSession $session): RedirectResponse
    {
        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);
        $validated = $this->validateSession($request);
        $request->user()->authorizeTeaching((int) $validated['classroom_id'], (int) $validated['subject_id']);
        $category = AssessmentCategory::findOrFail($validated['assessment_category_id']);

        DB::transaction(function () use ($session, $validated, $category) {
            $session->update($this->buildSessionPayload($validated, $category));

            if ($category->code === 'CATATAN') {
                $session->components()->delete();
            } elseif ($session->components()->count() === 0) {
                $session->components()->create([
                    'title' => "Nilai ({$validated['assessment_type']})",
                    'weight_percentage' => 100.00,
                    'sort_order' => 1,
                ]);
            }
        });

        return redirect()->route('academic.sessions.index')
            ->with('success', 'Sesi penilaian berhasil diperbarui.');
    }

    public function destroy(Request $request, AssessmentSession $session): RedirectResponse
    {
        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);
        $session->delete();

        return redirect()->route('academic.sessions.index')
            ->with('success', 'Sesi penilaian berhasil dihapus.');
    }

    public function storeComponent(Request $request, AssessmentSession $session): RedirectResponse
    {
        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);
        $session->load('assessmentCategory:id,code');

        if ($session->assessmentCategory?->code !== 'KOGNITIF') {
            return redirect()->route('academic.sessions.index')
                ->with('error', 'Komponen penilaian hanya tersedia untuk kategori KOGNITIF.');
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'weight_percentage' => ['required', 'numeric', 'min:0', 'max:100'],
            'sort_order' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

        $session->components()->create([
            'title' => trim($validated['title']),
            'weight_percentage' => $validated['weight_percentage'],
            'sort_order' => (int) $validated['sort_order'],
        ]);

        return redirect()->route('academic.sessions.index')
            ->with('success', 'Komponen penilaian berhasil ditambahkan.');
    }

    public function updateComponent(Request $request, AssessmentComponent $component): RedirectResponse
    {
        $component->load('assessmentSession:id,classroom_id,subject_id');
        if ($component->assessmentSession) {
            $request->user()->authorizeTeaching(
                (int) $component->assessmentSession->classroom_id,
                (int) $component->assessmentSession->subject_id
            );
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:150'],
            'weight_percentage' => ['required', 'numeric', 'min:0', 'max:100'],
            'sort_order' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

        $component->update([
            'title' => trim($validated['title']),
            'weight_percentage' => $validated['weight_percentage'],
            'sort_order' => (int) $validated['sort_order'],
        ]);

        return redirect()->route('academic.sessions.index')
            ->with('success', 'Komponen penilaian berhasil diperbarui.');
    }

    public function destroyComponent(Request $request, AssessmentComponent $component): RedirectResponse
    {
        $component->load('assessmentSession:id,classroom_id,subject_id');
        if ($component->assessmentSession) {
            $request->user()->authorizeTeaching(
                (int) $component->assessmentSession->classroom_id,
                (int) $component->assessmentSession->subject_id
            );
        }

        $component->delete();

        return redirect()->route('academic.sessions.index')
            ->with('success', 'Komponen penilaian berhasil dihapus.');
    }

    private function validateSession(Request $request): array
    {
        return $request->validate([
            'classroom_id' => ['required', 'integer', 'exists:classrooms,id'],
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'assessment_category_id' => ['required', 'integer', 'exists:assessment_categories,id'],
            'learning_objective_id' => ['nullable', 'integer', 'exists:learning_objectives,id'],
            'teacher_id' => ['nullable', 'integer', 'exists:teachers,id'],
            'custom_teacher_name' => ['nullable', 'string', 'max:150'],
            'assessment_type' => ['required', Rule::in(self::ASSESSMENT_TYPES)],
            'assessed_at' => ['required', 'date'],
            'topic' => ['nullable', 'string', 'max:255'],
            'score_max' => ['nullable', 'numeric', 'min:1', 'max:9999'],
            'kkm' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'session_weight' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ]);
    }

    private function buildSessionPayload(array $validated, AssessmentCategory $category): array
    {
        $isCatatan = $category->code === 'CATATAN';

        return [
            'classroom_id' => $validated['classroom_id'],
            'subject_id' => $validated['subject_id'],
            'assessment_category_id' => $validated['assessment_category_id'],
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
        ];
    }
}
