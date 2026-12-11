<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $users = [
            [
                'username' => 'admin',
                'full_name' => 'Administrator',
                'email' => 'admin@example.com',
                'role' => 'admin',
                'subjects' => null,
            ],
            [
                'username' => 'guru',
                'full_name' => 'Guru Pengajar',
                'email' => 'guru@example.com',
                'role' => 'teacher',
                'subjects' => 'Matematika, Fisika',
            ],
            [
                'username' => 'kornelius',
                'full_name' => 'Kornelius Valdis',
                'email' => 'kornelius@example.com',
                'role' => 'teacher',
                'subjects' => 'Informatika, Koding & Kecerdasan Artifisial',
            ],
            [
                'username' => 'supervisor',
                'full_name' => 'Wakil Kepala Akademik',
                'email' => 'supervisor@example.com',
                'role' => 'supervisor',
                'subjects' => null,
            ],
        ];

        foreach ($users as $u) {
            User::firstOrCreate(
                ['username' => $u['username']],
                [
                    'full_name' => $u['full_name'],
                    'email' => $u['email'],
                    'role' => $u['role'],
                    'subjects' => $u['subjects'],
                    'email_verified_at' => now(),
                    'password' => Hash::make('password'),
                ]
            );
        }

        $this->call([
            MasterPriorityOneSeeder::class,
            MasterPriorityTwoSeeder::class,
            TeacherAssignmentSeeder::class,
            AcademicTransactionSeeder::class,
        ]);
    }
}
