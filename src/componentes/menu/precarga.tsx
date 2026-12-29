import { memo } from "react";
import { LogoCartel, portadaDe } from "./logo-cartel";

/**
 * Corre apenas el HTML llega, antes de que cargue la app: decide si toca mostrarla (una sola vez por local y
 * dispositivo) y mide dónde está el logo del encabezado para que el cartel aterrice justo ahí. Un toque, una tecla
 * o la rueda la saltean.
 */
const GUION = `(function(e){
var k=e.getAttribute("data-clave");
try{if(localStorage.getItem(k))return}catch(x){return}
if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
var fin=function(){["data-intro","data-vuela","data-abre","data-llego","data-corta"].forEach(function(n){e.removeAttribute(n)});removeEventListener("keydown",corta);removeEventListener("wheel",corta)};
var corta=function(){if(e.hasAttribute("data-corta"))return;e.setAttribute("data-corta","");setTimeout(fin,220)};
var apuntar=function(){
var l=e.querySelector(".pc-logo"),h=e.parentElement.querySelector(".hero-plancha .logo-cartel");if(!h)return;
var a=h.getBoundingClientRect(),b=l.getBoundingClientRect(),s=l.style;
if(!a.width||a.top<0||a.bottom>innerHeight)return;
s.setProperty("--x",a.left-b.left+"px");s.setProperty("--y",a.top-b.top+"px");s.setProperty("--z",a.width/b.width);
e.setAttribute("data-vuela","")};
e.setAttribute("data-intro","espera");
e.addEventListener("click",corta);addEventListener("keydown",corta);addEventListener("wheel",corta,{passive:true});
e.addEventListener("animationstart",function(a){if(a.animationName==="pc-despeja")e.setAttribute("data-abre","")});
e.addEventListener("animationend",function(a){if(a.animationName==="pc-vuela")e.setAttribute("data-llego","");if(a.animationName==="pc-fin")fin()});
/* Recién abierta, la página da tirones: espera seis cuadros parejos (hasta 0,9 s). */
var t0=0,u=0,n=0;
(function q(){
if(!e.getClientRects().length)return requestAnimationFrame(q);
var t=performance.now();if(!t0){t0=u=t;try{localStorage.setItem(k,"1")}catch(x){}}
n=t-u<40?n+1:0;u=t;
if(n<6&&t-t0<900)return requestAnimationFrame(q);
apuntar();e.setAttribute("data-intro","ya")})();
})(document.currentScript.parentElement)`;

/**
 * Precarga de los locales con portada propia: su logo se arma pieza por pieza (caen las capas de la
 * hamburguesa, se encienden las llamas, entran las letras) y después viaja hasta su lugar en el encabezado, con el menú ya cargado abajo. Estilos en globals.css, sección Precarga.
 */
export const Precarga = memo(function Precarga({ slug }: { slug: string }) {
  const portada = portadaDe(slug);
  if (!portada) return null;
  return (
    <div className="precarga" data-clave={`menu:precarga:${slug}`} data-nosnippet aria-hidden suppressHydrationWarning>
      <span className="pc-pared" />
      <span className="pc-logo" suppressHydrationWarning>
        <LogoCartel portada={portada} />
      </span>
      {/* En el navegador React no ejecuta scripts: cambia el tipo para que ni avise. Solo corre el que llega en el HTML. */}
      <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: GUION }} />
    </div>
  );
});
