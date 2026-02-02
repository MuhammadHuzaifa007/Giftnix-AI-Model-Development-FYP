// client/src/components/ProductMarketplace.tsx
import React from "react";

export type ProductItem = {
  id: string;
  name: string;
  price: number;
  currency?: string;
  description?: string;
  category: "health & beauty" | "electronics" | "clothing" | "toys & games" | "home & garden";
};

interface ProductMarketplaceProps {
  userProfile?: any;
  onPurchase?: (product: ProductItem) => void;
  onSelectProduct?: (product: ProductItem) => void;
}

// simple hard-coded sample catalogue grouped by the 5 categories
const SAMPLE_PRODUCTS: ProductItem[] = [
  { id: "p_hb_1", name: "Vitamin Boost Pack", price: 19.99, currency: "USD", description: "30-day vitamins", category: "health & beauty" },
  { id: "p_hb_2", name: "Hair Care Bundle", price: 24.5, currency: "USD", description: "Shampoo + conditioner", category: "health & beauty" },

  { id: "p_el_1", name: "Wireless Headphones", price: 89.99, currency: "USD", description: "Bluetooth, noise-reduction", category: "electronics" },
  { id: "p_el_2", name: "Portable Charger", price: 29.99, currency: "USD", description: "10000mAh power bank", category: "electronics" },

  { id: "p_cl_1", name: "Classic T-Shirt", price: 15.0, currency: "USD", description: "100% cotton", category: "clothing" },
  { id: "p_cl_2", name: "Casual Hoodie", price: 39.99, currency: "USD", description: "Pullover hoodie", category: "clothing" },

  { id: "p_tg_1", name: "Building Blocks Set", price: 49.99, currency: "USD", description: "500-piece set", category: "toys & games" },
  { id: "p_tg_2", name: "Strategy Board Game", price: 34.99, currency: "USD", description: "2-4 players", category: "toys & games" },

  { id: "p_hg_1", name: "Kitchen Knife Set", price: 59.0, currency: "USD", description: "Stainless steel set", category: "home & garden" },
  { id: "p_hg_2", name: "LED Desk Lamp", price: 22.5, currency: "USD", description: "Adjustable brightness", category: "home & garden" },
];

export default function ProductMarketplace({ userProfile, onPurchase, onSelectProduct }: ProductMarketplaceProps) {
  const [selectedCategory, setSelectedCategory] = React.useState<ProductItem["category"]>("health & beauty");

  const categories: ProductItem["category"][] = ["health & beauty","electronics","clothing","toys & games","home & garden"];

  const list = SAMPLE_PRODUCTS.filter(p => p.category === selectedCategory);

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        {categories.map(c => (
          <button
            key={c}
            className={`px-4 py-2 rounded-full border ${c === selectedCategory ? "bg-blue-600 text-white" : "bg-white text-slate-700"}`}
            onClick={() => setSelectedCategory(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-4">
        {list.map(p => (
          <div key={p.id} className="border rounded-lg p-4 bg-white shadow-sm">
            <div className="flex justify-between items-start">
              <div>
                <div className="font-semibold text-lg">{p.name}</div>
                <div className="text-sm text-slate-500">{p.description}</div>
              </div>
              <div className="text-sm text-slate-400">{p.category}</div>
            </div>

            <div className="mt-4 text-2xl font-medium text-blue-600">
              {p.currency} {p.price.toFixed(2)}
            </div>

            <div className="mt-4 flex gap-2">
              <button className="px-3 py-1 border rounded text-sm" onClick={() => onSelectProduct?.(p)}>View</button>
              <button className="ml-auto bg-blue-600 text-white px-4 py-1 rounded text-sm" onClick={() => onPurchase?.(p)}>Add to Cart</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
