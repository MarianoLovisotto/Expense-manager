import { addMonths, daysInMonth, type IsoDate } from "@expense-manager/shared";

// Sample data for demo accounts. UI text (descriptions and category names), so it's in Spanish.

/** Categories the demo adds on top of the defaults, so the donut has more than 5 slices to group. */
export const DEMO_EXTRA_CATEGORIES = ["Supermercado", "Salud", "Hogar"];

// [day of the month, description, category, amount in whole pesos]
type Entry = [day: number, description: string, category: string, amount: number];

// One list per month, from two months ago to the current one. They differ on purpose, so the
// month comparison has something to show: more entertainment in the first (a concert), more
// health and home in the second (the dentist, a hardware store).
const MONTHS: Entry[][] = [
  [
    [1, "Café", "Comida", 4200],
    [1, "Colectivo", "Transporte", 1300],
    [2, "Supermercado Coto", "Supermercado", 88400],
    [3, "Cena con amigos", "Entretenimiento", 38000],
    [5, "Luz", "Servicios", 41200],
    [5, "Internet", "Servicios", 32000],
    [6, "Almuerzo trabajo", "Comida", 17500],
    [7, "Uber", "Transporte", 8900],
    [9, "Gimnasio", "Salud", 45000],
    [10, "Entradas recital", "Entretenimiento", 85000],
    [12, "Celular", "Servicios", 22400],
    [13, "Verdulería", "Supermercado", 10500],
    [14, "Carga de nafta", "Transporte", 55000],
    [15, "Almuerzo trabajo", "Comida", 17500],
    [16, "Pedido de pizza", "Comida", 24000],
    [17, "Supermercado Coto", "Supermercado", 71200],
    [18, "Netflix", "Entretenimiento", 14000],
    [18, "Spotify", "Entretenimiento", 6200],
    [20, "Farmacia", "Salud", 9300],
    [21, "Café", "Comida", 4200],
    [22, "Gas", "Servicios", 18900],
    [23, "Uber", "Transporte", 11400],
    [24, "Cine", "Entretenimiento", 12000],
    [24, "Pochoclos", "Entretenimiento", 8500],
    [26, "Verdulería", "Supermercado", 12300],
    [27, "Almuerzo trabajo", "Comida", 17500],
    [28, "Cortina de baño", "Hogar", 16000],
    [30, "Supermercado Coto", "Supermercado", 59800],
    [31, "Regalo de cumpleaños", "Otros", 22000],
  ],
  [
    [2, "Café", "Comida", 4500],
    [2, "Colectivo", "Transporte", 1400],
    [3, "Supermercado Coto", "Supermercado", 92300],
    [4, "Almuerzo trabajo", "Comida", 18500],
    [5, "Luz", "Servicios", 38700],
    [5, "Internet", "Servicios", 32000],
    [6, "Uber", "Transporte", 9800],
    [7, "Cena con amigos", "Entretenimiento", 42000],
    [7, "Cine", "Entretenimiento", 12500],
    [9, "Gimnasio", "Salud", 45000],
    [10, "Celular", "Servicios", 22400],
    [10, "Café", "Comida", 4500],
    [11, "Farmacia", "Salud", 15800],
    [12, "Verdulería", "Supermercado", 11200],
    [14, "Supermercado Coto", "Supermercado", 78900],
    [14, "Lamparitas LED", "Hogar", 13500],
    [14, "Pedido de sushi", "Comida", 36000],
    [16, "Carga de nafta", "Transporte", 58000],
    [17, "Almuerzo trabajo", "Comida", 19000],
    [18, "Netflix", "Entretenimiento", 14000],
    [18, "Spotify", "Entretenimiento", 6200],
    [20, "Consulta dentista", "Salud", 40000],
    [21, "Regalo de cumpleaños", "Otros", 35000],
    [23, "Colectivo", "Transporte", 1400],
    [23, "Café", "Comida", 4500],
    [24, "Gas", "Servicios", 21600],
    [25, "Verdulería", "Supermercado", 9700],
    [26, "Ferretería", "Hogar", 18900],
    [27, "Almuerzo trabajo", "Comida", 18500],
    [28, "Teatro", "Entretenimiento", 28000],
    [29, "Supermercado Coto", "Supermercado", 64500],
    [30, "Corte de pelo", "Otros", 15000],
  ],
  [
    [1, "Café", "Comida", 4800],
    [1, "Colectivo", "Transporte", 1500],
    [2, "Supermercado Coto", "Supermercado", 95100],
    [4, "Almuerzo trabajo", "Comida", 19500],
    [5, "Luz", "Servicios", 36500],
    [5, "Internet", "Servicios", 33500],
    [6, "Pedido de empanadas", "Comida", 21000],
    [8, "Uber", "Transporte", 10200],
    [9, "Gimnasio", "Salud", 48000],
    [10, "Celular", "Servicios", 23800],
    [11, "Verdulería", "Supermercado", 12800],
    [12, "Cena con amigos", "Entretenimiento", 45000],
    [13, "Carga de nafta", "Transporte", 61000],
    [15, "Almuerzo trabajo", "Comida", 19500],
    [16, "Supermercado Coto", "Supermercado", 82700],
    [18, "Netflix", "Entretenimiento", 15000],
    [18, "Spotify", "Entretenimiento", 6800],
    [19, "Farmacia", "Salud", 11200],
    [20, "Café", "Comida", 4800],
    [22, "Gas", "Servicios", 19800],
    [23, "Maceta y tierra", "Hogar", 14500],
    [25, "Verdulería", "Supermercado", 13100],
    [26, "Cine", "Entretenimiento", 13500],
    [27, "Almuerzo trabajo", "Comida", 19500],
    [29, "Supermercado Coto", "Supermercado", 70400],
    [30, "Uber", "Transporte", 12600],
  ],
];

export type DemoExpense = {
  description: string;
  amount: string;
  date: IsoDate;
  category: string;
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The demo's expenses as seen from `today` (the visitor's date): the current month and the two
 * before it. Nothing is dated after today, and a day past the end of a short month (the 31st in
 * a 30-day month) moves to its last day.
 */
export function buildDemoExpenses(today: IsoDate): DemoExpense[] {
  const currentMonth = today.slice(0, 7);
  return MONTHS.flatMap((entries, index) => {
    const yearMonth = addMonths(currentMonth, index - (MONTHS.length - 1));
    const lastDay = daysInMonth(Number(yearMonth.slice(0, 4)), Number(yearMonth.slice(5, 7)));
    return entries.map(([day, description, category, amount]) => ({
      description,
      amount: `${amount}.00`,
      date: `${yearMonth}-${pad(Math.min(day, lastDay))}`,
      category,
    }));
  }).filter((expense) => expense.date <= today);
}
