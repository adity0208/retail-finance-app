import React, { useState, useContext } from 'react';
import { X, Camera, Tag, Cpu, Loader2 } from 'lucide-react';
import { compressImageToBase64 } from '../lib/imageUtils.js';
import { ToastContext } from '../App.jsx';

export default function AddItemModal({ onClose }) {
  const showToast = useContext(ToastContext);
  const [type, setType] = useState('clothing');
  const [photoPreview, setPhotoPreview] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);

  const [form, setForm] = useState({
    modelName: '',
    serialNumber: '',
    purchaseDate: '',
    warrantyPeriodInMonths: 0,
    photoData: '',
    gender: 'Men',
    size: 'M',
    costPrice: '',
    retailPrice: '',
    articleCode: '',
    category: 'Shirts',
    deviceCategory: 'Cooler',
  });

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;

    if (!f.type.startsWith('image/')) {
      showToast('Please select a valid image file', 'warn');
      return;
    }

    setIsCompressing(true);
    try {
      const compressed = await compressImageToBase64(f);
      setPhotoPreview(compressed);
      setForm((prev) => ({ ...prev, photoData: compressed }));
    } catch (err) {
      showToast(err.message || 'Image compression failed', 'error');
    } finally {
      setIsCompressing(false);
    }
  };

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const submit = async () => {
    try {
      if (type === 'clothing') {
        const costPriceInPaise = Math.round(parseFloat(form.costPrice || '0') * 100);
        const retailPriceInPaise = Math.round(parseFloat(form.retailPrice || '0') * 100);

        if (costPriceInPaise <= 0) {
          showToast('Cost price must be greater than zero', 'warn');
          return;
        }
        if (retailPriceInPaise < costPriceInPaise) {
          showToast('Retail price cannot be below cost price', 'warn');
          return;
        }

        const payload = {
          photoData: form.photoData || null,
          gender: form.gender,
          size: form.size,
          costPriceInPaise,
          retailPriceInPaise,
          articleCode: form.articleCode || undefined,
          quickLookupCode: form.articleCode || undefined,
          stockCount: 1,
          category: form.category || 'Shirts',
        };

        const { db } = await import('../lib/db.js');
        const item = await db.addClothing(payload);
        showToast(`✓ Added clothing: ${item.quickLookupCode || item.articleCode}`, 'success');
        window.dispatchEvent(new Event('inventory-updated'));
        onClose();
      } else {
        if (!form.serialNumber.trim()) {
          showToast('Serial number is required for electronics', 'warn');
          return;
        }
        const costPriceInPaise = Math.round(parseFloat(form.costPrice || '0') * 100);
        if (costPriceInPaise <= 0) {
          showToast('Acquisition cost must be greater than zero', 'warn');
          return;
        }

        const payload = {
          serialNumber: form.serialNumber.trim(),
          modelName: form.modelName,
          purchaseDate: form.purchaseDate,
          warrantyPeriodInMonths: Number(form.warrantyPeriodInMonths || 0),
          deviceCategory: form.deviceCategory || 'Cooler',
          costPriceInPaise,
          photoData: form.photoData || null,
        };

        const { db } = await import('../lib/db.js');
        const item = await db.addElectronics(payload);
        showToast(`✓ Added electronics: ${item.quickLookupCode || item.serialNumber}`, 'success');
        window.dispatchEvent(new Event('inventory-updated'));
        onClose();
      }
    } catch (err) {
      showToast(err.message || 'Failed to save item', 'error');
    }
  };

  const inputCls =
    'mt-1.5 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 outline-none transition focus:border-orange-600 focus:ring-1 focus:ring-orange-600';
  const labelCls = 'block text-xs font-bold text-stone-800';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-item-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-stone-300 bg-white shadow-2xl">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4 bg-stone-50">
          <div>
            <h2 id="add-item-title" className="text-base font-bold text-stone-900">
              Register New Inventory Item
            </h2>
            <p className="text-xs text-stone-600">
              Enter details for local IndexedDB catalog.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-stone-300 p-1.5 text-stone-500 transition hover:bg-stone-200 hover:text-stone-900"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto bg-white">
          
          {/* Classification tabs */}
          <div>
            <span className={labelCls}>Item Type</span>
            <div className="mt-1.5 grid grid-cols-2 gap-2 rounded-lg border border-stone-300 bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => setType('clothing')}
                className={`flex items-center justify-center gap-2 rounded-md py-2 text-xs font-bold transition ${
                  type === 'clothing'
                    ? 'bg-orange-600 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Tag className="h-3.5 w-3.5" />
                <span>Clothing Item</span>
              </button>
              <button
                type="button"
                onClick={() => setType('electronics')}
                className={`flex items-center justify-center gap-2 rounded-md py-2 text-xs font-bold transition ${
                  type === 'electronics'
                    ? 'bg-orange-600 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Cpu className="h-3.5 w-3.5" />
                <span>Electronics Device</span>
              </button>
            </div>
          </div>

          {/* Photo Dropzone */}
          <div>
            <div className="flex items-center justify-between">
              <span className={labelCls}>Product Image</span>
              <span className="text-[10px] text-orange-600 font-semibold">Auto-compressed ≤80 KB JPEG</span>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <label className="flex h-20 w-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-stone-300 bg-stone-50 text-stone-500 transition hover:border-orange-600 hover:bg-stone-100">
                <input
                  type="file"
                  accept="image/*"
                  onChange={onFile}
                  className="hidden"
                />
                {isCompressing ? (
                  <div className="flex items-center gap-2 text-xs text-orange-600 font-bold">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Compressing image...</span>
                  </div>
                ) : (
                  <>
                    <Camera className="h-4 w-4 text-stone-600" />
                    <span className="text-xs font-semibold text-stone-700">Upload Product Image</span>
                  </>
                )}
              </label>

              {photoPreview && (
                <div className="relative shrink-0">
                  <img
                    src={photoPreview}
                    alt="Preview"
                    className="h-20 w-20 rounded-lg border border-stone-300 object-cover"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Fields Grid */}
          <div className="grid gap-3 sm:grid-cols-2">
            {type === 'clothing' ? (
              <>
                <div>
                  <label className={labelCls}>Article Code (SKU)</label>
                  <input
                    className={inputCls}
                    placeholder="e.g. TSHIRT-001"
                    value={form.articleCode}
                    onChange={(e) => set('articleCode', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Category</label>
                  <select
                    className={inputCls}
                    value={form.category}
                    onChange={(e) => set('category', e.target.value)}
                  >
                    <option value="Undergarments">Undergarments</option>
                    <option value="Kurti">Kurti</option>
                    <option value="Jeans">Jeans</option>
                    <option value="Shirts">Shirts</option>
                    <option value="Sarees">Sarees</option>
                    <option value="Trousers">Trousers</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Gender</label>
                  <select
                    className={inputCls}
                    value={form.gender}
                    onChange={(e) => set('gender', e.target.value)}
                  >
                    <option value="Men">Men</option>
                    <option value="Women">Women</option>
                    <option value="Kids">Kids</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Size</label>
                  <select
                    className={inputCls}
                    value={form.size}
                    onChange={(e) => set('size', e.target.value)}
                  >
                    <option value="XS">XS</option>
                    <option value="S">S</option>
                    <option value="M">M</option>
                    <option value="L">L</option>
                    <option value="XL">XL</option>
                    <option value="XXL">XXL</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Cost Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={inputCls}
                    placeholder="0.00"
                    value={form.costPrice}
                    onChange={(e) => set('costPrice', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Retail Selling Price (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={inputCls}
                    placeholder="0.00"
                    value={form.retailPrice}
                    onChange={(e) => set('retailPrice', e.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className={labelCls}>Serial Number *</label>
                  <input
                    className={inputCls}
                    placeholder="e.g. SN-987654"
                    value={form.serialNumber}
                    onChange={(e) => set('serialNumber', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Model Name</label>
                  <input
                    className={inputCls}
                    placeholder="e.g. Symphony IceCube"
                    value={form.modelName}
                    onChange={(e) => set('modelName', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Purchase Date</label>
                  <input
                    type="date"
                    className={inputCls}
                    value={form.purchaseDate}
                    onChange={(e) => set('purchaseDate', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Warranty (Months)</label>
                  <input
                    type="number"
                    min="0"
                    className={inputCls}
                    placeholder="12"
                    value={form.warrantyPeriodInMonths}
                    onChange={(e) => set('warrantyPeriodInMonths', e.target.value)}
                  />
                </div>
                <div>
                  <label className={labelCls}>Device Category</label>
                  <select
                    className={inputCls}
                    value={form.deviceCategory}
                    onChange={(e) => set('deviceCategory', e.target.value)}
                  >
                    <option value="Cooler">Cooler</option>
                    <option value="Mobile">Mobile</option>
                    <option value="Appliance">Appliance</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Acquisition Cost (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className={inputCls}
                    placeholder="0.00"
                    value={form.costPrice}
                    onChange={(e) => set('costPrice', e.target.value)}
                  />
                </div>
              </>
            )}
          </div>

        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 border-t border-stone-200 px-6 py-3.5 bg-stone-50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 transition hover:bg-stone-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={isCompressing}
            className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-xs font-bold text-white transition hover:bg-orange-700 disabled:opacity-50"
          >
            {isCompressing ? 'Compressing Image...' : 'Save to Catalog'}
          </button>
        </div>

      </div>
    </div>
  );
}
