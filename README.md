# Balloon World

Interaktywne zaproszenie 3D z biletami na World Balloon Festival w Gdańsku.

## Jak przygotować prezent

1. W Cloudflare wybierz nazwę projektu Pages, np. `moj-prezent`. Adres strony to wtedy zwykle `https://moj-prezent.pages.dev`.
2. Skopiuj `scripts/tickets.example.json` jako `private/tickets/tickets.json`, wpisz hasło do prezentu (co najmniej 4 znaki, wielkość liter nie ma znaczenia) i rodzaje biletów (`normalny` albo `ulgowy`) oraz dodaj obok pliki PDF.
3. Uruchom `npm run gift -- https://moj-prezent.pages.dev`.
4. Wgraj folder `dist` do projektu Cloudflare Pages.
5. Otwórz na telefonie link z `private/prezent/link.txt` i pobierz wszystkie bilety (jeden wspólny PDF) oraz każdy pojedynczy.
6. Wydrukuj `private/prezent/kartka.html` albo wyślij link.

Adres zapisuje się w `private/adres.txt`. Jeśli się zmieni, popraw go w tym pliku, uruchom samo `npm run gift` i wgraj `dist` ponownie. Kartka, kod QR, link i podgląd w komunikatorach powstaną od nowa z nowym adresem, a klucz i hasło pozostaną te same. Kartki wydrukowane wcześniej prowadzą na stary adres.

Foldery `private/` i `public/tickets/` nie trafiają do repozytorium. Bilety są na stronie zaszyfrowane. Do ich otwarcia potrzebny jest klucz z linku lub kodu QR oraz hasło, które przekazujesz osobno. Po pierwszym wpisaniu hasło jest pamiętane na urządzeniu. Nie usuwaj `private/gift-key.txt`, bo nowy klucz unieważni wydrukowane kody.
