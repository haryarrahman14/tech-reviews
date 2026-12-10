// The correct answers, computed straight from store/data.ts (no LLM).
// Each answer is a list of strings that must all appear in the reply.
import { customers, orders, products } from "../store/data.ts";

const price = Object.fromEntries(products.map((p) => [p.id, p.price]));
const cityOf = Object.fromEntries(customers.map((c) => [c.id, c.city]));
const novPaid = orders.filter((o) => o.status === "paid" && o.date.startsWith("2026-11"));
const revenue = (os: typeof orders) => os.reduce((sum, o) => sum + o.items.reduce((t, i) => t + i.qty * price[i.product_id], 0), 0);
const cities = [...new Set(customers.map((c) => c.city))];

export const answers: Record<string, string[]> = {
  simple: [customers.find((c) => c.id === "C017")!.email],
  multi: [String(revenue(novPaid.filter((o) => cityOf[o.customer_id] === "Bandung")))],
  large: cities.map((city) => String(revenue(novPaid.filter((o) => cityOf[o.customer_id] === city)))),
};
if (import.meta.main) console.log(answers, cities, { orders: orders.length });
