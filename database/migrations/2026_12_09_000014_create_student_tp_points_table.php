<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_tp_points', function (Blueprint $table) {
            $table->id();
            $table->foreignId('classroom_id')->constrained('classrooms')->cascadeOnDelete();
            $table->foreignId('learning_objective_id')->constrained('learning_objectives')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->foreignId('assessment_session_id')->nullable()->constrained('assessment_sessions')->nullOnDelete();
            $table->decimal('points', 6, 2);
            $table->string('reason', 255)->nullable();
            $table->date('awarded_at');
            $table->string('recorded_by', 10)->nullable();
            $table->foreign('recorded_by')->references('id')->on('users')->nullOnDelete();
            $table->timestamps();

            $table->index(['classroom_id', 'learning_objective_id', 'student_id'], 'student_tp_points_classroom_tp_student_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_tp_points');
    }
};
