<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Student extends Model
{
    protected $fillable = [
        'nis',
        'full_name',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function classrooms(): BelongsToMany
    {
        return $this->belongsToMany(Classroom::class);
    }

    public function grades(): HasMany
    {
        return $this->hasMany(StudentGrade::class);
    }

    public function tpPoints(): HasMany
    {
        return $this->hasMany(StudentTpPoint::class);
    }

    public function behaviorNotes(): HasMany
    {
        return $this->hasMany(StudentBehaviorNote::class);
    }

    public function gradeAuditLogs(): HasMany
    {
        return $this->hasMany(GradeAuditLog::class);
    }
}
