// src/schemas.js — Zod validation schemas
import { z } from 'zod';

// GET /api/books query params
export const booksQuerySchema = z.object({
  genre:  z.string().optional(),
  search: z.string().max(100).optional(),
  sort:   z.enum(['default', 'price-asc', 'price-desc', 'rating', 'title']).optional(),
  limit:  z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

// POST /api/orders body
export const orderSchema = z.object({
  name:    z.string().min(2).max(100),
  email:   z.string().email(),
  phone:   z.string().max(20).optional(),
  payment: z.enum(['QPay', 'SocialPay', 'Visa / MasterCard', 'Хаан Банк', 'Голомт Банк']),
  items:   z.array(
    z.object({
      id:    z.number().int().positive(),
      title: z.string(),
      price: z.number().int().positive(),
    })
  ).min(1, 'Захиалга хоосон байж болохгүй'),
});
