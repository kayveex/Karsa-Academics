<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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

        $classrooms = Classroom::query()
            ->with('academicYear:id,name,semester,is_active')
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get(['id', 'academic_year_id', 'name', 'grade_level']);

        return Inertia::render('Master/Students/Index', [
            'students' => $students,
            'classrooms' => $classrooms,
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

    /**
     * Bulk import/upsert students from Excel Switch paste or CSV template.
     */
    public function bulkImport(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'classroom_id' => ['nullable', 'integer', 'exists:classrooms,id'],
            'rows' => ['required', 'array', 'min:1'],
            'rows.*.nis' => ['required', 'string', 'max:30'],
            'rows.*.full_name' => ['required', 'string', 'max:150'],
            'rows.*.is_active' => ['boolean'],
        ]);

        $now = now();
        $deduped = [];

        foreach ($validated['rows'] as $row) {
            $nis = trim((string) $row['nis']);
            $fullName = trim((string) $row['full_name']);
            if ($nis === '' || $fullName === '') {
                continue;
            }

            $deduped[$nis] = [
                'nis' => $nis,
                'full_name' => $fullName,
                'is_active' => (bool) ($row['is_active'] ?? true),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        if (count($deduped) === 0) {
            return redirect()->route('master.students.index')
                ->with('error', 'Tidak ada baris siswa yang valid untuk diimpor.');
        }

        $payloads = array_values($deduped);
        $classroomName = null;

        DB::transaction(function () use ($payloads, $validated, &$classroomName) {
            Student::upsert(
                $payloads,
                ['nis'],
                ['full_name', 'is_active', 'updated_at']
            );

            if (! empty($validated['classroom_id'])) {
                $classroom = Classroom::find($validated['classroom_id']);
                if ($classroom) {
                    $nisList = array_column($payloads, 'nis');
                    $studentIds = Student::whereIn('nis', $nisList)->pluck('id');
                    $classroom->students()->syncWithoutDetaching($studentIds);
                    $classroomName = $classroom->name;
                }
            }
        });

        $count = count($payloads);
        $message = $classroomName
            ? "{$count} data siswa berhasil diimpor & dimasukkan ke kelas {$classroomName}."
            : "{$count} data siswa berhasil diimpor / diperbarui.";

        return redirect()->route('master.students.index')
            ->with('success', $message);
    }
}
