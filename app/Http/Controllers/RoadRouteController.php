<?php

namespace App\Http\Controllers;

use App\Services\RoadRouter;
use Illuminate\Http\Request;

class RoadRouteController extends Controller
{
    public function __invoke(Request $request, RoadRouter $router)
    {
        $data = $request->validate([
            'points' => ['required', 'array', 'list', 'min:2', 'max:25'],
            'points.*' => ['required', 'array', 'list', 'size:2'],
            'points.*.0' => ['required', 'numeric', 'between:-90,90'],
            'points.*.1' => ['required', 'numeric', 'between:-180,180'],
        ]);
        return response()->json($router->calculate($data['points']))->header('Cache-Control', 'private, no-store');
    }
}
