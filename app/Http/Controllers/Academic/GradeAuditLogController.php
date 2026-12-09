<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Models\GradeAuditLog;
use App\Models\Student;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class GradeAuditLogController extends Controller
{
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $inputMethod = $request->input('input_method', '');
        $studentId = $request->input('student_id', '');

        $logs = GradeAuditLog::query()
            ->with([
                'student:id,nis,full_name',
                'user:id,username,role',
            ])
            ->when($search !== '', function ($query) use ($search) {
                $query->where(function ($sub) use ($search) {
                    $sub->where('actor_name', 'like', "%{$search}%")
                        ->orWhere('context_snapshot', 'like', "%{$search}%")
                        ->orWhere('field_changed', 'like', "%{$search}%")
                        ->orWhereHas('student', function ($sq) use ($search) {
                            $sq->where('full_name', 'like', "%{$search}%")
                                ->orWhere('nis', 'like', "%{$search}%");
                        });
                });
            })
            ->when($inputMethod !== '', fn ($query) => $query->where('input_method', $inputMethod))
            ->when($studentId !== '', fn ($query) => $query->where('student_id', $studentId))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Academic/AuditLogs/Index', [
            'logs' => $logs,
            'students' => Student::orderBy('full_name')->get(['id', 'nis', 'full_name']),
            'filters' => [
                'search' => $search,
                'input_method' => $inputMethod,
                'student_id' => $studentId,
            ],
        ]);
    }
}
