import { textoQuedan, type ProductoPublico } from "@/modulos/menu/tipos";

/** ¿El carrito ya tiene todo lo que queda de este producto? */
export const llegoAlStock = (producto: ProductoPublico, cantidad: number) => producto.stock !== null && cantidad >= producto.stock;

/** "Quedan 3": solo cuando el local controla el stock y queda poco. */
export function Quedan({ producto, cantidad = 0, className = "" }: { producto: ProductoPublico; cantidad?: number; className?: string }) {
  const texto = textoQuedan(producto);
  if (!texto) return null;
  return (
    <span className={`text-[13px] font-semibold text-amber-800 oscuro:text-amber-400 ${className}`}>
      {texto}
      {cantidad > 0 && llegoAlStock(producto, cantidad) && ", ya en tu carrito"}
    </span>
  );
}
