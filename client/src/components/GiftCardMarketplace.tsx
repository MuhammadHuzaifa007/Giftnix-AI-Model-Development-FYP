// src/components/GiftCardMarketplace.tsx
import React, { useMemo, useState } from "react";
import { CATEGORIES, Category, PRODUCTS, MarketProduct } from "@/data/products";

interface GiftCardMarketplaceProps {
  userProfile?: any;
  onPurchase?: (product: MarketProduct, amount: number) => void;
}

export default function GiftCardMarketplace({ userProfile, onPurchase }: GiftCardMarketplaceProps) {
  const [category, setCategory] = useState<Category>(CATEGORIES[0] as Category);
  const products = useMemo(() => PRODUCTS[category], [category]);

  return (
    <div className="space-y-6">
      {/* Header / selector */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-semibold">Marketplace — categories</h2>

        <div className="flex items-center gap-3">
          <label className="text-sm text-muted-foreground">Category</label>
          <select
            className="border rounded px-3 py-2"
            value={category}
            onChange={(e) => setCategory(e.target.value as Category)}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {products.map((p) => (
          <div key={p.id} className="rounded border bg-white p-4 shadow-sm flex flex-col">
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">{p.name}</h3>
                <div className="text-xs text-muted-foreground">{category}</div>
              </div>

              <p className="mt-2 text-sm text-muted-foreground">{p.description}</p>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <div>
                <div className="text-lg font-semibold">
                  {p.currency ?? "USD"} {p.price.toFixed(2)}
                </div>
                <div className="text-xs text-muted-foreground">Typical qty: 1</div>
              </div>

              <div>
                <button
                  className="bg-blue-600 text-white px-4 py-2 rounded"
                  onClick={() => onPurchase?.(p, p.price)}
                >
                  Add to Cart
                </button>
              </div>
            </div>
          </div>
        ))}

        {products.length === 0 && (
          <div className="col-span-full text-center text-sm text-muted-foreground">
            No products found in this category.
          </div>
        )}
      </div>
    </div>
  );
}
