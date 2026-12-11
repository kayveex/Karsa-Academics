<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\AssessmentSession;
use App\Models\Classroom;
use App\Models\GradeAuditLog;
use App\Models\Student;
use App\Models\StudentBehaviorNote;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class StudentBehaviorNoteController extends Controller
{
    public const BEHAVIOR_TAGS = ['POSITIF', 'NETRAL', 'PERLU_PEMBINAAN'];

    public function index(Request $request): Response
    {
        $user = $request->user();
        $search = trim((string) $request->input('search', ''));
        $classroomId = (string) $request->input('classroom_id', '');
        $sessionId = (string) $request->input('session_id', '');
        $behaviorTag = (string) $request->input('behavior_tag', '');

        $baseQuery = StudentBehaviorNote::query()
            ->when(
                $user->isTeacherRole(),
                fn ($q) => $q->whereHas('assessmentSession', fn ($sq) => $sq->forUser($user))
            );

        $notes = (clone $baseQuery)
            ->with([
                'assessmentSession.classroom:id,name',
                'assessmentSession.subject:id,code,name',
                'assessmentSession:id,classroom_id,subject_id,assessment_type,assessed_at,topic',
                'student:id,nis,full_name',
                'recordedBy:id,username,full_name',
            ])
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('behavior_note', 'like', "%{$search}%")
                        ->orWhereHas('student', function ($sq) use ($search) {
                            $sq->where('full_name', 'like', "%{$search}%")
                                ->orWhere('nis', 'like', "%{$search}%");
                        });
                });
            })
            ->when($classroomId !== '', function ($query) use ($classroomId) {
                $query->whereHas('assessmentSession', fn ($sq) => $sq->where('classroom_id', $classroomId));
            })
            ->when($sessionId !== '', fn ($query) => $query->where('assessment_session_id', $sessionId))
            ->when($behaviorTag !== '', fn ($query) => $query->where('behavior_tag', $behaviorTag))
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(12)
            ->withQueryString();

        $catatanSessions = AssessmentSession::query()
            ->forUser($user)
            ->with([
                'classroom:id,academic_year_id,name',
                'classroom.academicYear:id,name,semester',
                'classroom.students:id,nis,full_name',
                'subject:id,code,name',
                'assessmentCategory:id,code,name',
            ])
            ->whereHas('assessmentCategory', fn ($q) => $q->where('code', 'CATATAN'))
            ->orderByDesc('assessed_at')
            ->orderByDesc('id')
            ->get();

        $classrooms = Classroom::query()
            ->with('academicYear:id,name,semester')
            ->when($user->isTeacherRole(), fn ($q) => $q->whereIn('id', $user->assignedClassroomIds()))
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get(['id', 'academic_year_id', 'name', 'grade_level']);

        $summaryCounts = [
            'total' => (clone $baseQuery)->count(),
            'positif' => (clone $baseQuery)->where('behavior_tag', 'POSITIF')->count(),
            'netral' => (clone $baseQuery)->where('behavior_tag', 'NETRAL')->count(),
            'perlu_pembinaan' => (clone $baseQuery)->where('behavior_tag', 'PERLU_PEMBINAAN')->count(),
        ];

        $recordedPairs = (clone $baseQuery)
            ->get(['assessment_session_id', 'student_id'])
            ->map(fn ($row) => "{$row->assessment_session_id}:{$row->student_id}")
            ->values();

        return Inertia::render('Academic/BehaviorNotes/Index', [
            'notes' => $notes,
            'sessions' => $catatanSessions,
            'classrooms' => $classrooms,
            'students' => Student::where('is_active', true)->orderBy('full_name')->get(['id', 'nis', 'full_name']),
            'behaviorTags' => self::BEHAVIOR_TAGS,
            'summaryCounts' => $summaryCounts,
            'recordedPairs' => $recordedPairs,
            'filters' => [
                'search' => $search,
                'classroom_id' => $classroomId,
                'session_id' => $sessionId,
                'behavior_tag' => $behaviorTag,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'assessment_session_id' => [
                'required',
                'integer',
                'exists:assessment_sessions,id',
            ],
            'student_id' => [
                'required',
                'integer',
                'exists:students,id',
                Rule::unique('student_behavior_notes', 'student_id')->where(function ($query) use ($request) {
                    return $query->where('assessment_session_id', $request->input('assessment_session_id'));
                }),
            ],
            'behavior_tag' => ['required', Rule::in(self::BEHAVIOR_TAGS)],
            'behavior_note' => ['required', 'string'],
        ], [
            'student_id.unique' => 'Catatan perilaku untuk siswa ini pada sesi tersebut sudah ada.',
        ]);

        $session = AssessmentSession::with(['classroom:id,name', 'subject:id,name', 'assessmentCategory:id,code'])
            ->findOrFail($validated['assessment_session_id']);

        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);

        if ($session->assessmentCategory?->code !== 'CATATAN') {
            return redirect()->route('academic.behavior-notes.index')
                ->with('error', 'Catatan perilaku hanya dapat dimasukkan pada sesi berkategori CATATAN.');
        }

        DB::transaction(function () use ($validated, $session) {
            $note = StudentBehaviorNote::create([
                'assessment_session_id' => $session->id,
                'student_id' => $validated['student_id'],
                'behavior_tag' => $validated['behavior_tag'],
                'behavior_note' => trim($validated['behavior_note']),
                'recorded_by' => Auth::id(),
            ]);

            $context = $this->buildContextSnapshot($session);

            GradeAuditLog::recordChange($note, (int) $note->student_id, $context, 'behavior_tag', null, $note->behavior_tag);
            GradeAuditLog::recordChange($note, (int) $note->student_id, $context, 'behavior_note', null, $note->behavior_note);
        });

        return redirect()->route('academic.behavior-notes.index')
            ->with('success', 'Catatan perilaku siswa berhasil disimpan.');
    }

    public function update(Request $request, StudentBehaviorNote $behaviorNote): RedirectResponse
    {
        $validated = $request->validate([
            'assessment_session_id' => ['required', 'integer', 'exists:assessment_sessions,id'],
            'student_id' => [
                'required',
                'integer',
                'exists:students,id',
                Rule::unique('student_behavior_notes', 'student_id')
                    ->ignore($behaviorNote->id)
                    ->where(function ($query) use ($request) {
                        return $query->where('assessment_session_id', $request->input('assessment_session_id'));
                    }),
            ],
            'behavior_tag' => ['required', Rule::in(self::BEHAVIOR_TAGS)],
            'behavior_note' => ['required', 'string'],
        ], [
            'student_id.unique' => 'Catatan perilaku untuk siswa ini pada sesi tersebut sudah ada.',
        ]);

        $session = AssessmentSession::with(['classroom:id,name', 'subject:id,name', 'assessmentCategory:id,code'])
            ->findOrFail($validated['assessment_session_id']);

        $behaviorNote->load('assessmentSession:id,classroom_id,subject_id');
        if ($behaviorNote->assessmentSession) {
            $request->user()->authorizeTeaching(
                (int) $behaviorNote->assessmentSession->classroom_id,
                (int) $behaviorNote->assessmentSession->subject_id
            );
        }
        $request->user()->authorizeTeaching((int) $session->classroom_id, (int) $session->subject_id);

        if ($session->assessmentCategory?->code !== 'CATATAN') {
            return redirect()->route('academic.behavior-notes.index')
                ->with('error', 'Catatan perilaku hanya dapat dimasukkan pada sesi berkategori CATATAN.');
        }

        DB::transaction(function () use ($behaviorNote, $validated, $session) {
            $oldTag = $behaviorNote->behavior_tag;
            $oldNote = $behaviorNote->behavior_note;

            $behaviorNote->update([
                'assessment_session_id' => $session->id,
                'student_id' => $validated['student_id'],
                'behavior_tag' => $validated['behavior_tag'],
                'behavior_note' => trim($validated['behavior_note']),
                'recorded_by' => Auth::id(),
            ]);

            $context = $this->buildContextSnapshot($session);

            GradeAuditLog::recordChange($behaviorNote, (int) $behaviorNote->student_id, $context, 'behavior_tag', $oldTag, $behaviorNote->behavior_tag);
            GradeAuditLog::recordChange($behaviorNote, (int) $behaviorNote->student_id, $context, 'behavior_note', $oldNote, $behaviorNote->behavior_note);
        });

        return redirect()->route('academic.behavior-notes.index')
            ->with('success', 'Catatan perilaku siswa berhasil diperbarui.');
    }

    public function destroy(Request $request, StudentBehaviorNote $behaviorNote): RedirectResponse
    {
        $behaviorNote->load('assessmentSession:id,classroom_id,subject_id');
        if ($behaviorNote->assessmentSession) {
            $request->user()->authorizeTeaching(
                (int) $behaviorNote->assessmentSession->classroom_id,
                (int) $behaviorNote->assessmentSession->subject_id
            );
        }
        $behaviorNote->delete();

        return redirect()->route('academic.behavior-notes.index')
            ->with('success', 'Catatan perilaku siswa berhasil dihapus.');
    }

    private function buildContextSnapshot(AssessmentSession $session): string
    {
        $className = $session->classroom?->name ?? '-';
        $subjectName = $session->subject?->name ?? '-';
        $date = $session->assessed_at?->format('d-m-Y') ?? '-';

        return "{$className} • {$subjectName} • {$session->assessment_type} ({$date})";
    }
}
