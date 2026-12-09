<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class StudentController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $status = $request->input('status', 'all');

        $students = Student::query()
            ->withCount('classrooms')
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('nis', 'like', "%{$search}%")
                        ->orWhere('full_name', 'like', "%{$search}%");
                });
            })
            ->when($status === 'active', fn ($query) => $query->where('is_active', true))
            ->when($status === 'inactive', fn ($query) => $query->where('is_active', false))
            ->orderBy('full_name')
            ->paginate(12)
            ->withQueryString();

        return Inertia::render('Master/Students/Index', [
            'students' => $students,
            'filters' => [
                'search' => $search,
                'status' => $status,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'nis' => ['required', 'string', 'max:30', 'unique:students,nis'],
            'full_name' => ['required', 'string', 'max:150'],
            'is_active' => ['boolean'],
        ]);

        Student::create([
            'nis' => trim($validated['nis']),
            'full_name' => trim($validated['full_name']),
            'is_active' => (bool) ($validated['is_active'] ?? true),
        ]);

        return redirect()->route('master.students.index')
            ->with('success', 'Data siswa berhasil ditambahkan.');
    }

    public function update(Request $request, Student $student): RedirectResponse
    {
        $validated = $request->validate([
            'nis' => ['required', 'string', 'max:30', Rule::unique('students', 'nis')->ignore($student->id)],
            'full_name' => ['required', 'string', 'max:150'],
            'is_active' => ['boolean'],
        ]);

        $student->update([
            'nis' => trim($validated['nis']),
            'full_name' => trim($validated['full_name']),
            'is_active' => (bool) ($validated['is_active'] ?? false),
        ]);

        return redirect()->route('master.students.index')
            ->with('success', 'Data siswa berhasil diperbarui.');
    }

    public function destroy(Student $student): RedirectResponse
    {
        $student->delete();

        return redirect()->route('master.students.index')
            ->with('success', 'Data siswa berhasil dihapus.');
    }
}
