<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\AssessmentSession;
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
        $search = trim((string) $request->input('search', ''));
        $sessionId = $request->input('session_id', '');
        $behaviorTag = $request->input('behavior_tag', '');

        $notes = StudentBehaviorNote::query()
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
            ->when($sessionId !== '', fn ($query) => $query->where('assessment_session_id', $sessionId))
            ->when($behaviorTag !== '', fn ($query) => $query->where('behavior_tag', $behaviorTag))
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(12)
            ->withQueryString();

        $catatanSessions = AssessmentSession::query()
            ->with([
                'classroom:id,name',
                'classroom.students:id,nis,full_name',
                'subject:id,code,name',
                'assessmentCategory:id,code,name',
            ])
            ->whereHas('assessmentCategory', fn ($q) => $q->where('code', 'CATATAN'))
            ->orderByDesc('assessed_at')
            ->orderByDesc('id')
            ->get();

        return Inertia::render('Academic/BehaviorNotes/Index', [
            'notes' => $notes,
            'sessions' => $catatanSessions,
            'students' => Student::where('is_active', true)->orderBy('full_name')->get(['id', 'nis', 'full_name']),
            'behaviorTags' => self::BEHAVIOR_TAGS,
            'filters' => [
                'search' => $search,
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

    public function destroy(StudentBehaviorNote $behaviorNote): RedirectResponse
    {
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
