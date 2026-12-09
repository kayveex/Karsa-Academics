<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class StudentBehaviorNote extends Model
{
    protected $fillable = [
        'assessment_session_id',
        'student_id',
        'behavior_tag',
        'behavior_note',
        'recorded_by',
    ];

    public function assessmentSession(): BelongsTo
    {
        return $this->belongsTo(AssessmentSession::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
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
