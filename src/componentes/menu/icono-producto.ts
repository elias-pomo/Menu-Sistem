import { Apple, Banana, Bath, Beer, CakeSlice, Candy, Carrot, Citrus, Coffee, Cookie, Croissant, CupSoda, Egg, GlassWater, Ham, Hamburger, type LucideIcon, Milk, Pizza, Popcorn, Salad, Sandwich, ShoppingBasket, SprayCan, Wheat, Wine } from "lucide-react";
import { normalizar } from "./buscar";

/** De lo más específico (el producto) a lo general (la categoría). Gana la primera palabra que aparece. */
const ICONOS: [RegExp, LucideIcon][] = [
  [/\bbanana/, Banana],
  [/\bmanzana/, Apple],
  [/^(limon|naranja|mandarina|pomelo)/, Citrus],
  [/\bhuevo/, Egg],
  [/\bcerveza/, Beer],
  [/\b(vino|fernet|aperitivo)/, Wine],
  [/^(cafe|te|yerba)\b/, Coffee],
  [/\b(agua|soda|sifon)\b/, GlassWater],
  [/\b(budin|torta|magdalena|postre)/, CakeSlice],
  [/\bpan (lactal|de)/, Sandwich],
  [/\b(hamburguesa|burger)/, Hamburger],
  [/\b(sandwich|tostado|lomito)/, Sandwich],
  [/\bensalada/, Salad],
];
const ICONOS_CATEGORIA: [RegExp, LucideIcon][] = [
  [/pizza/, Pizza],
  [/hamburguesa|burger/, Hamburger],
  [/postre|torta/, CakeSlice],
  [/cafe|infusion/, Coffee],
  [/bebida|gaseosa|jugo/, CupSoda],
  [/lacteo|leche/, Milk],
  [/fiambre|queso|carne/, Ham],
  [/verdu|fruta/, Carrot],
  [/panific|panader|factura/, Croissant],
  [/gallet/, Cookie],
  [/golosina|kiosco|dulce/, Candy],
  [/snack|copetin/, Popcorn],
  [/limpieza|hogar/, SprayCan],
  [/perfumer|higiene|cuidado/, Bath],
  [/almacen|despensa/, Wheat],
];

/** Dibujo para el producto que todavía no tiene foto. */
export function iconoProducto(nombre: string, categoria: string, otro: LucideIcon = ShoppingBasket): LucideIcon {
  const n = normalizar(nombre);
  const c = normalizar(categoria);
  // Los nombres solo cuentan en comida y bebida: "Limpiador cítrico" no es una fruta.
  const deComida = !/limpieza|hogar|perfumer|higiene|cuidado/.test(c);
  return (deComida && ICONOS.find(([r]) => r.test(n))?.[1]) || ICONOS_CATEGORIA.find(([r]) => r.test(c))?.[1] || otro;
}
