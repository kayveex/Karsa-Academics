<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\AssessmentCategory;
use App\Models\AssessmentComponent;
use App\Models\AssessmentSession;
use App\Models\Classroom;
use App\Models\GradeAuditLog;
use App\Models\LearningObjective;
use App\Models\Student;
use App\Models\StudentBehaviorNote;
use App\Models\StudentGrade;
use App\Models\StudentTpPoint;
use App\Models\Subject;
use App\Models\Teacher;
use App\Models\User;
use Illuminate\Database\Seeder;

class AcademicTransactionSeeder extends Seeder
{
    public function run(): void
    {
        $activeYear = AcademicYear::where('is_active', true)->firstOrFail();
        $classX1 = Classroom::where('academic_year_id', $activeYear->id)->where('name', 'X-1')->firstOrFail();
        $classXI3 = Classroom::where('academic_year_id', $activeYear->id)->where('name', 'XI-3')->firstOrFail();

        $inf = Subject::where('code', 'INF')->firstOrFail();
        $kka = Subject::where('code', 'KKA')->firstOrFail();

        $infKognitif = AssessmentCategory::where('subject_id', $inf->id)
            ->where('academic_year_id', $activeYear->id)
            ->where('code', 'KOGNITIF')
            ->firstOrFail();
        $infCatatan = AssessmentCategory::where('subject_id', $inf->id)
            ->where('academic_year_id', $activeYear->id)
            ->where('code', 'CATATAN')
            ->firstOrFail();
        $kkaKognitif = AssessmentCategory::where('subject_id', $kka->id)
            ->where('academic_year_id', $activeYear->id)
            ->where('code', 'KOGNITIF')
            ->firstOrFail();

        $tpInf1 = LearningObjective::where('subject_id', $inf->id)->where('grade_level', 10)->where('code', 'TP-1')->firstOrFail();
        $tpInf2 = LearningObjective::where('subject_id', $inf->id)->where('grade_level', 10)->where('code', 'TP-2')->firstOrFail();
        $tpKka1 = LearningObjective::where('subject_id', $kka->id)->where('grade_level', 10)->where('code', 'TP-1')->firstOrFail();
        $tpInfXi = LearningObjective::where('subject_id', $inf->id)->where('grade_level', 11)->where('code', 'TP-1')->firstOrFail();

        $teacherKornelius = Teacher::where('teacher_code', 'INF19')->first();
        $teacherAgung = Teacher::where('teacher_code', 'INF04')->first();
        $adminUser = User::where('username', 'admin')->first();
        $guruUser = User::where('username', 'guru')->first();

        $x1Students = $classX1->students()->where('is_active', true)->orderBy('nis')->get();
        $xi3Students = $classXI3->students()->where('is_active', true)->orderBy('nis')->get();

        // ---------------------------------------------------------------------
        // 1. Sesi KOGNITIF Utama: X-1 • Informatika • Tugas (2 Komponen)
        // ---------------------------------------------------------------------
        $sessionInfTugas = AssessmentSession::firstOrCreate(
            [
                'classroom_id' => $classX1->id,
                'subject_id' => $inf->id,
                'assessment_category_id' => $infKognitif->id,
                'assessment_type' => 'Tugas',
                'assessed_at' => '2026-10-09',
            ],
            [
                'learning_objective_id' => $tpInf1->id,
                'teacher_id' => $teacherKornelius?->id,
                'custom_teacher_name' => $teacherKornelius?->full_name ?? 'Kornelius Valdis',
                'topic' => 'Algoritma & Dekomposisi Masalah',
                'score_max' => 100.00,
                'kkm' => 78.00,
                'session_weight' => 1.00,
            ]
        );

        $compTugas1 = AssessmentComponent::firstOrCreate(
            ['assessment_session_id' => $sessionInfTugas->id, 'sort_order' => 1],
            ['title' => 'Score (Tugas 1)', 'weight_percentage' => 60.00]
        );
        $compKuis1 = AssessmentComponent::firstOrCreate(
            ['assessment_session_id' => $sessionInfTugas->id, 'sort_order' => 2],
            ['title' => 'Kuis Dekomposisi', 'weight_percentage' => 40.00]
        );

        // Seed 8 siswa terisi, sisakan 4 siswa terakhir kosong untuk uji Batch Fill / Excel Switch
        $sampleScoresTugas = [92, 88, 74, 95, 81, 69, 86, 90];
        $sampleScoresKuis = [90, 84, 78, 92, 85, 72, 88, 86];
        $sampleNotes = [
            0 => 'Sangat rapi & tepat waktu',
            2 => 'Perlu remedial bagian dekomposisi',
            5 => 'Terlambat kumpul, perlu pendampingan',
        ];

        $seededGradeSamples = [];
        foreach ($x1Students as $idx => $student) {
            if ($idx < count($sampleScoresTugas)) {
                $g1 = StudentGrade::updateOrCreate(
                    ['assessment_component_id' => $compTugas1->id, 'student_id' => $student->id],
                    [
                        'raw_score' => $sampleScoresTugas[$idx],
                        'inline_note' => $sampleNotes[$idx] ?? null,
                        'updated_by' => $guruUser?->id ?? $adminUser?->id,
                    ]
                );
                $g2 = StudentGrade::updateOrCreate(
                    ['assessment_component_id' => $compKuis1->id, 'student_id' => $student->id],
                    [
                        'raw_score' => $sampleScoresKuis[$idx],
                        'inline_note' => null,
                        'updated_by' => $guruUser?->id ?? $adminUser?->id,
                    ]
                );
                $seededGradeSamples[] = ['grade' => $g1, 'student' => $student, 'comp' => $compTugas1];
                $seededGradeSamples[] = ['grade' => $g2, 'student' => $student, 'comp' => $compKuis1];
            }
        }

        // ---------------------------------------------------------------------
        // 2. Sesi KOGNITIF Skala Non-100 (score_max = 50) untuk Uji Normalisasi
        // ---------------------------------------------------------------------
        $sessionKkaPraktik = AssessmentSession::firstOrCreate(
            [
                'classroom_id' => $classX1->id,
                'subject_id' => $kka->id,
                'assessment_category_id' => $kkaKognitif->id,
                'assessment_type' => 'Praktik',
                'assessed_at' => '2026-10-12',
            ],
            [
                'learning_objective_id' => $tpKka1->id,
                'teacher_id' => $teacherKornelius?->id,
                'custom_teacher_name' => $teacherKornelius?->full_name ?? 'Kornelius Valdis',
                'topic' => 'Percabangan & Perulangan Python',
                'score_max' => 50.00,
                'kkm' => 78.00,
                'session_weight' => 1.50,
            ]
        );

        $compKkaLab = AssessmentComponent::firstOrCreate(
            ['assessment_session_id' => $sessionKkaPraktik->id, 'sort_order' => 1],
            ['title' => 'Skor Lab Python (Max 50)', 'weight_percentage' => 100.00]
        );

        $rawMax50 = [46, 44, 35, 48, 41, 38];
        foreach ($x1Students->take(6) as $idx => $student) {
            StudentGrade::updateOrCreate(
                ['assessment_component_id' => $compKkaLab->id, 'student_id' => $student->id],
                [
                    'raw_score' => $rawMax50[$idx],
                    'inline_note' => $rawMax50[$idx] < 39 ? 'Nilai mentah di bawah KKM ternormalisasi' : null,
                    'updated_by' => $guruUser?->id ?? $adminUser?->id,
                ]
            );
        }

        // ---------------------------------------------------------------------
        // 3. Sesi KOGNITIF XI-3
        // ---------------------------------------------------------------------
        $sessionXi3Uh = AssessmentSession::firstOrCreate(
            [
                'classroom_id' => $classXI3->id,
                'subject_id' => $inf->id,
                'assessment_category_id' => $infKognitif->id,
                'assessment_type' => 'Ulangan Harian',
                'assessed_at' => '2026-10-14',
            ],
            [
                'learning_objective_id' => $tpInfXi->id,
                'teacher_id' => $teacherAgung?->id,
                'custom_teacher_name' => $teacherAgung?->full_name ?? 'Drs. Bacilius Agung Suburdjati, M.Kom',
                'topic' => 'Fungsi Rekursif & Kompleksitas',
                'score_max' => 100.00,
                'kkm' => 78.00,
                'session_weight' => 1.00,
            ]
        );

        $compXi3 = AssessmentComponent::firstOrCreate(
            ['assessment_session_id' => $sessionXi3Uh->id, 'sort_order' => 1],
            ['title' => 'UH 1 Rekursi', 'weight_percentage' => 100.00]
        );

        foreach ($xi3Students as $idx => $student) {
            StudentGrade::updateOrCreate(
                ['assessment_component_id' => $compXi3->id, 'student_id' => $student->id],
                [
                    'raw_score' => 80 + ($idx * 3),
                    'updated_by' => $adminUser?->id,
                ]
            );
        }

        // ---------------------------------------------------------------------
        // 4. Sesi CATATAN (Observasi Perilaku) & StudentBehaviorNote
        // ---------------------------------------------------------------------
        $sessionInfCatatan = AssessmentSession::firstOrCreate(
            [
                'classroom_id' => $classX1->id,
                'subject_id' => $inf->id,
                'assessment_category_id' => $infCatatan->id,
                'assessment_type' => 'Observasi Perilaku',
                'assessed_at' => '2026-10-09',
            ],
            [
                'learning_objective_id' => $tpInf1->id,
                'teacher_id' => $teacherKornelius?->id,
                'custom_teacher_name' => $teacherKornelius?->full_name ?? 'Kornelius Valdis',
                'topic' => 'Kerja Kelompok Dekomposisi Masalah',
                'score_max' => 100.00,
                'kkm' => 78.00,
                'session_weight' => 1.00,
            ]
        );

        $behaviorSamples = [
            0 => ['tag' => 'POSITIF', 'note' => 'Aktif memimpin diskusi kelompok dan membantu teman memahami alur flowchart.'],
            1 => ['tag' => 'POSITIF', 'note' => 'Sangat teliti dalam mempresentasikan hasil dekomposisi kasus.'],
            2 => ['tag' => 'PERLU_PEMBINAAN', 'note' => 'Sering kurang fokus saat praktik lab; perlu diingatkan agar tidak membuka tab lain.'],
            3 => ['tag' => 'NETRAL', 'note' => 'Mengikuti instruksi pembelajaran dengan tertib dan menyelesaikan tugas sesuai arahan.'],
            5 => ['tag' => 'PERLU_PEMBINAAN', 'note' => 'Terlambat masuk kelas 10 menit dan belum membawa modul praktikum.'],
        ];

        $seededNotes = [];
        foreach ($behaviorSamples as $idx => $sample) {
            $student = $x1Students->get($idx);
            if (! $student) {
                continue;
            }
            $seededNotes[] = StudentBehaviorNote::updateOrCreate(
                [
                    'assessment_session_id' => $sessionInfCatatan->id,
                    'student_id' => $student->id,
                ],
                [
                    'behavior_tag' => $sample['tag'],
                    'behavior_note' => $sample['note'],
                    'recorded_by' => $guruUser?->id ?? $adminUser?->id,
                ]
            );
        }

        // ---------------------------------------------------------------------
        // 5. TP-Scoped Student Points (student_tp_points)
        // ---------------------------------------------------------------------
        $tpPointSamples = [
            ['idx' => 0, 'tp' => $tpInf1, 'points' => 5.00, 'reason' => 'Peringkat 1 Kuis Dekomposisi', 'date' => '2026-10-09'],
            ['idx' => 0, 'tp' => $tpInf1, 'points' => 3.00, 'reason' => 'Membantu debugging kelompok lain', 'date' => '2026-10-10'],
            ['idx' => 1, 'tp' => $tpInf1, 'points' => 4.00, 'reason' => 'Presentasi algoritma terjelas', 'date' => '2026-10-09'],
            ['idx' => 2, 'tp' => $tpInf1, 'points' => -2.00, 'reason' => 'Tidak mengumpulkan LKPD tepat waktu', 'date' => '2026-10-09'],
            ['idx' => 3, 'tp' => $tpInf1, 'points' => 5.00, 'reason' => 'Solusi optimasi langkah terpendek', 'date' => '2026-10-10'],
            ['idx' => 0, 'tp' => $tpInf2, 'points' => 2.50, 'reason' => 'Aktif menjawab studi kasus Stack', 'date' => '2026-10-15'],
        ];

        $seededTpPoints = [];
        if (StudentTpPoint::count() === 0) {
            foreach ($tpPointSamples as $item) {
                $student = $x1Students->get($item['idx']);
                if (! $student) {
                    continue;
                }
                $seededTpPoints[] = StudentTpPoint::create([
                    'classroom_id' => $classX1->id,
                    'learning_objective_id' => $item['tp']->id,
                    'student_id' => $student->id,
                    'assessment_session_id' => $sessionInfTugas->id,
                    'points' => $item['points'],
                    'reason' => $item['reason'],
                    'awarded_at' => $item['date'],
                    'recorded_by' => $guruUser?->id ?? $adminUser?->id,
                ]);
            }
        }

        // ---------------------------------------------------------------------
        // 6. Immutable Grade Audit Logs (grade_audit_logs)
        // ---------------------------------------------------------------------
        if (GradeAuditLog::count() === 0) {
            $actor = $teacherKornelius?->full_name ?? 'Kornelius Valdis';

            if (! empty($seededGradeSamples[0])) {
                $first = $seededGradeSamples[0];
                GradeAuditLog::create([
                    'user_id' => $guruUser?->id ?? $adminUser?->id,
                    'actor_name' => $actor,
                    'student_id' => $first['student']->id,
                    'auditable_type' => StudentGrade::class,
                    'auditable_id' => $first['grade']->id,
                    'context_snapshot' => "X-1 • Informatika • {$first['comp']->title} (09-10-2026)",
                    'field_changed' => 'raw_score',
                    'old_value' => null,
                    'new_value' => (string) $first['grade']->raw_score,
                    'input_method' => 'excel_switch',
                ]);
            }

            if (! empty($seededGradeSamples[4])) {
                $third = $seededGradeSamples[4];
                GradeAuditLog::create([
                    'user_id' => $guruUser?->id ?? $adminUser?->id,
                    'actor_name' => $actor,
                    'student_id' => $third['student']->id,
                    'auditable_type' => StudentGrade::class,
                    'auditable_id' => $third['grade']->id,
                    'context_snapshot' => "X-1 • Informatika • {$third['comp']->title} (09-10-2026)",
                    'field_changed' => 'raw_score',
                    'old_value' => '70.00',
                    'new_value' => (string) $third['grade']->raw_score,
                    'input_method' => 'manual',
                ]);
            }

            if (! empty($seededTpPoints[0])) {
                $pt = $seededTpPoints[0];
                GradeAuditLog::create([
                    'user_id' => $guruUser?->id ?? $adminUser?->id,
                    'actor_name' => $actor,
                    'student_id' => $pt->student_id,
                    'auditable_type' => StudentTpPoint::class,
                    'auditable_id' => $pt->id,
                    'context_snapshot' => 'X-1 • Informatika • TP-1: Berpikir Komputasional & Dekomposisi',
                    'field_changed' => 'points',
                    'old_value' => null,
                    'new_value' => (string) $pt->points,
                    'input_method' => 'manual',
                ]);
            }

            if (! empty($seededNotes[0])) {
                $note = $seededNotes[0];
                GradeAuditLog::create([
                    'user_id' => $guruUser?->id ?? $adminUser?->id,
                    'actor_name' => $actor,
                    'student_id' => $note->student_id,
                    'auditable_type' => StudentBehaviorNote::class,
                    'auditable_id' => $note->id,
                    'context_snapshot' => 'X-1 • Informatika • Observasi Perilaku (09-10-2026)',
                    'field_changed' => 'behavior_note',
                    'old_value' => null,
                    'new_value' => $note->behavior_note,
                    'input_method' => 'manual',
                ]);
            }
        }
    }
}
