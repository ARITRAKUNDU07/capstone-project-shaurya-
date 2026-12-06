/**
 * Seed script: 1 admin, 2 users, 5 categories, 20 products.
 * Idempotent: safe to run repeatedly (upserts by unique keys).
 * The ONLY way to create an ADMIN is this script (public registration always creates USER).
 */
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Role } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/password";

const connectionString =
  process.env.DATABASE_URL ||
  process.env.NETLIFY_DATABASE_URL ||
  process.env.NETLIFY_DB_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "Admin@12345";
const USER_PASSWORD = process.env.SEED_USER_PASSWORD ?? "User@12345";

const users = [
  { name: "Store Admin", email: "admin@shop.test", role: Role.ADMIN, password: ADMIN_PASSWORD },
  { name: "Asha Verma", email: "asha@shop.test", role: Role.USER, password: USER_PASSWORD },
  { name: "Rohan Mehta", email: "rohan@shop.test", role: Role.USER, password: USER_PASSWORD },
];

const categories = [
  { name: "Electronics", slug: "electronics", description: "Audio, wearables and everyday gadgets." },
  { name: "Fashion", slug: "fashion", description: "Wardrobe staples built to last." },
  { name: "Home & Kitchen", slug: "home-kitchen", description: "Make your space work harder." },
  { name: "Books", slug: "books", description: "Stories and ideas worth your time." },
  { name: "Sports & Fitness", slug: "sports-fitness", description: "Gear for training and the outdoors." },
] as const;

type SeedProduct = {
  name: string;
  slug: string;
  category: (typeof categories)[number]["slug"];
  /** rupees – converted to paise below */
  price: number;
  stock: number;
  description: string;
};

const products: SeedProduct[] = [
  // Electronics
  { name: "Aurora Wireless Headphones", slug: "aurora-wireless-headphones", category: "electronics", price: 4999, stock: 25, description: "Over-ear Bluetooth 5.3 headphones with active noise cancellation and 40 hours of battery life." },
  { name: "PulseFit Smartwatch", slug: "pulsefit-smartwatch", category: "electronics", price: 3499, stock: 18, description: "AMOLED display, heart-rate and SpO2 tracking, 7-day battery and 5ATM water resistance." },
  { name: "VoltMax 20000mAh Power Bank", slug: "voltmax-20000mah-power-bank", category: "electronics", price: 1799, stock: 4, description: "65W fast charging power bank with two USB-C ports and a digital charge indicator." },
  { name: "Echo Mini Bluetooth Speaker", slug: "echo-mini-bluetooth-speaker", category: "electronics", price: 1299, stock: 40, description: "Pocket-sized speaker with punchy bass, IPX7 waterproofing and 12 hours of playtime." },
  // Fashion
  { name: "Classic Cotton Crew T-Shirt", slug: "classic-cotton-crew-t-shirt", category: "fashion", price: 599, stock: 120, description: "180 GSM combed cotton tee with a relaxed fit. Pre-shrunk and colour-fast." },
  { name: "Slim Fit Stretch Denim Jeans", slug: "slim-fit-stretch-denim-jeans", category: "fashion", price: 1799, stock: 60, description: "Mid-rise slim fit jeans in comfort stretch denim with a classic five-pocket cut." },
  { name: "Trail Runner Sneakers", slug: "trail-runner-sneakers", category: "fashion", price: 2899, stock: 3, description: "Lightweight breathable sneakers with a cushioned midsole and grippy rubber outsole." },
  { name: "Merino Wool Beanie", slug: "merino-wool-beanie", category: "fashion", price: 799, stock: 0, description: "Soft, itch-free merino wool beanie. Warm, breathable and naturally odour resistant." },
  // Home & Kitchen
  { name: "Stainless Steel Insulated Bottle 750ml", slug: "stainless-steel-insulated-bottle-750ml", category: "home-kitchen", price: 899, stock: 85, description: "Double-wall vacuum bottle keeps drinks cold for 24 hours or hot for 12." },
  { name: "Ceramic Pour-Over Coffee Set", slug: "ceramic-pour-over-coffee-set", category: "home-kitchen", price: 1499, stock: 22, description: "Hand-glazed ceramic dripper, carafe and two cups. Includes 100 paper filters." },
  { name: "Cast Iron Skillet 10 inch", slug: "cast-iron-skillet-10-inch", category: "home-kitchen", price: 2199, stock: 15, description: "Pre-seasoned cast iron skillet that goes from stovetop to oven to table." },
  { name: "Bamboo Desk Organiser", slug: "bamboo-desk-organiser", category: "home-kitchen", price: 1099, stock: 5, description: "Sustainably sourced bamboo organiser with compartments for pens, phone and notes." },
  // Books
  { name: "The Pragmatic Programmer", slug: "the-pragmatic-programmer", category: "books", price: 1199, stock: 30, description: "Your journey to mastery. Timeless, practical advice for software craftspeople." },
  { name: "Atomic Habits", slug: "atomic-habits", category: "books", price: 499, stock: 75, description: "An easy and proven way to build good habits and break bad ones." },
  { name: "Sapiens: A Brief History of Humankind", slug: "sapiens-a-brief-history-of-humankind", category: "books", price: 549, stock: 50, description: "A sweeping look at how Homo sapiens came to rule the world." },
  { name: "Wings of Fire", slug: "wings-of-fire", category: "books", price: 299, stock: 90, description: "The autobiography of Dr. A.P.J. Abdul Kalam, India's Missile Man and former President." },
  // Sports & Fitness
  { name: "Non-Slip Yoga Mat 6mm", slug: "non-slip-yoga-mat-6mm", category: "sports-fitness", price: 999, stock: 45, description: "Eco-friendly TPE yoga mat with dual-side texture and a carry strap." },
  { name: "Adjustable Dumbbell Set 20kg", slug: "adjustable-dumbbell-set-20kg", category: "sports-fitness", price: 3999, stock: 12, description: "Pair of adjustable dumbbells with secure locking collars and anti-roll plates." },
  { name: "Speed Jump Rope", slug: "speed-jump-rope", category: "sports-fitness", price: 399, stock: 70, description: "Tangle-free steel cable rope with ball bearings and foam handles." },
  { name: "Resistance Bands Set of 5", slug: "resistance-bands-set-of-5", category: "sports-fitness", price: 699, stock: 2, description: "Five latex bands from light to extra heavy, with door anchor and carry pouch." },
];

async function main() {
  console.log("Seeding database...");

  for (const u of users) {
    const passwordHash = await hashPassword(u.password);
    await prisma.user.upsert({
      where: { email: u.email },
      update: { name: u.name, role: u.role, passwordHash },
      create: { name: u.name, email: u.email, role: u.role, passwordHash },
    });
  }

  const categoryIds = new Map<string, string>();
  for (const c of categories) {
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      update: { name: c.name, description: c.description },
      create: c,
    });
    categoryIds.set(c.slug, row.id);
  }

  for (const p of products) {
    const categoryId = categoryIds.get(p.category);
    if (!categoryId) throw new Error(`Unknown category ${p.category}`);
    const data = {
      name: p.name,
      description: p.description,
      pricePaise: p.price * 100,
      stock: p.stock,
      categoryId,
    };
    await prisma.product.upsert({
      where: { slug: p.slug },
      update: data,
      create: { ...data, slug: p.slug },
    });
  }

  const [userCount, categoryCount, productCount] = await Promise.all([
    prisma.user.count(),
    prisma.category.count(),
    prisma.product.count(),
  ]);
  console.log(`Done: ${userCount} users, ${categoryCount} categories, ${productCount} products.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
