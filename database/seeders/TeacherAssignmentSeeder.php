<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\Classroom;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\TeacherAssignment;
use Illuminate\Database\Seeder;

class TeacherAssignmentSeeder extends Seeder
{
    public function run(): void
    {
        $activeYear = AcademicYear::where('is_active', true)->first();
        if (! $activeYear) {
            return;
        }

        $classX1 = Classroom::where('academic_year_id', $activeYear->id)->where('name', 'X-1')->first();
        $classX2 = Classroom::where('academic_year_id', $activeYear->id)->where('name', 'X-2')->first();
        $classXI3 = Classroom::where('academic_year_id', $activeYear->id)->where('name', 'XI-3')->first();

        $inf = Subject::where('code', 'INF')->first();
        $kka = Subject::where('code', 'KKA')->first();
        $mat = Subject::where('code', 'MAT')->first();

        $teacherKornelius = Teacher::where('teacher_code', 'INF19')->first();
        $teacherAgung = Teacher::where('teacher_code', 'INF04')->first();
        $teacherGuru = Teacher::where('teacher_code', 'MAT02')->first();

        $pairs = [
            // Kornelius (kornelius): Informatika & KKA di kelas X-1 dan XI-3
            [$teacherKornelius, $classX1, $inf],
            [$teacherKornelius, $classXI3, $inf],
            [$teacherKornelius, $classX1, $kka],

            // Drs. Bacilius Agung: Informatika di kelas X-2
            [$teacherAgung, $classX2, $inf],

            // Guru Pengajar (guru): Matematika di kelas X-1 dan X-2
            [$teacherGuru, $classX1, $mat],
            [$teacherGuru, $classX2, $mat],
        ];

        foreach ($pairs as [$teacher, $classroom, $subject]) {
            if (! $teacher || ! $classroom || ! $subject) {
                continue;
            }

            TeacherAssignment::firstOrCreate([
                'teacher_id' => $teacher->id,
                'classroom_id' => $classroom->id,
                'subject_id' => $subject->id,
            ]);
        }
    }
}
