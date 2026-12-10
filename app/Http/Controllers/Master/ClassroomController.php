<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
                $query->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhereHas('academicYear', function ($aq) use ($search) {
                            $aq->where('name', 'like', "%{$search}%")
                                ->orWhere('semester', 'like', "%{$search}%");
                        });
                });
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

        $allClassrooms = Classroom::query()
            ->withCount('students')
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get(['id', 'academic_year_id', 'name', 'grade_level']);

        return Inertia::render('Master/Classrooms/Index', [
            'classrooms' => $classrooms,
            'allClassrooms' => $allClassrooms,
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

    /**
     * Copy classrooms (and optionally their student enrollments) from one academic year/semester to another.
     */
    public function copyFromYear(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'source_academic_year_id' => ['required', 'integer', 'exists:academic_years,id'],
            'target_academic_year_id' => [
                'required',
                'integer',
                'exists:academic_years,id',
                'different:source_academic_year_id',
            ],
            'classroom_ids' => ['required', 'array', 'min:1'],
            'classroom_ids.*' => ['integer', 'exists:classrooms,id'],
            'copy_students' => ['boolean'],
        ], [
            'target_academic_year_id.different' => 'Periode tujuan harus berbeda dari periode sumber.',
            'classroom_ids.required' => 'Pilih minimal satu kelas untuk disalin.',
            'classroom_ids.min' => 'Pilih minimal satu kelas untuk disalin.',
        ]);

        $copyStudents = (bool) ($validated['copy_students'] ?? true);
        $sourceClassrooms = Classroom::query()
            ->with('students:id')
            ->where('academic_year_id', $validated['source_academic_year_id'])
            ->whereIn('id', $validated['classroom_ids'])
            ->get();

        if ($sourceClassrooms->isEmpty()) {
            return redirect()->route('master.classrooms.index')
                ->with('error', 'Kelas sumber tidak ditemukan pada tahun ajaran yang dipilih.');
        }

        $targetYear = AcademicYear::findOrFail($validated['target_academic_year_id']);
        $createdCount = 0;
        $updatedCount = 0;

        DB::transaction(function () use ($sourceClassrooms, $targetYear, $copyStudents, &$createdCount, &$updatedCount) {
            foreach ($sourceClassrooms as $source) {
                $targetClassroom = Classroom::firstOrCreate(
                    [
                        'academic_year_id' => $targetYear->id,
                        'name' => $source->name,
                    ],
                    [
                        'grade_level' => $source->grade_level,
                    ]
                );

                if ($targetClassroom->wasRecentlyCreated) {
                    $createdCount++;
                } else {
                    $updatedCount++;
                }

                if ($copyStudents && $source->students->isNotEmpty()) {
                    $targetClassroom->students()->syncWithoutDetaching($source->students->pluck('id'));
                }
            }
        });

        $parts = [];
        if ($createdCount > 0) {
            $parts[] = "{$createdCount} kelas baru disalin";
        }
        if ($updatedCount > 0) {
            $parts[] = "{$updatedCount} kelas yang sudah ada disinkronkan";
        }

        $studentNote = $copyStudents ? ' beserta anggota siswanya' : '';
        $summary = implode(' dan ', $parts)." ke {$targetYear->name} ({$targetYear->semester}){$studentNote}.";

        return redirect()->route('master.classrooms.index', ['academic_year_id' => $targetYear->id])
            ->with('success', $summary);
    }
}
