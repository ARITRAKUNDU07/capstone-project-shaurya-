-- Enable Row Level Security (RLS) on all public tables as defense-in-depth for Supabase deployments.
-- Our Next.js backend connects via Prisma as the table owner (`postgres`), which bypasses RLS,
-- while Supabase's public PostgREST Data API (`anon` / `authenticated` roles) is denied access by default
-- (protecting `User.passwordHash`, `Order`, `Address`, and `Cart` from direct client-key queries).

ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Category" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Cart" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CartItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Address" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderItem" ENABLE ROW LEVEL SECURITY;
