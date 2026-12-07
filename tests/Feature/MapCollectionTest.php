<?php

use App\Models\User;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

function mapPlacePayload(array $overrides = []): array
{
    return array_replace([
        'id' => (string) Str::uuid(), 'name' => 'Mój zakątek', 'description' => 'Spacer po pracy',
        'category' => 'Natura', 'position' => [52.23, 21.01], 'photos' => [],
    ], $overrides);
}

test('map endpoints require authentication', function () {
    $this->getJson('/pinezka/collection')->assertUnauthorized();
    $this->postJson('/pinezka/places', mapPlacePayload())->assertUnauthorized();
    $this->postJson('/pinezka/trails', [])->assertUnauthorized();
});

test('users can create read update and delete their places', function () {
    $this->actingAs(User::factory()->create());
    $payload = mapPlacePayload();
    $this->postJson('/pinezka/places', $payload)->assertOk()->assertJsonPath('places.0.name', 'Mój zakątek');
    $this->getJson('/pinezka/collection')->assertOk()->assertJsonCount(1, 'places');
    $payload['name'] = 'Nowa nazwa';
    $this->putJson('/pinezka/places/'.$payload['id'], $payload)->assertOk()->assertJsonPath('places.0.name', 'Nowa nazwa');
    $this->deleteJson('/pinezka/places/'.$payload['id'])->assertOk()->assertJsonCount(0, 'places');
    $this->assertDatabaseCount('places', 0);
});

test('private photos are protected and retained when editing a place', function () {
    Storage::fake('local');
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $image = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    $payload = mapPlacePayload(['photos' => [$image]]);
    $response = $this->actingAs($owner)->postJson('/pinezka/places', $payload)->assertOk();
    $photo = $response->json('places.0.photos.0');
    $this->get($photo)->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff');
    expect(Storage::disk('local')->allFiles())->toHaveCount(1);
    $this->actingAs($other)->getJson('/pinezka/collection')->assertJsonCount(0, 'places');
    $this->getJson($photo)->assertNotFound();
    $this->putJson('/pinezka/places/'.$payload['id'], $payload)->assertNotFound();
    $this->deleteJson('/pinezka/places/'.$payload['id'])->assertNotFound();
    $payload['photos'] = [$photo];
    $this->actingAs($owner)->putJson('/pinezka/places/'.$payload['id'], $payload)->assertOk()->assertJsonPath('places.0.photos.0', $photo);
    expect(Storage::disk('local')->allFiles())->toHaveCount(1);
    $this->deleteJson('/pinezka/places/'.$payload['id'])->assertOk();
    expect(Storage::disk('local')->allFiles())->toBeEmpty();
    $this->getJson($photo)->assertNotFound();
});

test('invalid coordinates names and photo content are rejected', function () {
    Storage::fake('local');
    $this->actingAs(User::factory()->create());
    $this->postJson('/pinezka/places', mapPlacePayload(['position' => [91, 181]]))->assertUnprocessable()->assertJsonValidationErrors(['position.0', 'position.1']);
    $this->postJson('/pinezka/places', mapPlacePayload(['name' => '   ']))->assertUnprocessable();
    $this->postJson('/pinezka/places', mapPlacePayload(['photos' => ['data:image/jpeg;base64,'.base64_encode('<script>bad</script>')]]))->assertUnprocessable();
    $this->postJson('/pinezka/places', mapPlacePayload(['photos' => ['/pinezka/places/other/photos/0']]))->assertUnprocessable();
    expect(Storage::disk('local')->allFiles())->toBeEmpty();
    $this->assertDatabaseCount('places', 0);
});

test('users can manage routes without accessing another users routes', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $route = ['id' => (string) Str::uuid(), 'name' => 'Spacer', 'description' => '', 'points' => [[52.2, 21.0], [52.3, 21.1]]];
    $this->actingAs($owner)->postJson('/pinezka/trails', $route)->assertOk()->assertJsonCount(1, 'trails');
    $this->postJson('/pinezka/trails', array_replace($route, ['id' => (string) Str::uuid(), 'points' => [[52.2, 21.0]]]))->assertUnprocessable();
    $this->actingAs($other)->getJson('/pinezka/collection')->assertJsonCount(0, 'trails');
    $this->putJson('/pinezka/trails/'.$route['id'], $route)->assertNotFound();
    $this->deleteJson('/pinezka/trails/'.$route['id'])->assertNotFound();
    $route['name'] = 'Dłuższy spacer';
    $this->actingAs($owner)->putJson('/pinezka/trails/'.$route['id'], $route)->assertOk()->assertJsonPath('trails.0.name', 'Dłuższy spacer');
    $this->deleteJson('/pinezka/trails/'.$route['id'])->assertOk()->assertJsonCount(0, 'trails');
});
