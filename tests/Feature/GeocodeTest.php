<?php

use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

beforeEach(function () {
    Cache::flush();
    config(['services.geocoder.enabled' => true, 'services.geocoder.url' => 'https://geocoder.example.test']);
    Http::preventStrayRequests();
});

test('location search requires login and a meaningful query', function () {
    Http::fake();
    $this->postJson('/pinezka/geocode', ['q' => 'Warszawa'])->assertUnauthorized();
    $this->actingAs(User::factory()->create())->postJson('/pinezka/geocode', ['q' => 'ab'])->assertUnprocessable();
    $this->postJson('/pinezka/geocode', ['q' => '   '])->assertUnprocessable();
    Http::assertNothingSent();
});

test('location search returns coordinates and caches equivalent queries', function () {
    Http::fake(['geocoder.example.test/*' => Http::response([['lat' => '52.23', 'lon' => '21.01', 'display_name' => 'Warszawa, Polska']])]);
    $this->actingAs(User::factory()->create())->postJson('/pinezka/geocode', ['q' => 'Warszawa'])->assertOk()
        ->assertJsonPath('results.0.name', 'Warszawa, Polska')->assertJsonPath('results.0.position', [52.23, 21.01]);
    $this->postJson('/pinezka/geocode', ['q' => ' WARSZAWA '])->assertOk()->assertJsonCount(1, 'results');
    Http::assertSentCount(1);
    Http::assertSent(fn ($request) => $request->hasHeader('User-Agent', config('services.geocoder.user_agent')) && $request['format'] === 'jsonv2' && $request['limit'] === 5);
});

test('global geocoder cooldown and lock prevent excessive requests', function () {
    Http::fake();
    $this->actingAs(User::factory()->create());
    $lock = Cache::lock('pinezka-geocode-request', 15);
    $lock->get();
    $this->postJson('/pinezka/geocode', ['q' => 'Kraków'])->assertTooManyRequests();
    $lock->release();
    Cache::put('pinezka-geocode-cooldown', true, 2);
    $this->postJson('/pinezka/geocode', ['q' => 'Kraków'])->assertTooManyRequests();
    Http::assertNothingSent();
});

test('geocoder failures return a retryable error without invented results', function () {
    $this->actingAs(User::factory()->create());
    Http::fake(fn () => throw new ConnectionException('timeout'));
    $this->postJson('/pinezka/geocode', ['q' => 'Warszawa'])->assertStatus(503)->assertJsonMissingPath('results');
    Cache::flush();
    Http::fake(['*' => Http::response(['error' => 'Unavailable'], 200)]);
    $this->postJson('/pinezka/geocode', ['q' => 'Warszawa'])->assertStatus(503);
});

test('empty results are cached and invalid provider coordinates are discarded', function () {
    $this->actingAs(User::factory()->create());
    Http::fake(['*' => Http::response([['lat' => '999', 'lon' => '21', 'display_name' => 'Invalid']])]);
    $this->postJson('/pinezka/geocode', ['q' => 'Nieistniejące miejsce'])->assertOk()->assertJsonCount(0, 'results');
    $this->postJson('/pinezka/geocode', ['q' => 'Nieistniejące miejsce'])->assertOk()->assertJsonCount(0, 'results');
    Http::assertSentCount(1);
});

test('geocoding may be disabled without sending external requests', function () {
    config(['services.geocoder.enabled' => false]);
    Http::fake();
    $this->actingAs(User::factory()->create())->postJson('/pinezka/geocode', ['q' => 'Warszawa'])->assertStatus(503);
    Http::assertNothingSent();
});
