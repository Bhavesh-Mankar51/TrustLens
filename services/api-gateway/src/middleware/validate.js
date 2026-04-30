import { z } from 'zod';

const TransactionSchema = z.object({
  amount:    z.number().positive(),
  currency:  z.string().length(3).default('INR'),
  merchant:  z.string().min(1).max(200),
  category:  z.string().min(1).max(100),
  device_id: z.string().min(1).max(200),
  ip:        z.string().optional(),
  location:  z.object({
    lat: z.number().min(-90).max(90),
    lon: z.number().min(-180).max(180),
  }).optional(),
  timestamp: z.string().datetime().optional(),
});

export function validateTransaction(req, res, next) {
  const result = TransactionSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error:   'Validation failed',
      details: result.error.flatten().fieldErrors,
    });
  }
  req.validatedBody = result.data;
  next();
}
