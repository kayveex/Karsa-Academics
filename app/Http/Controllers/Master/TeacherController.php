<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class TeacherController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));

        $teachers = Teacher::query()
            ->with('user:id,username,email,role')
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

        return Inertia::render('Master/Teachers/Index', [
            'teachers' => $teachers,
            'users' => $users,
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
}
