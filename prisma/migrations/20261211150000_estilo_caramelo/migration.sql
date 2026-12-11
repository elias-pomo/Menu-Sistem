-- Estilo de menú "Caramelo" (almacenes y minimarkets) y foto propia de cada categoría.

-- AlterEnum
ALTER TYPE "MenuStyle" ADD VALUE 'CARAMELO';

-- AlterTable
ALTER TABLE "category" ADD COLUMN     "image_url" TEXT;
