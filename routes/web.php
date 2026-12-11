<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\Academic\AssessmentSessionController;
use App\Http\Controllers\Academic\GradeAuditLogController;
use App\Http\Controllers\Academic\GradeListController;
use App\Http\Controllers\Academic\StudentBehaviorNoteController;
use App\Http\Controllers\Academic\StudentGradeController;
use App\Http\Controllers\Academic\StudentTpPointController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\Master\AcademicYearController;
use App\Http\Controllers\Master\AssessmentCategoryController;
use App\Http\Controllers\Master\ClassroomController;
use App\Http\Controllers\Master\LearningObjectiveController;
use App\Http\Controllers\Master\StudentController;
use App\Http\Controllers\Master\SubjectController;
use App\Http\Controllers\Master\TeacherController;
use App\Http\Controllers\Master\UserController;

Route::get('/', function () {
    return redirect('/login');
});

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLoginForm'])->name('login');
    Route::post('/login', [AuthController::class, 'login']);
});

Route::middleware(['auth', 'supervisor.readonly'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    Route::prefix('master')->name('master.')->middleware('role:admin,supervisor')->group(function () {
        Route::resource('academic-years', AcademicYearController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::resource('subjects', SubjectController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::resource('students', StudentController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::post('students/bulk-import', [StudentController::class, 'bulkImport'])
            ->name('students.bulk-import');
        Route::resource('teachers', TeacherController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::put('teachers/{teacher}/assignments', [TeacherController::class, 'syncAssignments'])
            ->name('teachers.assignments.sync');

        Route::resource('classrooms', ClassroomController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::post('classrooms/copy', [ClassroomController::class, 'copyFromYear'])
            ->name('classrooms.copy');
        Route::put('classrooms/{classroom}/students', [ClassroomController::class, 'syncStudents'])
            ->name('classrooms.students.sync');

        Route::resource('learning-objectives', LearningObjectiveController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::resource('assessment-categories', AssessmentCategoryController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::resource('users', UserController::class)
            ->only(['index', 'store', 'update', 'destroy']);
    });

    Route::prefix('academic')->name('academic.')->group(function () {
        Route::resource('sessions', AssessmentSessionController::class)
            ->only(['index', 'store', 'update', 'destroy']);
        Route::post('sessions/{session}/components', [AssessmentSessionController::class, 'storeComponent'])
            ->name('sessions.components.store');
        Route::put('components/{component}', [AssessmentSessionController::class, 'updateComponent'])
            ->name('components.update');
        Route::delete('components/{component}', [AssessmentSessionController::class, 'destroyComponent'])
            ->name('components.destroy');

        Route::get('grade-list', [GradeListController::class, 'index'])
            ->name('grade-list.index');

        Route::get('grades', [StudentGradeController::class, 'index'])
            ->name('grades.index');
        Route::post('grades', [StudentGradeController::class, 'store'])
            ->name('grades.store');
        Route::post('grades/bulk-upsert', [StudentGradeController::class, 'bulkUpsert'])
            ->name('grades.bulk-upsert');
        Route::post('grades/quick-session', [StudentGradeController::class, 'storeQuickSession'])
            ->name('grades.quick-session');
        Route::post('grades/{session}/quick-component', [StudentGradeController::class, 'storeQuickComponent'])
            ->name('grades.quick-component');
        Route::delete('grades/{session}/quick-component/{component}', [StudentGradeController::class, 'destroyQuickComponent'])
            ->name('grades.quick-component.destroy');
        Route::delete('grades/{studentGrade}', [StudentGradeController::class, 'destroy'])
            ->name('grades.destroy');

        Route::resource('tp-points', StudentTpPointController::class)
            ->only(['index', 'store', 'update', 'destroy']);

        Route::resource('behavior-notes', StudentBehaviorNoteController::class)
            ->only(['index', 'store', 'update', 'destroy']);

        Route::get('audit-logs', [GradeAuditLogController::class, 'index'])
            ->name('audit-logs.index')
            ->middleware('role:admin,supervisor');
    });
});
