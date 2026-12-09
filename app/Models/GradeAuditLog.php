<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\MorphTo;
use Illuminate\Support\Facades\Auth;

class GradeAuditLog extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'user_id',
        'actor_name',
        'student_id',
        'auditable_type',
        'auditable_id',
        'context_snapshot',
        'field_changed',
        'old_value',
        'new_value',
        'input_method',
    ];

    protected function casts(): array
    {
        return [
            'created_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function auditable(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * Record an immutable audit trail entry for grade, TP point, or behavior note changes.
     */
    public static function recordChange(
        Model $auditable,
        int $studentId,
        string $contextSnapshot,
        string $fieldChanged,
        mixed $oldValue,
        mixed $newValue,
        string $inputMethod = 'manual',
    ): ?self {
        $oldStr = $oldValue === null ? null : (string) $oldValue;
        $newStr = $newValue === null ? null : (string) $newValue;

        if ($oldStr === $newStr) {
            return null;
        }

        $user = Auth::user();

        return static::create([
            'user_id' => $user?->id,
            'actor_name' => $user?->full_name ?: ($user?->username ?? 'System'),
            'student_id' => $studentId,
            'auditable_type' => $auditable::class,
            'auditable_id' => $auditable->getKey(),
            'context_snapshot' => mb_substr($contextSnapshot, 0, 255),
            'field_changed' => $fieldChanged,
            'old_value' => $oldStr,
            'new_value' => $newStr,
            'input_method' => $inputMethod,
        ]);
    }
}
