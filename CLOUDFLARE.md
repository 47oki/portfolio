# k6r8.space — Cloudflare Pages + Workers KV (bez SQL i R2)

Wariant bez bazy SQL i bez R2. Frontend z katalogu `public/` zachowuje obecny wygląd. Cloudflare Pages Functions obsługują API, a jeden namespace Workers KV przechowuje projektową tablicę JSON, pliki przesłanych obrazów oraz dane niezależne od systemu plików wdrożenia. `server.js` pozostaje do lokalnego uruchamiania; Cloudflare Pages go nie uruchamia.

## 1. Typ wdrożenia

W Cloudflare Dashboard → **Workers & Pages** sprawdź obecny projekt. Instrukcja dotyczy **Pages**. Jeśli k6r8.space jest przypięte do projektu Pages, zachowaj przypisanie domeny i nie zmieniaj DNS. Jeśli obecny projekt jest typem Worker, nie kopiuj konfiguracji Pages bez sprawdzenia — trzeba wtedy dopasować entry point istniejącego Workera.

## 2. Konfiguracja Pages

W Pages → **Settings / Builds & deployments** ustaw katalog główny `/`, pustą komendę build i katalog wyjściowy `public`. Nie ustawiaj `npm start` jako komendy build. Katalog `functions/` musi być na poziomie głównym repozytorium, obok `public/`.

## 3. Utwórz namespace KV — bez SQL

1. Cloudflare Dashboard → **Storage & databases → Workers KV** (nazwa sekcji może się różnić) → **Create namespace**.
2. Nazwij namespace `k6r8-portfolio-store`.
3. W projekcie Pages otwórz **Settings → Functions → KV namespace bindings**.
4. Dodaj binding:
   - Variable name: `K6R8_STORE`
   - KV namespace: `k6r8-portfolio-store`
5. Zrób to dla środowiska **Production** (oraz Preview, jeśli używasz podglądów).

Nie tworzysz tabel, nie otwierasz konsoli SQL i nie potrzebujesz pliku migracji. Przy pierwszym odczycie aplikacja zapisze do KV dwa początkowe projekty z przesłanego `data/projects.json`. Gdy dane są już w KV, kolejne wdrożenia nie nadpisują projektu.

## 4. Sekrety administratora

Pages → **Settings → Variables and Secrets** dla Production dodaj:

- `ADMIN_PASSWORD` — nowe, unikalne hasło administratora jako Secret.
- `SESSION_SECRET` — losowy sekret o długości co najmniej 32 znaków jako Secret.

Wygeneruj sekret lokalnie w PowerShell:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Ustaw hasło osobno w Cloudflare. Nie wpisuj prawdziwych wartości do repozytorium ani do `.env.example`.

## 5. Obrazy i trwałość

Obrazy przesłane w panelu przechowywane są w tym samym KV, pod osobnymi kluczami `upload:<nazwa>`, z limitem pliku 5 MB. Dzięki temu nie jest wymagany osobny bucket R2. Nie używaj KV do dużej biblioteki zdjęć lub plików wideo. Workers KV ma limity planu Free i jest magazynem o eventual consistency: po zapisie w niektórych lokalizacjach aktualizacja może pojawić się z opóźnieniem. To wystarcza do małego portfolio z rzadkimi zmianami, ale nie jest idealne do częstych, równoczesnych edycji.

## 6. Wdrożenie

Dodaj nowe pliki `functions/`, `public/_routes.json` oraz dokumentację i wypchnij commit do gałęzi produkcyjnej GitHuba. Pages wdroży funkcje automatycznie. Zachowaj `data/projects.json` jako źródło początkowych danych; już zapisane dane w KV nie są nadpisywane przez ponowny deployment.

Przed `git add` wykonaj `git status --short`. Nie commituj `.env`, tokenów ani haseł. Jeśli `.env` był wcześniej opublikowany, zmień wszystkie zawarte w nim sekrety.

## 7. Test po deployu

1. `https://k6r8.space/api/health` — oczekiwane `200`, `storageConfigured: true`, `storage: "Cloudflare Workers KV"`.
2. `https://k6r8.space/api/projects` — JSON z publicznymi projektami.
3. `https://k6r8.space/admin` — istniejący formularz logowania.
4. Zaloguj się hasłem ustawionym jako `ADMIN_PASSWORD`.
5. Dodaj testowy projekt i sprawdź go na liście oraz stronie głównej (jeśli jest opublikowany).
6. Odśwież panel i potwierdź, że wpis istnieje.
7. Wykonaj ponowny deployment i potwierdź, że wpis nadal jest zapisany.

Jeśli API zwraca 503, sprawdź binding `K6R8_STORE` i sekrety w ustawieniach produkcyjnych oraz **Pages → Functions → Logs**.
