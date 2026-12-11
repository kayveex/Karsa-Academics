<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AssessmentSession extends Model
{
    protected $fillable = [
        'classroom_id',
        'subject_id',
        'assessment_category_id',
        'learning_objective_id',
        'teacher_id',
        'custom_teacher_name',
        'assessment_type',
        'assessed_at',
        'topic',
        'score_max',
        'kkm',
        'session_weight',
    ];

    protected function casts(): array
    {
        return [
            'assessed_at' => 'date',
            'score_max' => 'decimal:2',
            'kkm' => 'decimal:2',
            'session_weight' => 'decimal:2',
        ];
    }

    public function classroom(): BelongsTo
    {
        return $this->belongsTo(Classroom::class);
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function assessmentCategory(): BelongsTo
    {
        return $this->belongsTo(AssessmentCategory::class);
    }

    public function learningObjective(): BelongsTo
    {
        return $this->belongsTo(LearningObjective::class);
    }

    public function teacher(): BelongsTo
    {
        return $this->belongsTo(Teacher::class);
    }

    public function components(): HasMany
    {
        return $this->hasMany(AssessmentComponent::class);
    }

    public function behaviorNotes(): HasMany
    {
        return $this->hasMany(StudentBehaviorNote::class);
    }

    public function studentTpPoints(): HasMany
    {
        return $this->hasMany(StudentTpPoint::class);
    }

    public function scopeForUser($query, User $user)
    {
        if (! $user->isTeacherRole()) {
            return $query;
        }

        $assignments = $user->teachingAssignments();
        if ($assignments->isEmpty()) {
            return $query->whereRaw('1 = 0');
        }

        return $query->where(function ($outer) use ($assignments) {
            foreach ($assignments as $assignment) {
                $outer->orWhere(function ($pair) use ($assignment) {
                    $pair->where('classroom_id', $assignment->classroom_id)
                        ->where('subject_id', $assignment->subject_id);
                });
            }
        });
    }
}
