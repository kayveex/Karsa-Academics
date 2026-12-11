<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TeacherController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));

        $teachers = Teacher::query()
            ->with([
                'user:id,username,email,role',
                'assignments.classroom:id,name,grade_level,academic_year_id',
                'assignments.classroom.academicYear:id,name,semester',
                'assignments.subject:id,code,name',
            ])
            ->withCount('assessmentSessions')
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('teacher_code', 'like', "%{$search}%")
                        ->orWhere('full_name', 'like', "%{$search}%")
                        ->orWhereHas('user', function ($uq) use ($search) {
                            $uq->where('username', 'like', "%{$search}%")
                                ->orWhere('email', 'like', "%{$search}%");
                        });
                });
            })
            ->orderBy('full_name')
            ->paginate(12)
            ->withQueryString();

        $users = User::query()
            ->select('id', 'username', 'full_name', 'email', 'role')
            ->orderBy('username')
            ->get();

        $classrooms = Classroom::query()
            ->with('academicYear:id,name,semester,is_active')
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get(['id', 'academic_year_id', 'name', 'grade_level']);

        $subjects = Subject::query()
            ->orderBy('code')
            ->get(['id', 'code', 'name']);

        return Inertia::render('Master/Teachers/Index', [
            'teachers' => $teachers,
            'users' => $users,
            'classrooms' => $classrooms,
            'subjects' => $subjects,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'string', 'max:10', 'exists:users,id'],
            'teacher_code' => ['nullable', 'string', 'max:20', 'unique:teachers,teacher_code'],
            'full_name' => ['required', 'string', 'max:150'],
        ]);

        $code = isset($validated['teacher_code']) && trim($validated['teacher_code']) !== ''
            ? strtoupper(trim($validated['teacher_code']))
            : null;

        Teacher::create([
            'user_id' => $validated['user_id'] ?: null,
            'teacher_code' => $code,
            'full_name' => trim($validated['full_name']),
        ]);

        return redirect()->route('master.teachers.index')
            ->with('success', 'Data guru berhasil ditambahkan.');
    }

    public function update(Request $request, Teacher $teacher): RedirectResponse
    {
        $validated = $request->validate([
            'user_id' => ['nullable', 'string', 'max:10', 'exists:users,id'],
            'teacher_code' => ['nullable', 'string', 'max:20', Rule::unique('teachers', 'teacher_code')->ignore($teacher->id)],
            'full_name' => ['required', 'string', 'max:150'],
        ]);

        $code = isset($validated['teacher_code']) && trim($validated['teacher_code']) !== ''
            ? strtoupper(trim($validated['teacher_code']))
            : null;

        $teacher->update([
            'user_id' => $validated['user_id'] ?: null,
            'teacher_code' => $code,
            'full_name' => trim($validated['full_name']),
        ]);

        return redirect()->route('master.teachers.index')
            ->with('success', 'Data guru berhasil diperbarui.');
    }

    public function destroy(Teacher $teacher): RedirectResponse
    {
        $teacher->delete();

        return redirect()->route('master.teachers.index')
            ->with('success', 'Data guru berhasil dihapus.');
    }

    public function syncAssignments(Request $request, Teacher $teacher): RedirectResponse
    {
        $validated = $request->validate([
            'assignments' => ['present', 'array'],
            'assignments.*.classroom_id' => ['required', 'integer', 'exists:classrooms,id'],
            'assignments.*.subject_id' => ['required', 'integer', 'exists:subjects,id'],
        ]);

        $uniquePairs = collect($validated['assignments'])
            ->map(fn ($item) => [
                'classroom_id' => (int) $item['classroom_id'],
                'subject_id' => (int) $item['subject_id'],
            ])
            ->unique(fn ($item) => "{$item['classroom_id']}:{$item['subject_id']}")
            ->values();

        DB::transaction(function () use ($teacher, $uniquePairs) {
            $teacher->assignments()->delete();

            foreach ($uniquePairs as $pair) {
                $teacher->assignments()->create($pair);
            }
        });

        return redirect()->route('master.teachers.index')
            ->with('success', "Penugasan mengajar {$teacher->full_name} berhasil diperbarui ({$uniquePairs->count()} penugasan).");
    }
}
