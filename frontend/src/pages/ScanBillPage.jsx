import { useState, useMemo, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, Camera, Plus, Trash2, CheckCircle2, ExternalLink, X } from 'lucide-react';
import { api, formatPaise, toPaise } from '../api/client';
import { useAuth } from '../context/AuthContext';
import scanIllustration from '../assets/images/scan-illustration.png';

export default function ScanBillPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [merchant, setMerchant] = useState('');
  const [items, setItems] = useState([]);
  const [taxRupees, setTaxRupees] = useState('0');
  const [tipRupees, setTipRupees] = useState('0');
  const [category, setCategory] = useState('food');
  const [groupId, setGroupId] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');
  const [scanning, setScanning] = useState(false);
  const [engineUsed, setEngineUsed] = useState('');
  const [error, setError] = useState('');

  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      return setError('Camera API is not supported in this browser. Please upload an image instead.');
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 50);
    } catch {
      setError('Could not access camera. Please allow camera permission or upload an image.');
    }
  };

  const { data: friendsData } = useQuery({
    queryKey: ['friends'],
    queryFn: async () => (await api.get('/friends')).data,
  });

  const { data: groupsData } = useQuery({
    queryKey: ['groups'],
    queryFn: async () => (await api.get('/groups')).data,
  });

  const people = useMemo(() => {
    if (groupId) {
      const grp = (groupsData?.groups || []).find((g) => g._id === groupId);
      if (grp) return grp.members;
    }
    const map = new Map();
    if (user) map.set(user._id, user);
    (friendsData?.friends || []).forEach((f) => map.set(f._id, f));
    return Array.from(map.values());
  }, [groupId, groupsData, friendsData, user]);

  const scanFile = async (file) => {
    if (!file) return;
    setError('');
    setScanning(true);

    try {
      const formData = new FormData();
      formData.append('bill', file);
      const { data } = await api.post('/ocr/scan-bill', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setMerchant(data.merchant || 'Restaurant Bill');
      setEngineUsed(data.engine || '');
      setReceiptUrl(data.receiptUrl || '');
      setTaxRupees(((data.tax || 0) / 100).toFixed(2));
      setItems(
        (data.items || []).map((it) => ({
          name: it.name,
          priceRupees: ((it.price || 0) / 100).toFixed(2),
          assignedTo: user ? [user._id] : [],
        }))
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to scan bill');
    } finally {
      setScanning(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (file) scanFile(file);
  };

  const captureFromCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    stopCamera();

    canvas.toBlob(
      (blob) => {
        if (blob) {
          const file = new File([blob], `bill-${Date.now()}.jpg`, { type: 'image/jpeg' });
          scanFile(file);
        }
      },
      'image/jpeg',
      0.92
    );
  };

  const toggleItemAssignee = (idx, uid) => {
    setItems((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const exists = item.assignedTo.includes(uid);
        return {
          ...item,
          assignedTo: exists
            ? item.assignedTo.filter((x) => x !== uid)
            : [...item.assignedTo, uid],
        };
      })
    );
  };

  const totalPaise = useMemo(() => {
    const itemsSum = items.reduce((acc, it) => acc + toPaise(it.priceRupees), 0);
    return itemsSum + toPaise(taxRupees) + toPaise(tipRupees);
  }, [items, taxRupees, tipRupees]);

  const saveExpense = useMutation({
    mutationFn: (payload) => api.post('/expenses', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expenses'] });
      queryClient.invalidateQueries({ queryKey: ['balances'] });
      navigate('/');
    },
    onError: (err) => {
      setError(err.response?.data?.message || 'Failed to save itemized expense');
    },
  });

  const handleSave = (e) => {
    e.preventDefault();
    setError('');
    if (!items.length) {
      return setError('Add or scan at least one item');
    }

    const formattedItems = items.map((it) => ({
      name: it.name,
      qty: 1,
      price: toPaise(it.priceRupees),
      assignedTo: it.assignedTo,
    }));

    saveExpense.mutate({
      description: merchant || 'Restaurant Bill',
      totalAmount: totalPaise,
      groupId: groupId || null,
      category,
      receiptUrl,
      splitType: 'itemized',
      items: formattedItems,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
          Scan Restaurant Bill
        </h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Scan with your camera or upload from your gallery, then assign items to friends
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-medium">
          {error}
        </div>
      )}

      {/* Upload / Live Camera Box */}
      <div className="bg-white rounded-3xl border-2 border-dashed border-teal-200 hover:border-teal-400 transition p-8 text-center shadow-[0_8px_30px_rgb(15,23,42,0.03)]">
        {cameraOpen ? (
          <div className="space-y-4 max-w-md mx-auto">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full rounded-2xl bg-slate-900 aspect-video object-cover shadow-md"
            />
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={captureFromCamera}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 text-white font-bold text-sm flex items-center gap-2 shadow-md cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                Capture & Scan
              </button>
              <button
                type="button"
                onClick={stopCamera}
                className="px-4 py-2.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <img
              src={scanIllustration}
              alt="Scan restaurant receipt"
              className="w-36 h-28 object-contain rounded-2xl"
            />
            <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
              <button
                type="button"
                onClick={startCamera}
                disabled={scanning}
                className="px-5 py-2.5 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 text-white font-bold text-sm flex items-center gap-2 shadow-md shadow-teal-500/20 cursor-pointer disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
                Open Camera
              </button>

              <label className="px-5 py-2.5 rounded-full bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-700 font-bold text-sm flex items-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                {scanning ? 'Scanning receipt...' : 'Upload from Gallery'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  disabled={scanning}
                  className="hidden"
                />
              </label>
            </div>
            <span className="text-xs text-slate-400">PNG, JPG up to 8MB</span>
          </div>
        )}

        {(engineUsed || receiptUrl) && (
          <div className="mt-4 flex items-center justify-center gap-3 text-xs">
            {engineUsed && <span className="text-teal-600 font-bold">Parsed with {engineUsed}</span>}
            {receiptUrl && (
              <a
                href={receiptUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-slate-600 hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Receipt uploaded to Cloudinary
              </a>
            )}
          </div>
        )}
      </div>

      {/* Editable Items Form */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-3xl border border-slate-200/70 shadow-[0_8px_30px_rgb(15,23,42,0.04)] p-6 space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">
              Restaurant / Title
            </label>
            <input
              type="text"
              required
              value={merchant}
              onChange={(e) => setMerchant(e.target.value)}
              placeholder="Spice Garden"
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/40"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tax (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={taxRupees}
              onChange={(e) => setTaxRupees(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Tip (₹)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={tipRupees}
              onChange={(e) => setTipRupees(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">Group</label>
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
            >
              <option value="">No group</option>
              {(groupsData?.groups || []).map((g) => (
                <option key={g._id} value={g._id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="font-bold text-slate-900">Bill Items ({items.length})</h2>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-1 rounded-full border border-slate-200 text-xs font-semibold bg-slate-50 capitalize"
            >
              {['food', 'travel', 'utilities', 'entertainment', 'shopping', 'other'].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() =>
              setItems((prev) => [
                ...prev,
                { name: 'New Item', priceRupees: '0.00', assignedTo: user ? [user._id] : [] },
              ])
            }
            className="px-3.5 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Item
          </button>
        </div>

        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-[#f8fafc] border border-slate-200/70 space-y-3"
            >
              <div className="flex flex-wrap gap-3 items-center">
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                    )
                  }
                  className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm"
                />
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={item.priceRupees}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((x, i) => (i === idx ? { ...x, priceRupees: e.target.value } : x))
                    )
                  }
                  className="w-28 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-sm text-right tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 items-center">
                <span className="text-xs font-medium text-slate-500">Shared by:</span>
                {people.map((p) => {
                  const active = item.assignedTo.includes(p._id);
                  return (
                    <button
                      type="button"
                      key={p._id}
                      onClick={() => toggleItemAssignee(idx, p._id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border cursor-pointer transition ${
                        active
                          ? 'bg-teal-600 text-white border-teal-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-4 border-t border-slate-100">
          <div>
            <span className="text-xs font-semibold text-slate-500">
              Grand Total (Items + Tax + Tip)
            </span>
            <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
              {formatPaise(totalPaise)}
            </p>
          </div>
          <button
            type="submit"
            disabled={saveExpense.isPending || items.length === 0}
            className="px-6 py-3 rounded-full bg-gradient-to-r from-teal-600 to-emerald-500 hover:from-teal-700 hover:to-emerald-600 text-white font-bold text-sm shadow-md shadow-teal-500/20 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saveExpense.isPending ? 'Saving...' : 'Save Split Expense'}
          </button>
        </div>
      </form>
    </div>
  );
}
