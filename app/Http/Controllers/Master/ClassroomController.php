<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ClassroomController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $academicYearId = $request->input('academic_year_id', '');
        $gradeLevel = $request->input('grade_level', '');

        $classrooms = Classroom::query()
            ->with(['academicYear:id,name,semester,is_active', 'students:id,nis,full_name,is_active'])
            ->withCount(['students', 'assessmentSessions'])
            ->when($search !== '', function ($query) use ($search) {
                $query->where('name', 'like', "%{$search}%");
            })
            ->when($academicYearId !== '', function ($query) use ($academicYearId) {
                $query->where('academic_year_id', $academicYearId);
            })
            ->when($gradeLevel !== '', function ($query) use ($gradeLevel) {
                $query->where('grade_level', (int) $gradeLevel);
            })
            ->orderBy('grade_level')
            ->orderBy('name')
            ->paginate(10)
            ->withQueryString();

        $academicYears = AcademicYear::query()
            ->orderByDesc('is_active')
            ->orderByDesc('name')
            ->orderBy('semester')
            ->get(['id', 'name', 'semester', 'is_active']);

        $students = Student::query()
            ->where('is_active', true)
            ->orderBy('full_name')
            ->get(['id', 'nis', 'full_name']);

        return Inertia::render('Master/Classrooms/Index', [
            'classrooms' => $classrooms,
            'academicYears' => $academicYears,
            'students' => $students,
            'filters' => [
                'search' => $search,
                'academic_year_id' => $academicYearId,
                'grade_level' => $gradeLevel,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'academic_year_id' => ['required', 'integer', 'exists:academic_years,id'],
            'name' => ['required', 'string', 'max:30'],
            'grade_level' => ['required', 'integer', 'min:1', 'max:15'],
        ]);

        Classroom::create([
            'academic_year_id' => $validated['academic_year_id'],
            'name' => trim($validated['name']),
            'grade_level' => (int) $validated['grade_level'],
        ]);

        return redirect()->route('master.classrooms.index')
            ->with('success', 'Data kelas berhasil ditambahkan.');
    }

    public function update(Request $request, Classroom $classroom): RedirectResponse
    {
        $validated = $request->validate([
            'academic_year_id' => ['required', 'integer', 'exists:academic_years,id'],
            'name' => ['required', 'string', 'max:30'],
            'grade_level' => ['required', 'integer', 'min:1', 'max:15'],
        ]);

        $classroom->update([
            'academic_year_id' => $validated['academic_year_id'],
            'name' => trim($validated['name']),
            'grade_level' => (int) $validated['grade_level'],
        ]);

        return redirect()->route('master.classrooms.index')
            ->with('success', 'Data kelas berhasil diperbarui.');
    }

    public function syncStudents(Request $request, Classroom $classroom): RedirectResponse
    {
        $validated = $request->validate([
            'student_ids' => ['array'],
            'student_ids.*' => ['integer', 'exists:students,id'],
        ]);

        $classroom->students()->sync($validated['student_ids'] ?? []);

        return redirect()->route('master.classrooms.index')
            ->with('success', "Daftar siswa kelas {$classroom->name} berhasil diperbarui.");
    }

    public function destroy(Classroom $classroom): RedirectResponse
    {
        $classroom->delete();

        return redirect()->route('master.classrooms.index')
            ->with('success', 'Data kelas berhasil dihapus.');
    }
}
