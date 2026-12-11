<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Indicates if the model's ID is auto-incrementing.
     *
     * @var bool
     */
    public $incrementing = false;

    /**
     * The data type of the auto-incrementing ID.
     *
     * @var string
     */
    protected $keyType = 'string';

    /**
     * Boot the model.
     */
    protected static function boot()
    {
        parent::boot();

        static::creating(function ($model) {
            if (empty($model->{$model->getKeyName()})) {
                do {
                    $id = Str::random(10);
                } while (static::where($model->getKeyName(), $id)->exists());

                $model->{$model->getKeyName()} = $id;
            }
        });
    }

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'username',
        'email',
        'role',
        'full_name',
        'subjects',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function teacher(): HasOne
    {
        return $this->hasOne(Teacher::class);
    }

    public function isTeacherRole(): bool
    {
        return $this->role === 'teacher';
    }

    /**
     * Get the teacher's (classroom_id, subject_id) assignment pairs.
     */
    public function teachingAssignments(): Collection
    {
        if (! $this->isTeacherRole()) {
            return collect();
        }

        $teacher = $this->relationLoaded('teacher')
            ? $this->teacher
            : $this->teacher()->with('assignments')->first();

        return $teacher?->assignments ?? collect();
    }

    public function assignedClassroomIds(?int $subjectId = null): array
    {
        return $this->teachingAssignments()
            ->when($subjectId !== null, fn ($c) => $c->where('subject_id', $subjectId))
            ->pluck('classroom_id')
            ->unique()
            ->values()
            ->all();
    }

    public function assignedSubjectIds(?int $classroomId = null): array
    {
        return $this->teachingAssignments()
            ->when($classroomId !== null, fn ($c) => $c->where('classroom_id', $classroomId))
            ->pluck('subject_id')
            ->unique()
            ->values()
            ->all();
    }

    public function canTeach(int $classroomId, int $subjectId): bool
    {
        if (! $this->isTeacherRole()) {
            return true;
        }

        return $this->teachingAssignments()
            ->contains(fn ($a) => (int) $a->classroom_id === $classroomId && (int) $a->subject_id === $subjectId);
    }

    public function canTeachClassroom(int $classroomId): bool
    {
        if (! $this->isTeacherRole()) {
            return true;
        }

        return $this->teachingAssignments()
            ->contains(fn ($a) => (int) $a->classroom_id === $classroomId);
    }

    public function canTeachSubject(int $subjectId): bool
    {
        if (! $this->isTeacherRole()) {
            return true;
        }

        return $this->teachingAssignments()
            ->contains(fn ($a) => (int) $a->subject_id === $subjectId);
    }

    public function authorizeTeaching(int $classroomId, int $subjectId): void
    {
        abort_unless(
            $this->canTeach($classroomId, $subjectId),
            403,
            'Anda tidak memiliki penugasan mengajar untuk kelas dan mata pelajaran ini.'
        );
    }
}
