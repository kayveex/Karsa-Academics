<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class StudentTpPoint extends Model
{
    protected $fillable = [
        'classroom_id',
        'learning_objective_id',
        'student_id',
        'assessment_session_id',
        'points',
        'reason',
        'awarded_at',
        'recorded_by',
    ];

    protected function casts(): array
    {
        return [
            'points' => 'decimal:2',
            'awarded_at' => 'date',
        ];
    }

    public function classroom(): BelongsTo
    {
        return $this->belongsTo(Classroom::class);
    }

    public function learningObjective(): BelongsTo
    {
        return $this->belongsTo(LearningObjective::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function assessmentSession(): BelongsTo
    {
        return $this->belongsTo(AssessmentSession::class);
    }

    public function recordedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'recorded_by');
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(GradeAuditLog::class, 'auditable');
    }
}
