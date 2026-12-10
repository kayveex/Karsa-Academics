<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('learning_objectives', function (Blueprint $table) {
            $table->enum('semester', ['ganjil', 'genap'])->default('ganjil')->after('grade_level');
        });
    }

    public function down(): void
    {
        Schema::table('learning_objectives', function (Blueprint $table) {
            $table->dropColumn('semester');
        });
    }
};
