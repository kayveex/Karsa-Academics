<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\Student;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Database\Seeder;

class MasterPriorityOneSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Academic Years
        AcademicYear::firstOrCreate(
            ['name' => '2025/2026', 'semester' => 'genap'],
            ['is_active' => false]
        );

        AcademicYear::firstOrCreate(
            ['name' => '2026/2027', 'semester' => 'ganjil'],
            ['is_active' => true]
        );

        // 2. Subjects
        $subjects = [
            ['code' => 'INF', 'name' => 'Informatika'],
            ['code' => 'KKA', 'name' => 'Koding & Kecerdasan Artifisial'],
            ['code' => 'MAT', 'name' => 'Matematika'],
        ];

        foreach ($subjects as $subject) {
            Subject::updateOrCreate(['code' => $subject['code']], ['name' => $subject['name']]);
        }

        // 3. Teachers
        $korneliusUser = User::where('username', 'kornelius')->first();
        $guruUser = User::where('username', 'guru')->first();

        $teachers = [
            [
                'teacher_code' => 'INF19',
                'full_name' => 'Kornelius Valdis',
                'user_id' => $korneliusUser?->id,
            ],
            [
                'teacher_code' => 'INF04',
                'full_name' => 'Drs. Bacilius Agung Suburdjati, M.Kom',
                'user_id' => null,
            ],
            [
                'teacher_code' => 'MAT02',
                'full_name' => 'Guru Pengajar',
                'user_id' => $guruUser?->id,
            ],
        ];

        foreach ($teachers as $teacher) {
            Teacher::updateOrCreate(
                ['teacher_code' => $teacher['teacher_code']],
                ['full_name' => $teacher['full_name'], 'user_id' => $teacher['user_id']]
            );
        }

        // 4. Students (Active + 1 Inactive for filter testing)
        $students = [
            ['nis' => '262710001', 'full_name' => 'Aika Carissa Bun', 'is_active' => true],
            ['nis' => '262710002', 'full_name' => 'Alanna Diandra Purwono', 'is_active' => true],
            ['nis' => '262710003', 'full_name' => 'Alexander Ethan Santoso', 'is_active' => true],
            ['nis' => '262710004', 'full_name' => 'Bianca Aurelia Wijaya', 'is_active' => true],
            ['nis' => '262710005', 'full_name' => 'Christian Immanuel Tan', 'is_active' => true],
            ['nis' => '262710006', 'full_name' => 'Clarissa Nadine Putri', 'is_active' => true],
            ['nis' => '262710007', 'full_name' => 'Daniel Christopher Setiawan', 'is_active' => true],
            ['nis' => '262710008', 'full_name' => 'Devina Maharani Kusuma', 'is_active' => true],
            ['nis' => '262710009', 'full_name' => 'Elena Putri Kartika', 'is_active' => true],
            ['nis' => '262710010', 'full_name' => 'Fabian Nugroho Pratama', 'is_active' => true],
            ['nis' => '262710011', 'full_name' => 'Gabriella Jessica Lim', 'is_active' => true],
            ['nis' => '262710012', 'full_name' => 'Rafael Theodore Gunawan', 'is_active' => true],
            ['nis' => '262710099', 'full_name' => 'Siswa Pindahan (Nonaktif)', 'is_active' => false],
            // XI-3 Students
            ['nis' => '252610081', 'full_name' => 'Adeline Wijaya', 'is_active' => true],
            ['nis' => '252610082', 'full_name' => 'Benedictus Kevin Pratama', 'is_active' => true],
            ['nis' => '252610083', 'full_name' => 'Calvin Dharmaputra', 'is_active' => true],
            ['nis' => '252610084', 'full_name' => 'Dhea Anggraini', 'is_active' => true],
            ['nis' => '252610085', 'full_name' => 'Evan Nathanael Halim', 'is_active' => true],
        ];

        foreach ($students as $student) {
            Student::updateOrCreate(
                ['nis' => $student['nis']],
                ['full_name' => $student['full_name'], 'is_active' => $student['is_active']]
            );
        }
    }
}
