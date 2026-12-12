import { z } from 'zod';
import { CHAT_LIMITS } from '@shared/config/constants';

export const threadIdParamsSchema = z.object({
  threadId: z.uuid('Invalid conversation id.'),
});

export const askQuestionSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, 'Type a question.')
    .max(CHAT_LIMITS.QUESTION_MAX_LENGTH, 'This question is too long.'),
});

export const renameThreadSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title.').max(CHAT_LIMITS.THREAD_TITLE_MAX_LENGTH),
});

export type ThreadIdParams = z.infer<typeof threadIdParamsSchema>;
export type AskQuestionBody = z.infer<typeof askQuestionSchema>;
export type RenameThreadBody = z.infer<typeof renameThreadSchema>;
