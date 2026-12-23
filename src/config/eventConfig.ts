export interface EventConfig {
  title: string;
  subtitle: string;
  city: string;
  venue: string;
  address: string;
  startsAt: string;
  endsAt: string;
  dateText: string;
  timeText: string;
  lastEntryText: string;
  zones: string[];
  directions: DirectionsConfig;
}

export interface DirectionsConfig {
  transit: string;
  car: string;
  sourceUrl: string;
}

/**
 * Oficjalne dane World Balloon Festival w Gdańsku (AMBEREXPO, 23-24.01.2027).
 */
export const EVENT_CONFIG: EventConfig = {
  title: 'WORLD BALLOON FESTIVAL',
  subtitle: 'Zapraszam Cię do świata, który trudno opisać słowami. Trzeba go zobaczyć!',
  city: 'Gdańsk',
  venue: 'AMBEREXPO',
  address: 'ul. Żaglowa 11, 80-560 Gdańsk',
  startsAt: '2027-01-24T18:30:00+01:00',
  endsAt: '2027-01-24T20:00:00+01:00',
  dateText: 'Niedziela, 24.01.2027',
  timeText: '18:30',
  lastEntryText: '19:15',
  zones: ['Balonowa Dżungla', 'Budowle', 'Kosmos', 'Wodny Świat', 'Foto Ścianki'],
  directions: {
    transit: 'Tramwaj 10 lub autobus 158. Tramwaj 7 w niedziele nie kursuje.',
    car: '430 miejsc parkingowych przy AMBEREXPO, kolejne przy sąsiednim stadionie.',
    sourceUrl: 'https://amberexpo.pl/dojazd/',
  },
};

export const EXPERIENCE_DURATION = 48; // Szybka, płynna i pełna akcji filmowa podróż (~48 s)
