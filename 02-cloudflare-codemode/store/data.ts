// Fake store data, same every run (seeded PRNG).
let s = 42;
const rand = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = <T>(a: T[]): T => a[Math.floor(rand() * a.length)];
const pad = (n: number, w = 3) => String(n).padStart(w, "0");

const cities = ["Jakarta", "Bandung", "Surabaya", "Medan", "Denpasar"];
const first = ["Adi", "Budi", "Citra", "Dewi", "Eka", "Fajar", "Gita", "Hadi", "Indah", "Joko", "Kartika", "Lina"];
const last = ["Santoso", "Wijaya", "Pratama", "Lestari", "Saputra", "Hidayat", "Kusuma", "Nugroho"];

export const products = Array.from({ length: 20 }, (_, i) => ({
  id: `P${pad(i + 1)}`,
  name: `Product ${i + 1}`,
  category: pick(["coffee", "tea", "snack", "merch"]),
  price: (Math.floor(rand() * 40) + 5) * 5000,
}));

export const customers = Array.from({ length: 60 }, (_, i) => {
  const name = `${pick(first)} ${pick(last)}`;
  return {
    id: `C${pad(i + 1)}`,
    name,
    email: `${name.toLowerCase().replace(" ", ".")}${i + 1}@example.com`,
    city: cities[i % cities.length],
    signup: `2025-${pad(Math.floor(rand() * 12) + 1, 2)}-${pad(Math.floor(rand() * 28) + 1, 2)}`,
  };
});

type Order = {
  id: string;
  customer_id: string;
  status: string;
  date: string;
  items: { product_id: string; qty: number }[];
};

export const orders: Order[] = [];
for (const c of customers) {
  const n = 4 + Math.floor(rand() * 5);
  for (let k = 0; k < n; k++) {
    orders.push({
      id: `O${pad(orders.length + 1, 4)}`,
      customer_id: c.id,
      status: pick(["paid", "paid", "paid", "pending", "cancelled", "refunded"]),
      date: `2026-${pick(["09", "10", "11", "11", "12"])}-${pad(Math.floor(rand() * 28) + 1, 2)}`,
      items: Array.from({ length: 1 + Math.floor(rand() * 3) }, () => ({
        product_id: pick(products).id,
        qty: 1 + Math.floor(rand() * 4),
      })),
    });
  }
}
