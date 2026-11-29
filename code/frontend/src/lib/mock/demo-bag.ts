import { useContent } from "../../editable";
import { useCollection } from "../../data";
import { useCart, type CartLine } from "../cart";
import { useDemo } from "../demo";
import { variantOf, type Kind, type Product } from "../shop";

/**
 * The bag a page shows. A real visitor sees their own; the Studio, the walk
 * and the owner's preview — visitors who have clicked nothing — see two of
 * the cakes the shop leads with, the first in its medium size with a message,
 * so the bag and the checkout are judged with something in them.
 */
export function useShownBag(): { lines: CartLine[]; subtotal: number; example: boolean } {
  const cart = useCart();
  const demo = useDemo();
  const message = useContent("pages.bag.example_message");
  const cakes = useCollection<Product>("products", { where: { status: "live", deal: true }, pageSize: 2 }).items;
  const kinds = useCollection<Kind>("categories", { pageSize: 12 }).items;
  if (!demo || cart.lines.length > 0) return { lines: cart.lines, subtotal: cart.total, example: false };
  const lines: CartLine[] = cakes.map((p, i) => {
    const sizes = kinds.find((k) => k.id === p.category)?.sizes ?? [];
    const medium = i === 0 && p.price_m;
    return {
      id: p.id, name: p.name, image: p.image, qty: 1,
      price: medium ? (p.price_m as number) : p.price,
      variant: variantOf(sizes[medium ? 1 : 0] ?? "", i === 0 ? message : ""),
    };
  });
  return { lines, subtotal: lines.reduce((s, l) => s + l.price * l.qty, 0), example: true };
}
