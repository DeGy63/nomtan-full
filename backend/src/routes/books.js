// src/routes/books.js
import { Router } from 'express';
import { supabase } from '../db.js';
import { booksQuerySchema } from '../schemas.js';

const router = Router();

// ── GET /api/books ──────────────────────────────────────────────
// Query params: genre, search, sort, limit, offset
router.get('/', async (req, res, next) => {
  try {
    const parsed = booksQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Буруу параметр', details: parsed.error.flatten() });
    }

    const { genre, search, sort, limit, offset } = parsed.data;

    let query = supabase
      .from('books')
      .select('*', { count: 'exact' })
      .range(offset, offset + limit - 1);

    // Filter by genre
    if (genre && genre !== 'all') {
      query = query.eq('genre', genre);
    }

    // Full-text search on title + author
    if (search) {
      query = query.or(
        `title.ilike.%${search}%,author.ilike.%${search}%`
      );
    }

    // Sort
    switch (sort) {
      case 'price-asc':  query = query.order('price',  { ascending: true  }); break;
      case 'price-desc': query = query.order('price',  { ascending: false }); break;
      case 'rating':     query = query.order('rating', { ascending: false }); break;
      case 'title':      query = query.order('title',  { ascending: true  }); break;
      default:           query = query.order('id',     { ascending: true  }); break;
    }

    const { data, error, count } = await query;
    if (error) throw error;

    res.json({ data, total: count, limit, offset });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/books/:id ──────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) {
      return res.status(400).json({ error: 'Буруу id' });
    }

    const { data, error } = await supabase
      .from('books')
      .select('*')
      .eq('id', id)
      .single();

    if (error?.code === 'PGRST116') {
      return res.status(404).json({ error: 'Ном олдсонгүй' });
    }
    if (error) throw error;

    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
