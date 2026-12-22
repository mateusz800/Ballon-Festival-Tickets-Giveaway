import { TicketRecord } from '../types/experience';

/**
 * Konfiguracja 4 oryginalnych biletów PDF umieszczonych lokalnie w /public/tickets/.
 * Wpisz dokładne daty urodzenia (YYYY-MM-DD) dla każdej z 4 osób oraz nazwy plików PDF.
 *
 * UWAGA BEZPIECZEŃSTWA:
 * Aplikacja działa całkowicie po stronie przeglądarki (brak backendu), więc walidacja daty
 * pełni funkcję dopasowania biletu i nie stanowi kryptograficznego zabezpieczenia plików.
 * Interfejs ITicketProvider pozwala w przyszłości podłączyć weryfikację po stronie serwera.
 */
export const TICKETS_CONFIG: TicketRecord[] = [
  {
    id: 'ticket-child-2',
    ageLabel: '2 lata',
    birthDate: '2024-05-10', // <-- Uzupełnij datę urodzenia (2 lata)
    pdfPath: '/tickets/bilet-dziecko-2.pdf',
    downloadFilename: 'World-Balloon-Festival-Bilet-1.pdf',
  },
  {
    id: 'ticket-child-7',
    ageLabel: '7 lat',
    birthDate: '2019-08-22', // <-- Uzupełnij datę urodzenia (7 lat)
    pdfPath: '/tickets/bilet-dziecko-7.pdf',
    downloadFilename: 'World-Balloon-Festival-Bilet-2.pdf',
  },
  {
    id: 'ticket-adult-30a',
    ageLabel: '30 lat',
    birthDate: '1996-03-14', // <-- Uzupełnij datę urodzenia (30 lat)
    pdfPath: '/tickets/bilet-dorosly-1.pdf',
    downloadFilename: 'World-Balloon-Festival-Bilet-3.pdf',
  },
  {
    id: 'ticket-adult-30b',
    ageLabel: '30 lat',
    birthDate: '1996-11-03', // <-- Uzupełnij datę urodzenia (30 lat)
    pdfPath: '/tickets/bilet-dorosly-2.pdf',
    downloadFilename: 'World-Balloon-Festival-Bilet-4.pdf',
  },
];
