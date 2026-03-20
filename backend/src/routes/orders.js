// src/routes/orders.js
import { Router } from 'express';
import { supabase } from '../db.js';
import { orderSchema } from '../schemas.js';

const router = Router();

// ── POST /api/orders ────────────────────────────────────────────
router.post('/', async (req, res, next) => {
  try {
    const parsed = orderSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Буруу өгөгдөл', details: parsed.error.flatten() });
    }

    const { name, email, phone, payment, items } = parsed.data;

    // 1. Verify item prices from DB (never trust client prices)
    const ids = items.map(i => i.id);
    const { data: dbBooks, error: fetchErr } = await supabase
      .from('books')
      .select('id, price')
      .in('id', ids);

    if (fetchErr) throw fetchErr;

    // Build price map from DB
    const priceMap = Object.fromEntries(dbBooks.map(b => [b.id, b.price]));

    // Validate each item and compute server-side total
    const verifiedItems = items.map(item => {
      const dbPrice = priceMap[item.id];
      if (!dbPrice) throw Object.assign(new Error(`Ном олдсонгүй: id=${item.id}`), { status: 400 });
      return { id: item.id, title: item.title, price: dbPrice };
    });

    const total = verifiedItems.reduce((sum, i) => sum + i.price, 0);

    // 2. Insert order
    const { data: order, error: insertErr } = await supabase
      .from('orders')
      .insert({ name, email, phone: phone || null, payment, items: verifiedItems, total, status: 'pending' })
      .select()
      .single();

    if (insertErr) throw insertErr;

    res.status(201).json({ message: 'Захиалга амжилттай', orderId: order.id, total });
  } catch (err) {
    next(err);
  }
});

export default router;
