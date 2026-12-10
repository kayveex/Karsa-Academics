<?php

namespace App\Http\Controllers\Master;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AcademicYearController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));

        $academicYears = AcademicYear::query()
            ->withCount(['classrooms', 'assessmentCategories'])
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('name', 'like', "%{$search}%")
                        ->orWhere('semester', 'like', "%{$search}%");
                });
            })
            ->orderByDesc('is_active')
            ->orderByDesc('name')
            ->orderBy('semester')
            ->paginate(10)
            ->withQueryString();

        return Inertia::render('Master/AcademicYears/Index', [
            'academicYears' => $academicYears,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:20'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'is_active' => ['boolean'],
        ]);

        $isActive = (bool) ($validated['is_active'] ?? false);

        DB::transaction(function () use ($validated, $isActive) {
            if ($isActive) {
                AcademicYear::query()->update(['is_active' => false]);
            }

            AcademicYear::create([
                'name' => $validated['name'],
                'semester' => $validated['semester'],
                'is_active' => $isActive,
            ]);
        });

        return redirect()->route('master.academic-years.index')
            ->with('success', 'Tahun ajaran berhasil ditambahkan.');
    }

    public function update(Request $request, AcademicYear $academicYear): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:20'],
            'semester' => ['required', Rule::in(['ganjil', 'genap'])],
            'is_active' => ['boolean'],
        ]);

        $isActive = (bool) ($validated['is_active'] ?? false);

        DB::transaction(function () use ($academicYear, $validated, $isActive) {
            if ($isActive) {
                AcademicYear::query()
                    ->where('id', '!=', $academicYear->id)
                    ->update(['is_active' => false]);
            }

            $academicYear->update([
                'name' => $validated['name'],
                'semester' => $validated['semester'],
                'is_active' => $isActive,
            ]);
        });

        return redirect()->route('master.academic-years.index')
            ->with('success', 'Tahun ajaran berhasil diperbarui.');
    }

    public function destroy(AcademicYear $academicYear): RedirectResponse
    {
        $academicYear->delete();

        return redirect()->route('master.academic-years.index')
            ->with('success', 'Tahun ajaran berhasil dihapus.');
    }
}
