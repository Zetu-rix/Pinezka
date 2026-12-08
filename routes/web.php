<?php

use App\Http\Controllers\FriendshipController;
use App\Http\Controllers\GeocodeController;
use App\Http\Controllers\MapCollectionController;
use App\Http\Controllers\MapShareController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth'])->group(function () {
    Route::prefix('pinezka')->group(function () {
        Route::post('road-route', \App\Http\Controllers\RoadRouteController::class)->middleware('throttle:30,1');
        Route::post('geocode', GeocodeController::class)->middleware('throttle:30,1');
        Route::get('friends', [FriendshipController::class, 'index']);
        Route::get('users', [FriendshipController::class, 'search'])->middleware('throttle:60,1');
        Route::post('friends', [FriendshipController::class, 'store'])->middleware('throttle:30,1');
        Route::post('friends/{id}/accept', [FriendshipController::class, 'accept']);
        Route::delete('friends/{id}', [FriendshipController::class, 'destroy']);
        Route::post('{kind}/{id}/shares', [MapShareController::class, 'store'])->whereIn('kind', ['places', 'trails']);
        Route::delete('{kind}/{id}/shares/{userId}', [MapShareController::class, 'destroy'])->whereIn('kind', ['places', 'trails']);
    });
    Route::prefix('pinezka')->controller(MapCollectionController::class)->group(function () {
        Route::get('collection', 'index');
        Route::post('places', 'storePlace')->middleware('throttle:60,1');
        Route::put('places/{id}', 'updatePlace')->middleware('throttle:60,1');
        Route::delete('places/{id}', 'deletePlace');
        Route::get('places/{id}/photos/{index}', 'photo')->whereNumber('index');
        Route::post('trails', 'storeTrail')->middleware('throttle:60,1');
        Route::put('trails/{id}', 'updateTrail')->middleware('throttle:60,1');
        Route::delete('trails/{id}', 'deleteTrail');
    });
    Route::get('dashboard', function () {
        return Inertia::render('dashboard');
    })->name('dashboard');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
