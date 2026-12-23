# Balloon World

Interaktywne zaproszenie 3D z biletami na World Balloon Festival w Gdańsku.

## Jak przygotować prezent

1. W Cloudflare wybierz nazwę projektu Pages, np. `moj-prezent`. Adres strony to wtedy zwykle `https://moj-prezent.pages.dev`.
2. Skopiuj `scripts/tickets.example.json` jako `private/tickets/tickets.json`, wpisz rodzaj biletu (`normalny` albo `ulgowy`) i datę urodzenia oraz dodaj obok pliki PDF.
3. Uruchom `npm run gift -- https://moj-prezent.pages.dev`.
4. Wgraj folder `dist` do projektu Cloudflare Pages.
5. Otwórz na telefonie link z `private/prezent/link.txt` i pobierz wszystkie bilety (jeden wspólny PDF) oraz każdy pojedynczy.
6. Wydrukuj `private/prezent/kartka.html` albo wyślij link.

Jeśli Cloudflare przydzieli inny adres, powtórz kroki 3 i 4 z właściwym adresem.

Foldery `private/` i `public/tickets/` nie trafiają do repozytorium. Bilety i daty urodzenia są na stronie zaszyfrowane, a klucz znajduje się tylko w linku i kodzie QR. Kto ma pełny link, może odczytać bilety. Nie usuwaj `private/gift-key.txt`, bo nowy klucz unieważni wydrukowane kody.
