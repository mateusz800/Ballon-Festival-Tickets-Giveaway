export interface EventConfig {
  title: string;
  subtitle: string;
  city: string;
  venue: string;
  dateText: string;
}

/**
 * Oficjalne dane World Balloon Festival w Gdańsku (AMBEREXPO, 23-24.01.2027).
 */
export const EVENT_CONFIG: EventConfig = {
  title: 'WORLD BALLOON FESTIVAL',
  subtitle: 'Zapraszam Cię do świata, który trudno opisać słowami. Trzeba go zobaczyć!',
  city: 'Gdańsk',
  venue: 'Gdańsk · AMBEREXPO, ul. Żaglowa 11',
  dateText: '23–24 stycznia 2027 · 09:00–20:00',
};

export const EXPERIENCE_DURATION = 48; // Szybka, płynna i pełna akcji filmowa podróż (~48 s)
