<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('assessment_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('classroom_id')->constrained('classrooms')->cascadeOnDelete();
            $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
            $table->foreignId('assessment_category_id')->constrained('assessment_categories')->cascadeOnDelete();
            $table->foreignId('learning_objective_id')->nullable()->constrained('learning_objectives')->nullOnDelete();
            $table->foreignId('teacher_id')->nullable()->constrained('teachers')->nullOnDelete();
            $table->string('custom_teacher_name', 150)->nullable();
            $table->enum('assessment_type', ['Tugas', 'Ulangan Harian', 'Praktik', 'PTS', 'PAS', 'Observasi Perilaku']);
            $table->date('assessed_at');
            $table->string('topic', 255)->nullable();
            $table->decimal('score_max', 6, 2)->default(100.00);
            $table->decimal('kkm', 5, 2)->default(78.00);
            $table->decimal('session_weight', 5, 2)->default(1.00);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assessment_sessions');
    }
};
