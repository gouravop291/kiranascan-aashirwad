import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Edit3,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { Product } from '../types';
import { formatINR } from '../utils/format';
import { getTranslations } from '../utils/i18n';
import { buildDistributorOrderWhatsAppUrl } from '../utils/whatsapp';

type StockFilter = 'all' | 'low' | 'out';

export const StockTab: React.FC = () => {
  const { products, settings, upsertProduct, deleteProduct, adjustStock, addToast } = useStore();
  const t = getTranslations(settings.language);

  const [filter, setFilter] = useState<StockFilter>('all');
  const [search, setSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Form state for Add / Edit modal
  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('10');
  const [lowStockAlert, setLowStockAlert] = useState(String(settings.defaultLowStockAlert));
  const [category, setCategory] = useState('');
  const [trackStock, setTrackStock] = useState(true);

  const stats = useMemo(() => {
    const outOfStock = products.filter((p) => p.trackStock && p.stock === 0);
    const lowStock = products.filter(
      (p) => p.trackStock && p.stock > 0 && p.stock <= p.lowStockAlert
    );
    const needsRestock = products.filter((p) => p.trackStock && p.stock <= p.lowStockAlert);
    return {
      total: products.length,
      lowCount: lowStock.length,
      outCount: outOfStock.length,
      needsRestock,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (filter === 'low') return p.trackStock && p.stock > 0 && p.stock <= p.lowStockAlert;
        if (filter === 'out') return p.trackStock && p.stock === 0;
        return true;
      })
      .filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          (p.category || '').toLowerCase().includes(q)
      )
      .sort((a, b) => a.stock - b.stock);
  }, [filter, products, search]);

  const openAddModal = () => {
    setEditingProduct(null);
    setBarcode('');
    setName('');
    setPrice('');
    setStock('12');
    setLowStockAlert(String(settings.defaultLowStockAlert));
    setCategory('');
    setTrackStock(true);
    setShowAddModal(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setBarcode(product.barcode);
    setName(product.name);
    setPrice(String(product.price));
    setStock(String(product.stock));
    setLowStockAlert(String(product.lowStockAlert));
    setCategory(product.category || '');
    setTrackStock(product.trackStock);
    setShowAddModal(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const finalBarcode = barcode.trim() || `SKU${Date.now().toString().slice(-8)}`;
    if (!name.trim() || !(Number(price) > 0)) {
      addToast('Enter product name and valid price', 'error');
      return;
    }

    upsertProduct({
      barcode: finalBarcode,
      name: name.trim(),
      price: Number(price),
      stock: Math.max(0, Math.round(Number(stock) || 0)),
      lowStockAlert: Math.max(0, Math.round(Number(lowStockAlert) || settings.defaultLowStockAlert)),
      trackStock,
      category: category.trim() || undefined,
    });
    addToast(editingProduct ? 'Product updated' : 'Product added to inventory', 'success');
    setShowAddModal(false);
  };

  const handleDelete = (product: Product) => {
    if (window.confirm(`Delete "${product.name}" from stock?`)) {
      deleteProduct(product.barcode);
      addToast(`Deleted ${product.name}`, 'info');
    }
  };

  const distributorOrderUrl = useMemo(
    () => buildDistributorOrderWhatsAppUrl(stats.needsRestock, settings),
    [settings, stats.needsRestock]
  );

  return (
    <div className="space-y-3 pb-36">
      {/* Needs Restock Today Alert Card */}
      {stats.needsRestock.length > 0 && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 p-3.5 space-y-2.5 shadow-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-amber-200 text-amber-900 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-amber-950">{t.stock.needsRestock}</h2>
                <p className="text-xs text-amber-800">
                  {stats.needsRestock.length} item{stats.needsRestock.length === 1 ? '' : 's'} at or
                  below alert level
                </p>
              </div>
            </div>
          </div>

          <a
            href={distributorOrderUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>{t.stock.sendOrder}</span>
          </a>
        </div>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-3 gap-2">
        <div className="bg-white rounded-xl border border-slate-200 p-2.5 text-center">
          <p className="text-[11px] font-semibold text-slate-500">{t.stock.totalProducts}</p>
          <p className="text-xl font-extrabold text-slate-900 tabular-nums">{stats.total}</p>
        </div>
        <div className="bg-amber-50 rounded-xl border border-amber-200 p-2.5 text-center">
          <p className="text-[11px] font-semibold text-amber-800">{t.stock.lowStock}</p>
          <p className="text-xl font-extrabold text-amber-700 tabular-nums">{stats.lowCount}</p>
        </div>
        <div className="bg-rose-50 rounded-xl border border-rose-200 p-2.5 text-center">
          <p className="text-[11px] font-semibold text-rose-800">{t.stock.outOfStock}</p>
          <p className="text-xl font-extrabold text-rose-700 tabular-nums">{stats.outCount}</p>
        </div>
      </div>

      {/* Search + Add Item */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.stock.searchPlaceholder}
            className="w-full min-h-[46px] pl-9 pr-3 rounded-xl bg-white border border-slate-300 focus:border-emerald-500 focus:outline-none text-sm"
          />
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[46px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t.stock.addItem.replace('+ ', '')}</span>
        </button>
      </div>

      {/* Filter Chips */}
      <div className="flex gap-2 overflow-x-auto pb-0.5">
        {(
          [
            { id: 'all', label: `${t.stock.all} (${stats.total})` },
            { id: 'low', label: `${t.stock.lowStock} (${stats.lowCount})` },
            { id: 'out', label: `${t.stock.outOfStock} (${stats.outCount})` },
          ] as Array<{ id: StockFilter; label: string }>
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => setFilter(chip.id)}
            className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold border shrink-0 transition ${
              filter === chip.id
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Product List */}
      <div className="space-y-2">
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
            <Package className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-600">No products match this filter.</p>
          </div>
        ) : (
          filteredProducts.map((product) => {
            const isOut = product.trackStock && product.stock === 0;
            const isLow =
              product.trackStock && product.stock > 0 && product.stock <= product.lowStockAlert;
            return (
              <div
                key={product.barcode}
                className={`bg-white rounded-2xl border p-3.5 space-y-2.5 shadow-xs ${
                  isOut
                    ? 'border-rose-300 bg-rose-50/30'
                    : isLow
                      ? 'border-amber-300 bg-amber-50/30'
                      : 'border-slate-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 truncate">{product.name}</h3>
                      {isOut && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                          Out of Stock
                        </span>
                      )}
                      {isLow && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-bold">
                          Low Stock
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono">
                      {product.barcode}
                      {product.category ? ` • ${product.category}` : ''}
                    </p>
                  </div>

                  <p className="text-base font-extrabold text-emerald-700 tabular-nums shrink-0">
                    {formatINR(product.price)}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustStock(product.barcode, -1, 'manual')}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 flex items-center justify-center"
                      aria-label="Decrease stock"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <div className="px-2.5 text-center">
                      <p className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {product.stock}
                      </p>
                      <p className="text-[10px] text-slate-500">Alert ≤ {product.lowStockAlert}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => adjustStock(product.barcode, 1, 'manual')}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 flex items-center justify-center"
                      aria-label="Increase stock"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      className="min-h-[40px] px-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(product)}
                      className="min-h-[40px] min-w-[40px] rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center"
                      aria-label="Delete product"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                {editingProduct ? 'Edit Product' : 'Add New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Barcode (leave blank to auto-generate SKU)
                </label>
                <input
                  type="text"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  disabled={Boolean(editingProduct)}
                  placeholder="8901719101014"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 disabled:bg-slate-100 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Tata Tea Gold 250g"
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Stock Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Low Alert
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={lowStockAlert}
                    onChange={(e) => setLowStockAlert(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl border border-slate-300 text-sm font-bold tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Category (optional)
                </label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Biscuits, Staples, Dairy..."
                  className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <label className="flex items-center gap-2.5 py-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={trackStock}
                  onChange={(e) => setTrackStock(e.target.checked)}
                  className="w-5 h-5 rounded accent-emerald-600"
                />
                <span className="text-sm font-medium text-slate-700">
                  Track stock & show low-stock alerts
                </span>
              </label>

              <button
                type="submit"
                className="w-full min-h-[48px] rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-base"
              >
                {editingProduct ? 'Save Changes' : 'Add Product'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
