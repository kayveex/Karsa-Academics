<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('assessment_categories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('subject_id')->constrained('subjects')->cascadeOnDelete();
            $table->foreignId('academic_year_id')->constrained('academic_years')->cascadeOnDelete();
            $table->enum('code', ['KOGNITIF', 'CATATAN']);
            $table->string('name', 100);
            $table->enum('input_type', ['numeric', 'note_only']);
            $table->decimal('rapor_weight', 5, 2);
            $table->timestamps();

            $table->unique(['subject_id', 'academic_year_id', 'code'], 'assessment_categories_subject_year_code_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('assessment_categories');
    }
};
