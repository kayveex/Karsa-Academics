<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\AssessmentSession;
use App\Models\Classroom;
use App\Models\GradeAuditLog;
use App\Models\LearningObjective;
use App\Models\Student;
use App\Models\StudentTpPoint;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class StudentTpPointController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $classroomId = $request->input('classroom_id', '');
        $learningObjectiveId = $request->input('learning_objective_id', '');
        $pointType = $request->input('point_type', '');

        $baseQuery = StudentTpPoint::query()
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('reason', 'like', "%{$search}%")
                        ->orWhereHas('student', function ($sq) use ($search) {
                            $sq->where('full_name', 'like', "%{$search}%")
                                ->orWhere('nis', 'like', "%{$search}%");
                        });
                });
            })
            ->when($classroomId !== '', fn ($query) => $query->where('classroom_id', $classroomId))
            ->when($learningObjectiveId !== '', fn ($query) => $query->where('learning_objective_id', $learningObjectiveId));

        $summaryCounts = [
            'total' => (clone $baseQuery)->count(),
            'positive' => (clone $baseQuery)->where('points', '>', 0)->count(),
            'negative' => (clone $baseQuery)->where('points', '<', 0)->count(),
            'net_points' => (float) ((clone $baseQuery)->sum('points') ?? 0),
        ];

        $tpPoints = (clone $baseQuery)
            ->with([
                'classroom:id,name,grade_level',
                'learningObjective:id,code,title,subject_id',
                'learningObjective.subject:id,code,name',
                'student:id,nis,full_name',
                'assessmentSession:id,assessment_type,assessed_at,topic',
                'recordedBy:id,username,full_name',
            ])
            ->when($pointType === 'positive', fn ($query) => $query->where('points', '>', 0))
            ->when($pointType === 'negative', fn ($query) => $query->where('points', '<', 0))
            ->orderByDesc('awarded_at')
            ->orderByDesc('id')
            ->paginate(12)
            ->withQueryString();

        // Dynamic TP-scoped point summary per student using Eloquent withSum
        $leaderboard = [];
        if ($classroomId !== '' && $learningObjectiveId !== '') {
            $leaderboard = Student::query()
                ->whereHas('classrooms', fn ($q) => $q->where('classrooms.id', $classroomId))
                ->withSum([
                    'tpPoints as total_tp_points' => fn ($q) => $q
                        ->where('classroom_id', $classroomId)
                        ->where('learning_objective_id', $learningObjectiveId),
                ], 'points')
                ->orderByDesc('total_tp_points')
                ->orderBy('full_name')
                ->get(['id', 'nis', 'full_name']);
        }

        return Inertia::render('Academic/TpPoints/Index', [
            'tpPoints' => $tpPoints,
            'leaderboard' => $leaderboard,
            'summaryCounts' => $summaryCounts,
            'classrooms' => Classroom::with(['students:id,nis,full_name', 'academicYear:id,name,semester'])
                ->orderBy('grade_level')
                ->orderBy('name')
                ->get(['id', 'name', 'grade_level', 'academic_year_id']),
            'learningObjectives' => LearningObjective::with('subject:id,code,name')
                ->orderBy('subject_id')
                ->orderBy('grade_level')
                ->orderBy('semester')
                ->orderBy('code')
                ->get(['id', 'subject_id', 'grade_level', 'semester', 'code', 'title']),
            'sessions' => AssessmentSession::with(['classroom:id,name', 'subject:id,code'])
                ->orderByDesc('assessed_at')
                ->limit(100)
                ->get(['id', 'classroom_id', 'subject_id', 'learning_objective_id', 'assessment_type', 'assessed_at', 'topic']),
            'students' => Student::where('is_active', true)->orderBy('full_name')->get(['id', 'nis', 'full_name']),
            'filters' => [
                'search' => $search,
                'classroom_id' => $classroomId,
                'learning_objective_id' => $learningObjectiveId,
                'point_type' => $pointType,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'classroom_id' => ['required', 'integer', 'exists:classrooms,id'],
            'learning_objective_id' => ['required', 'integer', 'exists:learning_objectives,id'],
            'student_id' => ['required', 'integer', 'exists:students,id'],
            'assessment_session_id' => ['nullable', 'integer', 'exists:assessment_sessions,id'],
            'points' => ['required', 'numeric', 'min:-999', 'max:999'],
            'reason' => ['nullable', 'string', 'max:255'],
            'awarded_at' => ['required', 'date'],
        ]);

        DB::transaction(function () use ($validated) {
            $point = StudentTpPoint::create([
                'classroom_id' => $validated['classroom_id'],
                'learning_objective_id' => $validated['learning_objective_id'],
                'student_id' => $validated['student_id'],
                'assessment_session_id' => $validated['assessment_session_id'] ?: null,
                'points' => $validated['points'],
                'reason' => isset($validated['reason']) && trim($validated['reason']) !== ''
                    ? trim($validated['reason'])
                    : null,
                'awarded_at' => $validated['awarded_at'],
                'recorded_by' => Auth::id(),
            ]);

            $point->load(['classroom:id,name', 'learningObjective.subject:id,name', 'learningObjective:id,code,title,subject_id']);
            $context = "{$point->classroom?->name} • {$point->learningObjective?->subject?->name} • {$point->learningObjective?->code}: {$point->learningObjective?->title}";

            GradeAuditLog::recordChange(
                $point,
                (int) $point->student_id,
                $context,
                'points',
                null,
                $point->points,
                'manual'
            );
        });

        return redirect()->route('academic.tp-points.index')
            ->with('success', 'Poin TP siswa berhasil dicatat.');
    }

    public function update(Request $request, StudentTpPoint $tpPoint): RedirectResponse
    {
        $validated = $request->validate([
            'classroom_id' => ['required', 'integer', 'exists:classrooms,id'],
            'learning_objective_id' => ['required', 'integer', 'exists:learning_objectives,id'],
            'student_id' => ['required', 'integer', 'exists:students,id'],
            'assessment_session_id' => ['nullable', 'integer', 'exists:assessment_sessions,id'],
            'points' => ['required', 'numeric', 'min:-999', 'max:999'],
            'reason' => ['nullable', 'string', 'max:255'],
            'awarded_at' => ['required', 'date'],
        ]);

        DB::transaction(function () use ($tpPoint, $validated) {
            $oldPoints = $tpPoint->points;

            $tpPoint->update([
                'classroom_id' => $validated['classroom_id'],
                'learning_objective_id' => $validated['learning_objective_id'],
                'student_id' => $validated['student_id'],
                'assessment_session_id' => $validated['assessment_session_id'] ?: null,
                'points' => $validated['points'],
                'reason' => isset($validated['reason']) && trim($validated['reason']) !== ''
                    ? trim($validated['reason'])
                    : null,
                'awarded_at' => $validated['awarded_at'],
                'recorded_by' => Auth::id(),
            ]);

            $tpPoint->load(['classroom:id,name', 'learningObjective.subject:id,name', 'learningObjective:id,code,title,subject_id']);
            $context = "{$tpPoint->classroom?->name} • {$tpPoint->learningObjective?->subject?->name} • {$tpPoint->learningObjective?->code}: {$tpPoint->learningObjective?->title}";

            GradeAuditLog::recordChange(
                $tpPoint,
                (int) $tpPoint->student_id,
                $context,
                'points',
                $oldPoints,
                $tpPoint->points,
                'manual'
            );
        });

        return redirect()->route('academic.tp-points.index')
            ->with('success', 'Poin TP siswa berhasil diperbarui.');
    }

    public function destroy(StudentTpPoint $tpPoint): RedirectResponse
    {
        $tpPoint->delete();

        return redirect()->route('academic.tp-points.index')
            ->with('success', 'Catatan poin TP berhasil dihapus.');
    }
}
