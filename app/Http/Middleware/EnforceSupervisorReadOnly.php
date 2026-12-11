<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnforceSupervisorReadOnly
{
    /**
     * Restrict supervisor role to read-only (GET/HEAD/OPTIONS) requests, except logout.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (
            $user &&
            $user->role === 'supervisor' &&
            ! in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true) &&
            ! $request->routeIs('logout')
        ) {
            abort(403, 'Akun Supervisor hanya memiliki akses View-Only dan tidak dapat mengubah data.');
        }

        return $next($request);
    }
}
