// src/data/products.ts
export type MarketProduct = {
  id: string;
  name: string;
  price: number;
  currency?: string;
  description?: string;
};

export const CATEGORIES = [
  "health & beauty",
  "electronics",
  "clothing",
  "toys & games",
  "home & garden",
] as const;

export type Category = typeof CATEGORIES[number];

/**
 * Example product lists per category.
 * Replace values with the real products you extract from the CSV.
 */
export const PRODUCTS: Record<Category, MarketProduct[]> = {
  "health & beauty": [
    { id: "hb-001", name: "Vitamin C Serum", price: 19.99, currency: "USD", description: "Daily antioxidant serum" },
    { id: "hb-002", name: "Herbal Shampoo", price: 12.5, currency: "USD", description: "Sulfate-free hair cleanser" },
    { id: "hb-003", name: "Moisturizer SPF 30", price: 24.0, currency: "USD", description: "Daily face moisturizer with SPF" },
  ],
  electronics: [
    { id: "el-001", name: "Wireless Earbuds", price: 49.99, currency: "USD", description: "Bluetooth 5.2, noise reduction" },
    { id: "el-002", name: "Portable Charger 10k", price: 29.0, currency: "USD", description: "Fast-charge powerbank" },
    { id: "el-003", name: "Smart Light Bulb", price: 14.99, currency: "USD", description: "WiFi RGB bulb, app-control" },
  ],
  clothing: [
    { id: "cl-001", name: "Crewneck T-Shirt", price: 15.0, currency: "USD", description: "100% cotton, unisex" },
    { id: "cl-002", name: "Running Shorts", price: 22.5, currency: "USD", description: "Lightweight breathable shorts" },
    { id: "cl-003", name: "Hoodie", price: 39.99, currency: "USD", description: "Fleece-lined pullover" },
  ],
  "toys & games": [
    { id: "tg-001", name: "Board Game: Quest", price: 34.99, currency: "USD", description: "Family strategy game" },
    { id: "tg-002", name: "Educational Blocks", price: 18.0, currency: "USD", description: "STEM building set" },
    { id: "tg-003", name: "Remote Car", price: 29.99, currency: "USD", description: "2.4GHz RC car" },
  ],
  "home & garden": [
    { id: "hg-001", name: "Ceramic Planter", price: 12.0, currency: "USD", description: "Indoor pot - 4 inch" },
    { id: "hg-002", name: "LED Desk Lamp", price: 27.5, currency: "USD", description: "Adjustable brightness lamp" },
    { id: "hg-003", name: "Kitchen Knife Set", price: 49.99, currency: "USD", description: "3-piece stainless set" },
  ],
};
