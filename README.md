# Pinezka

Aplikacja do zapisywania miejsc i tras. Projekt wykorzystuje istniejący Laravel 12, React, TypeScript i Inertia. Interaktywna mapa korzysta z Leaflet i danych OpenStreetMap.

## Podgląd samego frontendu

```sh
npm install
npm run dev:frontend
```

Otwórz adres wypisany przez Vite z końcówką `/preview.html`. Ten podgląd nie wymaga PHP, konta ani bazy danych. Nie jest częścią routingu produkcyjnego Laravel.

## Aplikacja Laravel

Wymagane PHP zgodne z composer.lock, Composer oraz Node.js.

```sh
composer install
npm install
```

Skopiuj `.env.example` do `.env`, ustaw połączenie z własną bazą MySQL i uruchom:

```sh
php artisan key:generate
php artisan migrate
npm run build
php artisan serve
```

Po rejestracji lub logowaniu otwórz `/dashboard`. Do bieżącej pracy z odświeżaniem zmian zamiast budowania uruchom `npm run dev` w drugim terminalu.

## Funkcje aplikacji

- Strona startowa oraz polskie ekrany logowania, rejestracji, odzyskiwania hasła i potwierdzania adresu e-mail.
- Menu konta na telefonie z ustawieniami profilu i wylogowaniem.
- Mapa z pinezkami, przybliżaniem i lokalizacją za zgodą użytkownika.
- Wyszukiwanie miejscowości, adresów i miejsc na mapie; przenoszenie mapy do wyniku oraz zapis wyniku jako pinezki z wypełnioną nazwą.
- Tworzenie, edycja i usuwanie miejsc; wyszukiwanie i filtrowanie kategorii.
- Do 4 zdjęć JPG, PNG lub WebP na miejsce; zdjęcia pomniejszane przed zapisem.
- Tworzenie, edycja i usuwanie tras; przesuwanie pinezek oraz zmiana kolejności punktów.
- Dashboard zapisuje miejsca i trasy przez Laravel w bazie danych konta użytkownika.
- Zdjęcia trafiają do prywatnego magazynu plików i są odczytywane po sprawdzeniu właściciela.
- Obsługa błędów odczytu, zapisu i wygasłej sesji oraz układ mobilny.
- Wyszukiwanie znajomych po nazwie bez ujawniania adresów e-mail; zaproszenia, akceptowanie, odrzucanie i anulowanie.
- Udostępnianie miejsc ze zdjęciami i tras wybranym, zaakceptowanym znajomym oraz cofanie dostępu.
- Zakładka Udostępnione pokazuje otrzymane miejsca i trasy na mapie, z nazwą właściciela, tylko do odczytu.

Trasy łączą punkty prostymi odcinkami. Nie wyznaczają przebiegu po drogach.

Domyślny język aplikacji to polski (`APP_LOCALE=pl`). Pliki tłumaczeń zawierają komunikaty logowania i podstawowej walidacji formularzy konta. W konfiguracji deweloperskiej `MAIL_MAILER=log` zapisuje wiadomości do logu zamiast wysyłać je na pocztę. Rzeczywista wysyłka linków wymaga konfiguracji poczty w prywatnym `.env`.

Dashboard `/dashboard` wymaga zalogowania i nie pobiera danych z localStorage. Nowe konto rozpoczyna pracę z pustą mapą. Właściciel może zmieniać swoje miejsca i trasy; zaakceptowany znajomy otrzymuje dostęp do odczytu tylko wskazanych mu elementów. Sesję i ochronę CSRF zapewnia Laravel. Zapis zmienia pojedynczy rekord, a nie całą kolekcję. Dane zapisane wcześniej w demonstracji przeglądarkowej nie są automatycznie importowane.

Osobny podgląd `/preview.html` nadal używa wyłącznie localStorage i przykładowych danych. Nie jest połączony z kontami. Czyszczenie danych przeglądarki usuwa zapis tego podglądu.

Zdjęcia przechowywane są w `storage/app/private/places`, a baza zawiera ścieżki. Serwer sprawdza rzeczywisty format JPG, PNG lub WebP, maksymalnie 4 zdjęcia po 2 MB i 4096 px po przetworzeniu przez frontend. Formularz przyjmuje pliki do 8 MB i pomniejsza je do 1200 px. Przy wdrożeniu należy ustawić limit żądań serwera i PHP `post_max_size` na co najmniej 16 MB dla pełnego zestawu zdjęć kodowanych jako JSON.

Schemat migracji przygotowano pod MySQL. Automatyczne testy używają osobnej bazy SQLite w pamięci. Lokalny podgląd w tym środowisku również korzysta z SQLite: próba połączenia z lokalnym MySQL zakończyła się błędem nieobsługiwanego przez sterownik PHP mechanizmu `auth_gssapi_client`. Aby uruchomić MySQL, ustaw w prywatnym `.env` dane dedykowanego użytkownika aplikacji z mechanizmem logowania obsługiwanym przez sterownik PHP, a następnie wykonaj migracje. `.env.example` zachowuje konfigurację MySQL; lokalny `.env` i baza SQLite nie trafiają do Git.

Znajomość wymaga akceptacji odbiorcy zaproszenia. Usunięcie znajomego usuwa wszystkie wzajemne udostępnienia, które nie wracają po ponownym dodaniu. Odbiorcy nie mogą edytować, usuwać ani przekazywać dalej cudzych rekordów. Zdjęcia przy każdym odczycie wymagają aktualnego udostępnienia i zaakceptowanej znajomości; odpowiedzi mają nagłówek `Cache-Control: private, no-store`. Cofnięcie dostępu uniemożliwia kolejne odczyty z serwera, ale nie usuwa już pobranych przez odbiorcę plików. Listy znajomych i udostępnień można odświeżyć przyciskiem; nie ma powiadomień w czasie rzeczywistym.

Trasy można tworzyć, edytować i usuwać w interfejsie. W edytorze można przesuwać numerowane pinezki na mapie, dodawać i usuwać punkty oraz zmieniać ich kolejność strzałkami. Formularz pozwala zmienić nazwę i opis. Anulowanie porzuca szkic, a zapis aktualizuje istniejącą trasę z zachowaniem jej udostępnień. Trasa wymaga od 2 do 500 punktów.

Mapa wymaga internetu. Publiczne kafelki OpenStreetMap służą tutaj do lekkiego podglądu deweloperskiego. Przed publikacją należy dobrać dostawcę i sprawdzić warunki oraz limity: https://operations.osmfoundation.org/policies/tiles/ . Oznaczenie źródła mapy jest widoczne na mapie.

## Wyszukiwanie lokalizacji

W pełnej aplikacji Laravel wyszukiwanie działa przez endpoint `POST /pinezka/geocode` dostępny po zalogowaniu. Osobny podgląd frontendu bez backendu nie udostępnia tej funkcji. Zapytania trafiają do usługi Nominatim dopiero po wysłaniu formularza; aplikacja nie uruchamia autouzupełniania podczas pisania. Do dostawcy wysyłany jest tekst wyszukiwania, bez danych konta użytkownika.

Wyniki są przechowywane w pamięci podręcznej przez 24 godziny. Wspólna blokada zapewnia jedno aktywne zapytanie do dostawcy, a ogranicznik pozwala rozpocząć kolejne najwcześniej po 2 sekundach. Wszystkie instancje aplikacji muszą korzystać z jednego współdzielonego magazynu cache, np. bazy danych lub Redis. Publiczna usługa służy do lekkiego użycia; przed udostępnieniem aplikacji większej liczbie osób należy dobrać odpowiedniego dostawcę.

Konfiguracja w prywatnym `.env`: `GEOCODER_ENABLED`, `GEOCODER_URL` oraz `GEOCODER_USER_AGENT`. Adres serwera zgodnego z API Nominatim można zmienić lub wyłączyć wyszukiwanie bez zmian w kodzie; po zmianie konfiguracji z pamięcią podręczną uruchom `php artisan config:clear`. Dla własnego wdrożenia ustaw identyfikator aplikacji z właściwym adresem kontaktowym. Źródło wyników jest oznaczone w interfejsie.

Dokumentacja: [zasady usługi Nominatim](https://operations.osmfoundation.org/policies/nominatim/) i [API wyszukiwania](https://nominatim.org/release-docs/latest/api/Search/).

## Sprawdzanie

```sh
npm run typecheck
npm run build
npm run build:frontend
php artisan test
```

Mapa jest ładowana dynamicznie, aby Leaflet nie uruchamiał się po stronie serwera podczas renderowania SSR.
