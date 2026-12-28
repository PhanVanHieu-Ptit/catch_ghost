import { z } from 'zod';
import type { MiniStoryCatalog, MiniStoryProgress } from '@da-hanh/shared';
import defaults from './mini2d-story.default.json' with { type: 'json' };
import { mini2dConfig } from './mini2d.js';
const id = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const text = z.strictObject({
  vi: z.string().trim().min(1).max(2000),
  en: z.string().trim().min(1).max(2000),
});
const line = z.strictObject({ speaker: id, text });
const relic = z.enum(['bell', 'ticket', 'cup']);
export const mini2dStorySchema = z
  .strictObject({
    version: z.literal('mini2d-story-1'),
    cast: z
      .array(z.strictObject({ id, name: text, role: text }))
      .min(1)
      .max(12),
    chapters: z
      .array(
        z.strictObject({
          id,
          title: text,
          hook: text,
          briefing: z.array(line).min(1).max(5),
          requiredRelic: relic,
          operation: z.strictObject({
            position: z.strictObject({
              x: z.number().finite().min(0).max(mini2dConfig.map.width),
              y: z.number().finite().min(0).max(mini2dConfig.map.height),
            }),
            seconds: z.number().finite().min(1).max(8),
            escapeSeconds: z.number().finite().min(20).max(90),
            warningSeconds: z.number().finite().min(1).max(5),
            chaseSpeedFactor: z.number().finite().min(1).max(1.5),
            title: text,
            objective: text,
            transmission: text,
            response: text,
          }),
          clues: z.array(z.strictObject({ id, relic, title: text, text })).length(3),
          radio: z
            .array(
              line.extend({
                id,
                trigger: z.enum(['time', 'alert', 'hide']),
                at: z.number().finite().min(0).max(179),
              }),
            )
            .max(8),
          debrief: text,
          setback: text,
          choices: z.array(z.strictObject({ id, label: text, consequence: text })).length(2),
        }),
      )
      .length(6),
    finales: z
      .array(z.strictObject({ id: z.enum(['home', 'waiting', 'sealed']), title: text, text }))
      .length(3),
  })
  .superRefine((c, ctx) => {
    const ids = [
      ...c.cast.map((x) => x.id),
      ...c.chapters.flatMap((x) => [
        x.id,
        ...x.clues.map((y) => y.id),
        ...x.radio.map((y) => y.id),
        ...x.choices.map((y) => y.id),
      ]),
      ...c.finales.map((x) => x.id),
    ];
    if (new Set(ids).size !== ids.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate story ID' });
    const cast = new Set(c.cast.map((x) => x.id));
    for (const ch of c.chapters) {
      if (new Set(ch.clues.map((x) => x.relic)).size !== 3)
        ctx.addIssue({ code: 'custom', message: 'Each chapter needs one clue per relic kind' });
      for (const l of [...ch.briefing, ...ch.radio])
        if (!cast.has(l.speaker)) ctx.addIssue({ code: 'custom', message: 'Unknown speaker' });
    }
  });
export const mini2dStory: MiniStoryCatalog = mini2dStorySchema.parse(defaults);
const chapterIds = mini2dStory.chapters.map((x) => x.id);
const radioIds = new Set(mini2dStory.chapters.flatMap((x) => x.radio.map((y) => y.id)));
const clueIds = new Set(mini2dStory.chapters.flatMap((x) => x.clues.map((y) => y.id)));
export const mini2dStorySaveSchema = z
  .strictObject({
    version: z.literal(1),
    completed: z.array(id).max(6),
    clues: z.array(id).max(18),
    radio: z.array(id).max(18),
    choices: z.record(id, id).refine((x) => Object.keys(x).length <= 6),
  })
  .superRefine((s, ctx) => {
    if (
      s.completed.some((x, i) => x !== chapterIds[i]) ||
      new Set(s.clues).size !== s.clues.length ||
      s.clues.some((x) => !clueIds.has(x))
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid story progress' });
    if (new Set(s.radio).size !== s.radio.length || s.radio.some((x) => !radioIds.has(x)))
      ctx.addIssue({ code: 'custom', message: 'Invalid radio archive' });
    if (
      Object.keys(s.choices).length !== s.completed.length ||
      s.completed.some(
        (id) =>
          !mini2dStory.chapters
            .find((x) => x.id === id)!
            .choices.some((x) => x.id === s.choices[id]),
      )
    )
      ctx.addIssue({ code: 'custom', message: 'Invalid story decision' });
  });
export function parseMiniStorySave(value: unknown): MiniStoryProgress {
  return mini2dStorySaveSchema.parse(value);
}
