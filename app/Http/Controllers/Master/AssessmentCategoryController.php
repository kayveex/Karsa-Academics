<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AssessmentCategory;
use App\Models\Subject;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AssessmentCategoryController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $subjectId = $request->input('subject_id', '');
        $academicYearId = $request->input('academic_year_id', '');

        $categories = AssessmentCategory::query()
            ->with(['subject:id,code,name', 'academicYear:id,name,semester,is_active'])
            ->withCount('assessmentSessions')
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%")
                        ->orWhere('input_type', 'like', "%{$search}%")
                        ->orWhereHas('subject', function ($sq) use ($search) {
                            $sq->where('code', 'like', "%{$search}%")
                                ->orWhere('name', 'like', "%{$search}%");
                        })
                        ->orWhereHas('academicYear', function ($aq) use ($search) {
                            $aq->where('name', 'like', "%{$search}%")
                                ->orWhere('semester', 'like', "%{$search}%");
                        });
                });
            })
            ->when($subjectId !== '', fn ($query) => $query->where('subject_id', $subjectId))
            ->when($academicYearId !== '', fn ($query) => $query->where('academic_year_id', $academicYearId))
            ->orderByDesc('academic_year_id')
            ->orderBy('subject_id')
            ->orderBy('code')
            ->paginate(12)
            ->withQueryString();

        $subjects = Subject::query()
            ->orderBy('code')
            ->get(['id', 'code', 'name']);

        $academicYears = AcademicYear::query()
            ->orderByDesc('is_active')
            ->orderByDesc('name')
            ->orderBy('semester')
            ->get(['id', 'name', 'semester', 'is_active']);

        return Inertia::render('Master/AssessmentCategories/Index', [
            'categories' => $categories,
            'subjects' => $subjects,
            'academicYears' => $academicYears,
            'filters' => [
                'search' => $search,
                'subject_id' => $subjectId,
                'academic_year_id' => $academicYearId,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'academic_year_id' => ['required', 'integer', 'exists:academic_years,id'],
            'code' => [
                'required',
                Rule::in(['KOGNITIF', 'CATATAN']),
                Rule::unique('assessment_categories', 'code')->where(function ($query) use ($request) {
                    return $query->where('subject_id', $request->input('subject_id'))
                        ->where('academic_year_id', $request->input('academic_year_id'));
                }),
            ],
            'name' => ['required', 'string', 'max:100'],
        ], [
            'code.unique' => 'Kategori dengan mode tersebut sudah ada untuk mata pelajaran dan tahun ajaran yang dipilih.',
        ]);

        $isKognitif = $validated['code'] === 'KOGNITIF';

        AssessmentCategory::create([
            'subject_id' => $validated['subject_id'],
            'academic_year_id' => $validated['academic_year_id'],
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'input_type' => $isKognitif ? 'numeric' : 'note_only',
            'rapor_weight' => $isKognitif ? 100.00 : 0.00,
        ]);

        return redirect()->route('master.assessment-categories.index')
            ->with('success', 'Kategori penilaian berhasil ditambahkan.');
    }

    public function update(Request $request, AssessmentCategory $assessmentCategory): RedirectResponse
    {
        $validated = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'academic_year_id' => ['required', 'integer', 'exists:academic_years,id'],
            'code' => [
                'required',
                Rule::in(['KOGNITIF', 'CATATAN']),
                Rule::unique('assessment_categories', 'code')
                    ->ignore($assessmentCategory->id)
                    ->where(function ($query) use ($request) {
                        return $query->where('subject_id', $request->input('subject_id'))
                            ->where('academic_year_id', $request->input('academic_year_id'));
                    }),
            ],
            'name' => ['required', 'string', 'max:100'],
        ], [
            'code.unique' => 'Kategori dengan mode tersebut sudah ada untuk mata pelajaran dan tahun ajaran yang dipilih.',
        ]);

        $isKognitif = $validated['code'] === 'KOGNITIF';

        $assessmentCategory->update([
            'subject_id' => $validated['subject_id'],
            'academic_year_id' => $validated['academic_year_id'],
            'code' => $validated['code'],
            'name' => trim($validated['name']),
            'input_type' => $isKognitif ? 'numeric' : 'note_only',
            'rapor_weight' => $isKognitif ? 100.00 : 0.00,
        ]);

        return redirect()->route('master.assessment-categories.index')
            ->with('success', 'Kategori penilaian berhasil diperbarui.');
    }

    public function destroy(AssessmentCategory $assessmentCategory): RedirectResponse
    {
        $assessmentCategory->delete();

        return redirect()->route('master.assessment-categories.index')
            ->with('success', 'Kategori penilaian berhasil dihapus.');
    }
}
