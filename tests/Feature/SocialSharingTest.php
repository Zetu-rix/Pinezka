<?php

use App\Models\User;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

function befriend($test, User $first, User $second): int
{
    $result = $test->actingAs($first)->postJson('/pinezka/friends', ['user_id' => $second->id])->assertOk();
    $id = $result->json('friends.0.id');
    $test->actingAs($second)->postJson('/pinezka/friends/'.$id.'/accept')->assertOk();

    return $id;
}

test('friend requests require recipient consent and protect participants', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();
    $stranger = User::factory()->create();
    $this->getJson('/pinezka/friends')->assertUnauthorized();
    $result = $this->actingAs($first)->postJson('/pinezka/friends', ['user_id' => $second->id])->assertOk()->assertJsonPath('friends.0.status', 'outgoing');
    $id = $result->json('friends.0.id');
    $this->postJson('/pinezka/friends/'.$id.'/accept')->assertForbidden();
    $this->postJson('/pinezka/friends', ['user_id' => $first->id])->assertUnprocessable();
    $this->postJson('/pinezka/friends', ['user_id' => $second->id])->assertUnprocessable();
    $this->actingAs($stranger)->postJson('/pinezka/friends/'.$id.'/accept')->assertNotFound();
    $this->deleteJson('/pinezka/friends/'.$id)->assertNotFound();
    $this->actingAs($second)->getJson('/pinezka/friends')->assertJsonPath('friends.0.status', 'incoming');
    $this->postJson('/pinezka/friends/'.$id.'/accept')->assertOk()->assertJsonPath('friends.0.status', 'accepted');
    $this->actingAs($first)->getJson('/pinezka/friends')->assertJsonPath('friends.0.status', 'accepted');
    $this->assertDatabaseCount('friendships', 1);
});

test('search returns profile names without exposing private contact data', function () {
    $first = User::factory()->create(['name' => 'Alicja Testowa']);
    $second = User::factory()->create(['name' => 'Alicja Koleżanka']);
    $this->actingAs($first)->getJson('/pinezka/users?q=Alicja')->assertOk()->assertJsonCount(1, 'users')->assertJsonPath('users.0.id', $second->id)->assertJsonMissingPath('users.0.email');
    $this->getJson('/pinezka/users?q=A')->assertUnprocessable();
    $this->getJson('/pinezka/users?q=%25%25')->assertOk()->assertJsonCount(0, 'users');
});

test('place sharing grants read-only access including private photos and can be revoked', function () {
    Storage::fake('local');
    $owner = User::factory()->create();
    $friend = User::factory()->create();
    $stranger = User::factory()->create();
    befriend($this, $owner, $friend);
    $payload = mapPlacePayload(['photos' => ['data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=']]);
    $photo = $this->actingAs($owner)->postJson('/pinezka/places', $payload)->assertOk()->json('places.0.photos.0');
    $this->actingAs($friend)->getJson('/pinezka/collection')->assertJsonCount(0, 'sharedPlaces');
    $this->getJson($photo)->assertNotFound();
    $this->actingAs($owner)->postJson('/pinezka/places/'.$payload['id'].'/shares', ['user_id' => $friend->id])->assertOk()->assertJsonPath('places.0.sharedWith.0.id', $friend->id);
    $this->actingAs($friend)->getJson('/pinezka/collection')->assertJsonCount(1, 'sharedPlaces')->assertJsonCount(0, 'places')->assertJsonPath('sharedPlaces.0.owner.id', $owner->id)->assertJsonCount(0, 'sharedPlaces.0.sharedWith');
    $this->get($photo)->assertOk()->assertHeader('Cache-Control', 'no-store, private');
    $this->putJson('/pinezka/places/'.$payload['id'], $payload)->assertNotFound();
    $this->deleteJson('/pinezka/places/'.$payload['id'])->assertNotFound();
    $this->postJson('/pinezka/places/'.$payload['id'].'/shares', ['user_id' => $stranger->id])->assertNotFound();
    $this->deleteJson('/pinezka/places/'.$payload['id'].'/shares/'.$friend->id)->assertNotFound();
    $this->actingAs($stranger)->getJson($photo)->assertNotFound();
    $this->getJson('/pinezka/collection')->assertJsonCount(0, 'sharedPlaces');
    $this->actingAs($owner)->deleteJson('/pinezka/places/'.$payload['id'].'/shares/'.$friend->id)->assertOk();
    $this->actingAs($friend)->getJson($photo)->assertNotFound();
    $this->getJson('/pinezka/collection')->assertJsonCount(0, 'sharedPlaces');
});

test('pending requests do not permit sharing and recipients cannot modify shared trails', function () {
    $owner = User::factory()->create();
    $friend = User::factory()->create();
    $trail = ['id' => (string) Str::uuid(), 'name' => 'Trasa znajomego', 'description' => '', 'points' => [[52, 21], [52.1, 21.1]]];
    $this->actingAs($owner)->postJson('/pinezka/trails', $trail)->assertOk();
    $this->postJson('/pinezka/trails/'.$trail['id'].'/shares', ['user_id' => $friend->id])->assertUnprocessable();
    $requestId = $this->postJson('/pinezka/friends', ['user_id' => $friend->id])->json('friends.0.id');
    $this->postJson('/pinezka/trails/'.$trail['id'].'/shares', ['user_id' => $friend->id])->assertUnprocessable();
    $this->actingAs($friend)->postJson('/pinezka/friends/'.$requestId.'/accept')->assertOk();
    $this->actingAs($owner)->postJson('/pinezka/trails/'.$trail['id'].'/shares', ['user_id' => $friend->id])->assertOk();
    $this->actingAs($friend)->getJson('/pinezka/collection')->assertJsonCount(1, 'sharedTrails');
    $this->putJson('/pinezka/trails/'.$trail['id'], $trail)->assertNotFound();
    $this->deleteJson('/pinezka/trails/'.$trail['id'])->assertNotFound();
    $this->actingAs($owner)->deleteJson('/pinezka/trails/'.$trail['id'].'/shares/'.$friend->id)->assertOk();
    $this->actingAs($friend)->getJson('/pinezka/collection')->assertJsonCount(0, 'sharedTrails');
});

test('removing a friendship revokes both directions and does not restore access after re-adding', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();
    $id = befriend($this, $first, $second);
    foreach ([[$first, $second], [$second, $first]] as [$owner, $recipient]) {
        $place = mapPlacePayload();
        $this->actingAs($owner)->postJson('/pinezka/places', $place)->assertOk();
        $this->postJson('/pinezka/places/'.$place['id'].'/shares', ['user_id' => $recipient->id])->assertOk();
    }
    $this->deleteJson('/pinezka/friends/'.$id)->assertOk();
    $this->assertDatabaseCount('place_shares', 0);
    $this->getJson('/pinezka/collection')->assertJsonCount(0, 'sharedPlaces');
    befriend($this, $first, $second);
    $this->getJson('/pinezka/collection')->assertJsonCount(0, 'sharedPlaces');
    $this->actingAs($first)->getJson('/pinezka/collection')->assertJsonCount(0, 'sharedPlaces');
});

test('pending requests may be declined or cancelled by participants', function () {
    $first = User::factory()->create();
    $second = User::factory()->create();
    $id = $this->actingAs($first)->postJson('/pinezka/friends', ['user_id' => $second->id])->json('friends.0.id');
    $this->actingAs($second)->deleteJson('/pinezka/friends/'.$id)->assertOk();
    $id = $this->actingAs($first)->postJson('/pinezka/friends', ['user_id' => $second->id])->json('friends.0.id');
    $this->deleteJson('/pinezka/friends/'.$id)->assertOk();
    $this->assertDatabaseCount('friendships', 0);
});

test('editing a route updates its points without duplicating it or removing shares', function () {
    $owner = User::factory()->create();
    $friend = User::factory()->create();
    befriend($this, $owner, $friend);
    $trail = ['id' => (string) Str::uuid(), 'name' => 'Pierwsza wersja', 'description' => '', 'points' => [[52, 21], [52.1, 21.1]]];
    $this->actingAs($owner)->postJson('/pinezka/trails', $trail)->assertOk();
    $this->postJson('/pinezka/trails/'.$trail['id'].'/shares', ['user_id' => $friend->id])->assertOk();
    $trail['name'] = 'Zmieniona trasa';
    $trail['description'] = 'Nowa kolejność i dodatkowy punkt';
    $trail['points'] = [[52.1, 21.1], [52.2, 21.2], [52, 21]];
    $this->putJson('/pinezka/trails/'.$trail['id'], $trail)->assertOk()
        ->assertJsonCount(1, 'trails')->assertJsonPath('trails.0.sharedWith.0.id', $friend->id);
    $this->actingAs($friend)->getJson('/pinezka/collection')->assertOk()
        ->assertJsonPath('sharedTrails.0.name', 'Zmieniona trasa')
        ->assertJsonPath('sharedTrails.0.points', $trail['points']);
    $this->assertDatabaseCount('trails', 1);
    $this->assertDatabaseCount('trail_shares', 1);
});
