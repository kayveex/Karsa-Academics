<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\AssessmentCategory;
use App\Models\Classroom;
use App\Models\LearningObjective;
use App\Models\Student;
use App\Models\Subject;
use Illuminate\Database\Seeder;

class MasterPriorityTwoSeeder extends Seeder
{
    public function run(): void
    {
        $activeYear = AcademicYear::where('is_active', true)->firstOrFail();

        // 1. Classrooms
        $classX1 = Classroom::firstOrCreate([
            'academic_year_id' => $activeYear->id,
            'name' => 'X-1',
            'grade_level' => 10,
        ]);

        Classroom::firstOrCreate([
            'academic_year_id' => $activeYear->id,
            'name' => 'X-2',
            'grade_level' => 10,
        ]);

        $classXI3 = Classroom::firstOrCreate([
            'academic_year_id' => $activeYear->id,
            'name' => 'XI-3',
            'grade_level' => 11,
        ]);

        // 2. Classroom-Student Pivot Mapping
        $x1StudentIds = Student::where('nis', 'like', '262710%')->pluck('id');
        $xi3StudentIds = Student::where('nis', 'like', '252610%')->pluck('id');

        $classX1->students()->syncWithoutDetaching($x1StudentIds);
        $classXI3->students()->syncWithoutDetaching($xi3StudentIds);

        // 3. Learning Objectives (TP)
        $inf = Subject::where('code', 'INF')->first();
        $kka = Subject::where('code', 'KKA')->first();
        $mat = Subject::where('code', 'MAT')->first();

        if (! $inf || ! $kka) {
            return;
        }

        $tps = [
            [
                'subject_id' => $inf->id,
                'grade_level' => 10,
                'semester' => 'ganjil',
                'code' => 'TP-1',
                'title' => 'Berpikir Komputasional & Dekomposisi',
                'description' => 'Menerapkan dekomposisi, pengenalan pola, abstraksi, dan algoritma dalam pemecahan masalah.',
            ],
            [
                'subject_id' => $inf->id,
                'grade_level' => 10,
                'semester' => 'ganjil',
                'code' => 'TP-2',
                'title' => 'Struktur Data & Algoritma Dasar',
                'description' => 'Memahami representasi flowchart, pseudocode, serta struktur data dasar array dan stack.',
            ],
            [
                'subject_id' => $inf->id,
                'grade_level' => 10,
                'semester' => 'genap',
                'code' => 'TP-3',
                'title' => 'Sistem Komputer & Jaringan',
                'description' => 'Menjelaskan arsitektur perangkat keras, sistem operasi, dan topologi jaringan komputer.',
            ],
            [
                'subject_id' => $inf->id,
                'grade_level' => 10,
                'semester' => 'genap',
                'code' => 'TP-4',
                'title' => 'Analisis Data & Lembar Kerja',
                'description' => 'Mengolah, memvisualisasikan, dan menganalisis data menggunakan perangkat lunak spreadsheet.',
            ],
            [
                'subject_id' => $kka->id,
                'grade_level' => 10,
                'semester' => 'ganjil',
                'code' => 'TP-1',
                'title' => 'Logika Pemrograman Python',
                'description' => 'Menulis program terstruktur dengan percabangan, perulangan, dan fungsi di Python.',
            ],
            [
                'subject_id' => $kka->id,
                'grade_level' => 10,
                'semester' => 'genap',
                'code' => 'TP-2',
                'title' => 'Dasar Kecerdasan Artifisial',
                'description' => 'Memahami konsep machine learning, dataset latih, dan etika pemanfaatan AI.',
            ],
            [
                'subject_id' => $inf->id,
                'grade_level' => 11,
                'semester' => 'ganjil',
                'code' => 'TP-1',
                'title' => 'Pemrograman Modular & Rekursi',
                'description' => 'Merancang fungsi modular dan menyelesaikan persoalan kombinatorika menggunakan rekursi.',
            ],
        ];

        foreach ($tps as $tp) {
            LearningObjective::updateOrCreate(
                [
                    'subject_id' => $tp['subject_id'],
                    'grade_level' => $tp['grade_level'],
                    'code' => $tp['code'],
                ],
                [
                    'semester' => $tp['semester'],
                    'title' => $tp['title'],
                    'description' => $tp['description'],
                ]
            );
        }

        // 4. Assessment Categories (Strictly KOGNITIF & CATATAN per Subject & Active Academic Year)
        foreach (array_filter([$inf, $kka, $mat]) as $subject) {
            AssessmentCategory::updateOrCreate(
                [
                    'subject_id' => $subject->id,
                    'academic_year_id' => $activeYear->id,
                    'code' => 'KOGNITIF',
                ],
                [
                    'name' => 'Tugas & Kognitif',
                    'input_type' => 'numeric',
                    'rapor_weight' => 100.00,
                ]
            );

            AssessmentCategory::updateOrCreate(
                [
                    'subject_id' => $subject->id,
                    'academic_year_id' => $activeYear->id,
                    'code' => 'CATATAN',
                ],
                [
                    'name' => 'Catatan Perilaku Siswa',
                    'input_type' => 'note_only',
                    'rapor_weight' => 0.00,
                ]
            );
        }
    }
}
