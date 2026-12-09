<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphMany;

class StudentGrade extends Model
{
    protected $fillable = [
        'assessment_component_id',
        'student_id',
        'raw_score',
        'inline_note',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'raw_score' => 'decimal:2',
        ];
    }

    protected function normalizedScore(): Attribute
    {
        return Attribute::make(
            get: function (): ?float {
                if ($this->raw_score === null) {
                    return null;
                }

                $scoreMax = (float) ($this->assessmentComponent?->assessmentSession?->score_max ?? 0);

                if ($scoreMax <= 0) {
                    return null;
                }

                return round(((float) $this->raw_score / $scoreMax) * 100, 2);
            },
        );
    }

    public function assessmentComponent(): BelongsTo
    {
        return $this->belongsTo(AssessmentComponent::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function updatedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function auditLogs(): MorphMany
    {
        return $this->morphMany(GradeAuditLog::class, 'auditable');
    }
}
