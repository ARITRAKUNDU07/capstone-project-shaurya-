import { db } from "@/lib/db";
import {
  computeShippingPaise,
  FREE_SHIPPING_THRESHOLD_PAISE,
  STANDARD_SHIPPING_PAISE,
} from "@/lib/shipping";

export { computeShippingPaise, FREE_SHIPPING_THRESHOLD_PAISE, STANDARD_SHIPPING_PAISE };

export type CartItemView = {
  id: string;
  productId: string;
  name: string;
  slug: string;
  categoryName: string;
  categorySlug: string;
  imageUrl: string | null;
  unitPricePaise: number;
  quantity: number;
  stock: number;
  archived: boolean;
  lineTotalPaise: number;
  exceedsStock: boolean;
};

export type CartView = {
  items: CartItemView[];
  itemCount: number;
  subtotalPaise: number;
  shippingPaise: number;
  totalPaise: number;
  hasStockIssue: boolean;
};

export async function getCartView(userId: string): Promise<CartView> {
  const cart = await db.cart.findUnique({
    where: { userId },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          product: {
            include: { category: { select: { name: true, slug: true } } },
          },
        },
      },
    },
  });

  const items: CartItemView[] = (cart?.items ?? []).map((item) => {
    const archived = item.product.archivedAt !== null;
    const lineTotalPaise = item.product.pricePaise * item.quantity;
    const exceedsStock = archived || item.quantity > item.product.stock || item.product.stock <= 0;
    return {
      id: item.id,
      productId: item.productId,
      name: item.product.name,
      slug: item.product.slug,
      categoryName: item.product.category.name,
      categorySlug: item.product.category.slug,
      imageUrl: item.product.imageUrl,
      unitPricePaise: item.product.pricePaise,
      quantity: item.quantity,
      stock: item.product.stock,
      archived,
      lineTotalPaise,
      exceedsStock,
    };
  });

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalPaise = items.reduce((sum, i) => sum + i.lineTotalPaise, 0);
  const shippingPaise = computeShippingPaise(subtotalPaise);
  const totalPaise = subtotalPaise + shippingPaise;
  const hasStockIssue = items.some((i) => i.exceedsStock);

  return {
    items,
    itemCount,
    subtotalPaise,
    shippingPaise,
    totalPaise,
    hasStockIssue,
  };
}

export async function getCartBadgeCount(userId: string): Promise<number> {
  const agg = await db.cartItem.aggregate({
    where: { cart: { userId } },
    _sum: { quantity: true },
  });
  return agg._sum.quantity ?? 0;
}
