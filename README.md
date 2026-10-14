# k6r8.space — portfolio na Cloudflare

Frontend zachowany z istniejącego projektu. Wariant Cloudflare wykorzystuje Pages Functions oraz Workers KV do trwałego przechowywania listy projektów i przesłanych obrazów — bez SQL, D1 i R2.

Wdrożenie i konfiguracja: `CLOUDFLARE.md`.

`server.js` nadal służy do lokalnego uruchamiania (`npm start`). Cloudflare Pages obsługuje produkcyjne API przez `functions/`, a nie uruchamianie Expressa z `server.js`.

Nie commituj `.env` ani sekretów. Konfiguruj `ADMIN_PASSWORD` i `SESSION_SECRET` jako Secrets w Cloudflare Pages.
