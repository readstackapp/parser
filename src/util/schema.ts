import {z} from 'zod'

export const parserSchema = z.strictObject({
  title: z.string(),
  markdown: z.string(),
  meta: z.strictObject({
    domain: z.string().nullable(),
    codeLanguages: z.array(z.string()),
    readingTimeInSeconds: z.number(),
    processedAt: z.string(),
    url: z.string(),
    ogImage: z.string().nullable(),
    ogDescription: z.string().nullable(),
  }),
})

export type ParserOutput = z.infer<typeof parserSchema>
