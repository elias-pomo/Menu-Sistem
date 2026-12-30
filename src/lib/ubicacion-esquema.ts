import { z } from "zod";
import { redondearUbicacion } from "./ubicacion";

/** Validación del punto del mapa. Aparte de `ubicacion.ts` para no llevar Zod al navegador. */
export const UbicacionEnMapa = z
  .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }, { error: "Marcá de nuevo el punto en el mapa." })
  .strict()
  .transform(redondearUbicacion);
