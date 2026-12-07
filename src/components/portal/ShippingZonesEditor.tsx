import { useState } from 'react';
import { Plus, Trash2, Truck } from 'lucide-react';
import { JORDAN_CITIES } from '../../data/seedData.ts';
import { Language, ShippingZone } from '../../types/optics.ts';

interface ShippingZonesEditorProps {
  lang: Language;
  zones: ShippingZone[];
  onSaveZones: (nextZones: ShippingZone[]) => Promise<void>;
}

export function ShippingZonesEditor({ lang, zones, onSaveZones }: ShippingZonesEditorProps) {
  const [zoneName, setZoneName] = useState('');
  const [selectedCities, setSelectedCities] = useState<string[]>(['Amman']);
  const [price, setPrice] = useState<number>(2.5);
  const [minDays, setMinDays] = useState<number>(1);
  const [maxDays, setMaxDays] = useState<number>(2);

  const toggleCity = (city: string) => {
    setSelectedCities((prev) =>
      prev.includes(city) ? prev.filter((c) => c !== city) : [...prev, city]
    );
  };

  const handleAddZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!zoneName.trim() || selectedCities.length === 0) return;
    const nextZone: ShippingZone = {
      id: `zone_${Date.now().toString(36)}`,
      name: zoneName.trim(),
      cities: selectedCities,
      price: Number(price),
      estimatedDaysMin: Math.max(1, Number(minDays)),
      estimatedDaysMax: Math.max(Number(minDays), Number(maxDays)),
    };
    await onSaveZones([...zones, nextZone]);
    setZoneName('');
  };

  return (
    <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-[#0B4A6F] flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#FF6845]" />
            <span>
              {lang === 'ar'
                ? 'مناطق التوصيل ورسوم الشحن'
                : 'Shipping Zones & Delivery Windows'}
            </span>
          </h2>
          <p className="text-xs text-zinc-600 mt-0.5">
            {lang === 'ar'
              ? 'أضف أو عدّل مناطق التوصيل عبر المحافظات الأردنية وتكلفة الشحن بالدينار.'
              : 'Configure city coverage, shipping rates in JOD, and estimated delivery windows.'}
          </p>
        </div>
      </div>

      {/* Existing Zones */}
      <div className="space-y-2.5">
        {zones.length === 0 ? (
          <p className="text-xs text-zinc-600">
            No custom shipping zones configured yet (default 3.500 JOD applies).
          </p>
        ) : (
          zones.map((z) => (
            <div
              key={z.id}
              className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 text-xs"
            >
              <div>
                <p className="font-semibold text-zinc-900">{z.name}</p>
                <p className="text-zinc-600">
                  {z.cities.join(', ')} · {z.estimatedDaysMin}–{z.estimatedDaysMax} days
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono font-semibold text-[#0B4A6F] tabular-nums">
                  {z.price.toFixed(3)} JOD
                </span>
                <button
                  type="button"
                  onClick={() => onSaveZones(zones.filter((item) => item.id !== z.id))}
                  className="text-red-600 hover:underline inline-flex items-center cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Zone Form */}
      <form
        onSubmit={handleAddZone}
        className="bg-zinc-50 border border-zinc-200 rounded-xl p-4 space-y-3"
      >
        <p className="text-xs font-semibold text-[#0B4A6F]">
          {lang === 'ar' ? 'إضافة منطقة شحن جديدة' : 'Add Shipping Zone'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={zoneName}
            onChange={(e) => setZoneName(e.target.value)}
            placeholder="Zone Name (e.g. Northern Jordan)"
            className="sm:col-span-2 px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs"
          />
          <div>
            <input
              type="number"
              step="0.1"
              min={0}
              required
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
              placeholder="Fee (JOD)"
              className="w-full px-3 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              value={minDays}
              onChange={(e) => setMinDays(Number(e.target.value))}
              className="w-1/2 px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
              title="Min days"
            />
            <span className="text-xs text-zinc-500">–</span>
            <input
              type="number"
              min={1}
              value={maxDays}
              onChange={(e) => setMaxDays(Number(e.target.value))}
              className="w-1/2 px-2.5 py-2 bg-white border border-zinc-200 rounded-lg text-xs font-mono"
              title="Max days"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-1">
          {JORDAN_CITIES.map((city) => (
            <label
              key={city}
              className="flex items-center gap-1.5 text-xs text-zinc-700 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedCities.includes(city)}
                onChange={() => toggleCity(city)}
              />
              <span>{city}</span>
            </label>
          ))}
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B4A6F] text-white text-xs font-semibold hover:bg-[#083854] cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{lang === 'ar' ? 'حفظ المنطقة' : 'Save Shipping Zone'}</span>
        </button>
      </form>
    </div>
  );
}
