import { z } from 'zod';

export const documentIdParamsSchema = z.object({
  documentId: z.string().regex(/^[a-f0-9]{24}$/i, 'Invalid document id.'),
});

export type DocumentIdParams = z.infer<typeof documentIdParamsSchema>;
