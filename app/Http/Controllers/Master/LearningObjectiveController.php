<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\LearningObjective;
use App\Models\Subject;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class LearningObjectiveController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $subjectId = (string) $request->input('subject_id', '');
        $gradeLevel = (string) $request->input('grade_level', '');
        $semester = (string) $request->input('semester', '');

        $learningObjectives = LearningObjective::query()
            ->with('subject:id,code,name')
            ->withCount(['assessmentSessions', 'studentTpPoints'])
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('code', 'like', "%{$search}%")
                        ->orWhere('title', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%")
                        ->orWhere('semester', 'like', "%{$search}%")
                        ->orWhereHas('subject', function ($sq) use ($search) {
                            $sq->where('code', 'like', "%{$search}%")
                                ->orWhere('name', 'like', "%{$search}%");
                        });
                });
            })
            ->when($subjectId !== '', fn ($query) => $query->where('subject_id', $subjectId))
            ->when($gradeLevel !== '', fn ($query) => $query->where('grade_level', (int) $gradeLevel))
            ->when(in_array($semester, ['ganjil', 'genap'], true), fn ($query) => $query->where('semester', $semester))
            ->orderBy('subject_id')
            ->orderBy('grade_level')
            ->orderBy('semester')
            ->orderBy('code')
            ->paginate(12)
            ->withQueryString();

        $subjects = Subject::query()
            ->orderBy('code')
            ->get(['id', 'code', 'name']);

        return Inertia::render('Master/LearningObjectives/Index', [
            'learningObjectives' => $learningObjectives,
            'subjects' => $subjects,
            'filters' => [
                'search' => $search,
                'subject_id' => $subjectId,
                'grade_level' => $gradeLevel,
                'semester' => $semester,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'grade_level' => ['required', 'integer', 'min:1', 'max:15'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'code' => ['required', 'string', 'max:30'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
        ]);

        LearningObjective::create([
            'subject_id' => $validated['subject_id'],
            'grade_level' => (int) $validated['grade_level'],
            'semester' => $validated['semester'],
            'code' => strtoupper(trim($validated['code'])),
            'title' => trim($validated['title']),
            'description' => isset($validated['description']) && trim($validated['description']) !== ''
                ? trim($validated['description'])
                : null,
        ]);

        return redirect()->route('master.learning-objectives.index')
            ->with('success', 'Tujuan Pembelajaran (TP) berhasil ditambahkan.');
    }

    public function update(Request $request, LearningObjective $learningObjective): RedirectResponse
    {
        $validated = $request->validate([
            'subject_id' => ['required', 'integer', 'exists:subjects,id'],
            'grade_level' => ['required', 'integer', 'min:1', 'max:15'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'code' => ['required', 'string', 'max:30'],
            'title' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string'],
        ]);

        $learningObjective->update([
            'subject_id' => $validated['subject_id'],
            'grade_level' => (int) $validated['grade_level'],
            'semester' => $validated['semester'],
            'code' => strtoupper(trim($validated['code'])),
            'title' => trim($validated['title']),
            'description' => isset($validated['description']) && trim($validated['description']) !== ''
                ? trim($validated['description'])
                : null,
        ]);

        return redirect()->route('master.learning-objectives.index')
            ->with('success', 'Tujuan Pembelajaran (TP) berhasil diperbarui.');
    }

    public function destroy(LearningObjective $learningObjective): RedirectResponse
    {
        $learningObjective->delete();

        return redirect()->route('master.learning-objectives.index')
            ->with('success', 'Tujuan Pembelajaran (TP) berhasil dihapus.');
    }
}
