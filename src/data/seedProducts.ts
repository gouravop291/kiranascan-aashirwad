import { Product } from '../types';

export function createSeedProducts(): Product[] {
  const now = Date.now();
  return [
    {
      barcode: '8901719101014',
      name: 'Parle-G Original Gluco 70g',
      price: 10,
      stock: 36,
      lowStockAlert: 10,
      trackStock: true,
      category: 'Biscuits',
      updatedAt: now,
    },
    {
      barcode: '8904043901015',
      name: 'Tata Salt Vacuum Evaporated 1kg',
      price: 28,
      stock: 14,
      lowStockAlert: 5,
      trackStock: true,
      category: 'Staples',
      updatedAt: now,
    },
    {
      barcode: '8901058851427',
      name: 'Maggi 2-Minute Masala Noodles 70g',
      price: 14,
      stock: 4,
      lowStockAlert: 8,
      trackStock: true,
      category: 'Noodles',
      updatedAt: now,
    },
    {
      barcode: '8901262010016',
      name: 'Amul Taaza Toned Milk 500ml',
      price: 27,
      stock: 10,
      lowStockAlert: 5,
      trackStock: true,
      category: 'Dairy',
      updatedAt: now,
    },
    {
      barcode: '8906007281234',
      name: 'Fortune Kachi Ghani Mustard Oil 1L',
      price: 165,
      stock: 3,
      lowStockAlert: 5,
      trackStock: true,
      category: 'Cooking Oil',
      updatedAt: now,
    },
    {
      barcode: '8901030865432',
      name: 'Surf Excel Easy Wash 500g',
      price: 68,
      stock: 0,
      lowStockAlert: 5,
      trackStock: true,
      category: 'Home Care',
      updatedAt: now,
    },
  ];
}
