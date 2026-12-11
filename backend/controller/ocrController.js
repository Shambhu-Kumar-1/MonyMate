import crypto from 'crypto';
import Tesseract from 'tesseract.js';

async function uploadToCloudinary(buffer, mimeType) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return '';

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'monymate-receipts';
  const signature = crypto
    .createHash('sha1')
    .update(`folder=${folder}&timestamp=${timestamp}${apiSecret}`)
    .digest('hex');

  const form = new FormData();
  form.append('file', `data:${mimeType || 'image/jpeg'};base64,${buffer.toString('base64')}`);
  form.append('api_key', apiKey);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const resp = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: form,
  });
  if (!resp.ok) return '';
  const data = await resp.json();
  return data.secure_url || '';
}

function parseReceiptText(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items = [];
  let tax = 0;
  let total = 0;
  const merchant = lines[0] || 'Restaurant Bill';
  const lineRegex = /^(.+?)\s+(?:₹|Rs\.?|INR)?\s*(\d+(?:[.,]\d{1,2})?)\s*$/i;

  for (const line of lines.slice(1)) {
    const match = line.match(lineRegex);
    if (!match) continue;

    const label = match[1].replace(/[-–:]+$/, '').trim();
    const amountPaise = Math.round(parseFloat(match[2].replace(',', '.')) * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) continue;

    const lower = label.toLowerCase();
    if (/(subtotal|sub total|net amount)/i.test(lower)) continue;
    if (/(grand total|total amount|total|payable|amount due)/i.test(lower)) {
      total = amountPaise;
      continue;
    }
    if (/(gst|cgst|sgst|tax|vat|service charge)/i.test(lower)) {
      tax += amountPaise;
      continue;
    }

    if (label.length >= 2) {
      items.push({ name: label, qty: 1, price: amountPaise });
    }
  }

  const itemsSum = items.reduce((acc, i) => acc + i.price, 0);
  if (!total) total = itemsSum + tax;

  return { merchant, items, tax, total };
}

async function parseWithGemini(buffer, mimeType) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const base64 = buffer.toString('base64');
  const prompt = `Extract the restaurant bill into strict JSON with all monetary values in integer paise (1 rupee = 100 paise).
Schema:
{
  "merchant": "string",
  "items": [{ "name": "string", "qty": 1, "price": 25000 }],
  "tax": 1250,
  "total": 26250
}`;

  const resp = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType || 'image/jpeg', data: base64 } },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    }
  );

  if (!resp.ok) return null;
  const data = await resp.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  return JSON.parse(text);
}

export async function scanBill(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please upload a bill image' });
    }

    const [receiptUrl, geminiResult] = await Promise.all([
      uploadToCloudinary(req.file.buffer, req.file.mimetype).catch(() => ''),
      parseWithGemini(req.file.buffer, req.file.mimetype).catch(() => null),
    ]);

    if (geminiResult && Array.isArray(geminiResult.items)) {
      return res.json({
        engine: 'gemini-vision',
        receiptUrl,
        merchant: geminiResult.merchant || 'Restaurant Bill',
        items: geminiResult.items,
        tax: Number(geminiResult.tax || 0),
        total: Number(geminiResult.total || 0),
      });
    }

    const { data } = await Tesseract.recognize(req.file.buffer, 'eng');
    const parsed = parseReceiptText(data.text || '');

    res.json({
      engine: 'tesseract-ocr',
      receiptUrl,
      ...parsed,
      rawText: data.text,
    });
  } catch (err) {
    res.status(500).json({ message: `Bill scan failed: ${err.message}` });
  }
}
