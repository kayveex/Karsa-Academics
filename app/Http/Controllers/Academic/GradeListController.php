<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AssessmentSession;
use App\Models\Classroom;
use App\Models\LearningObjective;
use App\Models\StudentGrade;
use App\Models\StudentTpPoint;
use App\Models\Subject;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GradeListController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $activeYear = AcademicYear::where('is_active', true)->first();
        $semester = $request->input('semester');
        if (! in_array($semester, ['ganjil', 'genap'], true)) {
            $semester = $activeYear?->semester ?? 'ganjil';
        }

        $classrooms = Classroom::query()
            ->with('academicYear:id,name,semester,is_active')
            ->whereHas('academicYear', fn ($q) => $q->where('semester', $semester))
            ->when($user->isTeacherRole(), fn ($q) => $q->whereIn('id', $user->assignedClassroomIds()))
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get(['id', 'academic_year_id', 'name', 'grade_level']);

        $requestedClassroomId = $request->input('classroom_id');
        $selectedClassroom = $requestedClassroomId
            ? $classrooms->firstWhere('id', (int) $requestedClassroomId)
            : $classrooms->first();

        $subjects = Subject::query()
            ->when(
                $user->isTeacherRole(),
                fn ($q) => $q->whereIn('id', $user->assignedSubjectIds($selectedClassroom?->id))
            )
            ->orderBy('code')
            ->get(['id', 'code', 'name']);

        $requestedSubjectId = $request->input('subject_id');
        $selectedSubject = $requestedSubjectId
            ? $subjects->firstWhere('id', (int) $requestedSubjectId)
            : $subjects->first();

        $students = collect();
        $tpGroups = [];
        $nonTpColumns = [];
        $gradesLookup = [];
        $tpPointsLookup = [];

        if ($selectedClassroom && $selectedSubject && $user->canTeach($selectedClassroom->id, $selectedSubject->id)) {
            $students = $selectedClassroom->students()
                ->where('is_active', true)
                ->orderBy('full_name')
                ->get(['students.id', 'students.nis', 'students.full_name']);

            $learningObjectives = LearningObjective::query()
                ->where('subject_id', $selectedSubject->id)
                ->where('grade_level', $selectedClassroom->grade_level)
                ->where('semester', $semester)
                ->orderBy('code')
                ->get(['id', 'code', 'title', 'grade_level', 'semester']);

            $sessions = AssessmentSession::query()
                ->with([
                    'assessmentCategory:id,code,name',
                    'components' => fn ($q) => $q->orderBy('sort_order')->orderBy('id'),
                ])
                ->where('classroom_id', $selectedClassroom->id)
                ->where('subject_id', $selectedSubject->id)
                ->whereHas('assessmentCategory', fn ($q) => $q->where('code', 'KOGNITIF'))
                ->orderBy('assessed_at')
                ->orderBy('id')
                ->get();

            $componentIds = $sessions->flatMap(fn ($s) => $s->components->pluck('id'))->values();

            if ($componentIds->isNotEmpty()) {
                $grades = StudentGrade::query()
                    ->with('assessmentComponent.assessmentSession:id,score_max')
                    ->whereIn('assessment_component_id', $componentIds)
                    ->get();

                foreach ($grades as $grade) {
                    $grade->append('normalized_score');
                    $gradesLookup["{$grade->student_id}:{$grade->assessment_component_id}"] = [
                        'raw_score' => $grade->raw_score !== null ? (float) $grade->raw_score : null,
                        'normalized_score' => $grade->normalized_score,
                        'inline_note' => $grade->inline_note,
                    ];
                }
            }

            $tpPoints = StudentTpPoint::query()
                ->where('classroom_id', $selectedClassroom->id)
                ->selectRaw('student_id, learning_objective_id, SUM(points) as total_points')
                ->groupBy('student_id', 'learning_objective_id')
                ->get();

            foreach ($tpPoints as $pt) {
                $tpPointsLookup["{$pt->student_id}:{$pt->learning_objective_id}"] = (float) $pt->total_points;
            }

            // Build horizontal column groups per TP
            foreach ($learningObjectives as $tp) {
                $tpSessions = $sessions->where('learning_objective_id', $tp->id);

                $dailyCols = [];
                $taskCols = [];

                foreach ($tpSessions as $session) {
                    $isDaily = $session->assessment_type === 'Ulangan Harian';
                    foreach ($session->components as $comp) {
                        $colData = [
                            'component_id' => $comp->id,
                            'session_id' => $session->id,
                            'assessment_type' => $session->assessment_type,
                            'title' => $comp->title,
                            'assessed_at' => $session->assessed_at?->format('d/m/Y'),
                            'score_max' => (float) $session->score_max,
                            'kkm' => (float) $session->kkm,
                            'weight_percentage' => (float) $comp->weight_percentage,
                            'session_weight' => (float) $session->session_weight,
                        ];

                        if ($isDaily) {
                            $dailyCols[] = $colData;
                        } else {
                            $taskCols[] = $colData;
                        }
                    }
                }

                $tpGroups[] = [
                    'id' => $tp->id,
                    'code' => $tp->code,
                    'title' => $tp->title,
                    'daily_columns' => $dailyCols,
                    'task_columns' => $taskCols,
                ];
            }

            // Collect KOGNITIF sessions without TP (e.g. PTS / PAS / Tugas umum)
            foreach ($sessions->whereNull('learning_objective_id') as $session) {
                foreach ($session->components as $comp) {
                    $nonTpColumns[] = [
                        'component_id' => $comp->id,
                        'session_id' => $session->id,
                        'assessment_type' => $session->assessment_type,
                        'title' => $comp->title,
                        'assessed_at' => $session->assessed_at?->format('d/m/Y'),
                        'score_max' => (float) $session->score_max,
                        'kkm' => (float) $session->kkm,
                        'weight_percentage' => (float) $comp->weight_percentage,
                        'session_weight' => (float) $session->session_weight,
                    ];
                }
            }
        }

        return Inertia::render('Academic/GradeList/Index', [
            'filters' => [
                'semester' => $semester,
                'classroom_id' => $selectedClassroom?->id ? (string) $selectedClassroom->id : '',
                'subject_id' => $selectedSubject?->id ? (string) $selectedSubject->id : '',
            ],
            'classrooms' => $classrooms,
            'subjects' => $subjects,
            'selectedClassroom' => $selectedClassroom,
            'selectedSubject' => $selectedSubject,
            'students' => $students,
            'tpGroups' => $tpGroups,
            'nonTpColumns' => $nonTpColumns,
            'gradesLookup' => $gradesLookup,
            'tpPointsLookup' => $tpPointsLookup,
        ]);
    }
}
