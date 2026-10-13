# k6r8.space — portfolio + panel

Gotowy projekt strony portfolio z responsywnym interfejsem i prywatnym panelem administracyjnym. Branding marki jest zapisany małymi literami: `k6r8`.

## Co zawiera

- responsywną stronę główną z sekcjami: hero, projekty, o mnie i kontakt;
- animacje, filtrowanie kategorii i widok szczegółów projektu;
- kontakty: `kontakt@k6r8.space`, Discord `k6r8`, Instagram `@h5u8w`;
- panel pod `/admin` z logowaniem;
- tworzenie, edycję, publikację, ukrywanie, wyróżnianie i usuwanie projektów;
- przesyłanie obrazów projektu (JPG, PNG, WEBP, GIF, do 5 MB);
- zapisywanie projektów w `data/projects.json`, a obrazów w `data/uploads/`;
- ograniczenie prób logowania, podpisane ciasteczko sesyjne, walidację linków i ochronę panelu po stronie serwera.

W pierwszym uruchomieniu tworzone są trzy początkowe wpisy: `browsy`, `luckshøp` i `swiebodzin bot`. Opisują projekty jako będące w budowie. Możesz je zmienić lub usunąć w panelu.

## Uruchomienie na Windows

Wymagany jest Node.js 20 lub nowszy.

1. Rozpakuj ZIP do zwykłego folderu, np. `C:\\k6r8-space`.
2. Otwórz ten folder w terminalu.
3. Zainstaluj zależności:

   ```powershell
   npm install
   ```

4. Skopiuj plik `.env.example` jako `.env` i ustaw własne hasło administratora oraz tajny sekret. Możesz użyć:

   ```powershell
   Copy-Item .env.example .env
   ```

   Następnie otwórz `.env` i zmień `ADMIN_PASSWORD`. `SESSION_SECRET` musi mieć co najmniej 32 znaki i powinien być losowy. Nie udostępniaj pliku `.env` ani nie wrzucaj go do repozytorium.

5. Uruchom serwer:

   ```powershell
   npm start
   ```

6. Otwórz `http://localhost:3000` — portfolio. Panel znajduje się pod `http://localhost:3000/admin`.

## Publikacja pod k6r8.space

To aplikacja Node.js, a nie paczka czystych plików HTML. Potrzebujesz hostingu, który obsługuje Node.js i pozwala zachować pliki na dysku. Zwykły hosting WWW nie zawsze obsługuje aplikacje Node, więc sprawdź swój konkretny pakiet home.pl przed wdrożeniem. Jeśli nie obsługuje Node.js, potrzebny będzie hosting aplikacji/VPS, a domenę należy skierować na niego zgodnie z instrukcjami dostawcy.

Na serwerze produkcyjnym:

- ustaw `NODE_ENV=production`, własne `ADMIN_PASSWORD` i własny `SESSION_SECRET` o długości min. 32 znaków;
- użyj HTTPS, bo w trybie produkcyjnym ciasteczko sesyjne ma flagę `Secure`;
- zapewnij trwały zapis dla folderu `data/` (można ustawić `DATA_DIR` na trwały katalog poza folderem aplikacji);
- rób kopię zapasową `data/projects.json` i `data/uploads/`;
- uruchamiaj aplikację za pomocą procesu, który automatycznie podnosi ją ponownie po restarcie hosta.

Nie wpisuj prawdziwego hasła do `.env.example`. Używaj `.env` lub zmiennych środowiskowych ustawionych na hostingu.

## Dane kontaktowe

Adres `kontakt@k6r8.space` w projekcie jest adresem prezentowanym na stronie. Aby odbierać wiadomości, trzeba osobno uruchomić skrzynkę pocztową dla domeny w usłudze obsługującej pocztę. Sam zakup domeny nie tworzy skrzynki automatycznie.
