import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

// Un UUID fijo mantiene el seed idempotente. Precios en centavos (COP): $289.900.
const PRODUCT = {
  id: '6f1c2a5e-3b4d-4c8e-9a1f-2d3e4f5a6b7c',
  name: 'Nómada Low 01',
  description:
    'Sneaker urbana unisex. Capellada en cuero liso y gamuza, forro textil transpirable, suela de caucho cosida y plantilla acolchada removible.',
  // Servida por la SPA (apps/frontend/public).
  imageUrl: '/images/nomada/sunset-1.jpg',
  priceInCents: 28990000,
  currency: 'COP',
};

const COLORS = [
  { colorKey: 'sunset', colorName: 'Atardecer', colorHex: '#EE6A2E' },
  { colorKey: 'ocean', colorName: 'Océano', colorHex: '#2A93D8' },
  { colorKey: 'grape', colorName: 'Uva', colorHex: '#5B34E0' },
];

// Unidades por talla (EU). La talla 44 arranca agotada para mostrar el estado deshabilitado.
const STOCK_BY_SIZE: Record<string, number> = {
  '36': 3,
  '37': 5,
  '38': 6,
  '39': 8,
  '40': 8,
  '41': 7,
  '42': 5,
  '43': 2,
  '44': 0,
};

async function main(): Promise<void> {
  const { id, ...data } = PRODUCT;
  await prisma.product.upsert({ where: { id }, update: data, create: PRODUCT });

  let count = 0;
  for (const color of COLORS) {
    for (const [size, stock] of Object.entries(STOCK_BY_SIZE)) {
      await prisma.productVariant.upsert({
        where: { productId_colorKey_size: { productId: id, colorKey: color.colorKey, size } },
        // Se conserva el stock existente para que volver a ejecutar el seed no deshaga ventas.
        update: { colorName: color.colorName, colorHex: color.colorHex },
        create: { productId: id, size, stock, ...color },
      });
      count++;
    }
  }
  console.log(`Seeded ${PRODUCT.name} with ${count} variants`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
