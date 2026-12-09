<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_behavior_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('assessment_session_id')->constrained('assessment_sessions')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->enum('behavior_tag', ['POSITIF', 'NETRAL', 'PERLU_PEMBINAAN'])->default('NETRAL');
            $table->text('behavior_note');
            $table->string('recorded_by', 10)->nullable();
            $table->foreign('recorded_by')->references('id')->on('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['assessment_session_id', 'student_id'], 'student_behavior_notes_session_student_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('student_behavior_notes');
    }
};
