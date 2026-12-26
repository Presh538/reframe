/**
 * What a saved project looks like on the wire. No I/O, so the editor, the
 * routes and the tests share one definition.
 */
import { z } from 'zod'
import { ARTWORK_ID_PATTERN, EXPORT_FORMATS } from '@/lib/billing/export-rules'
import { AnimationPlanSchema } from '@/lib/custom-animation/schema'

/** How many projects a free account can keep and change. Pro has no limit. */
export const FREE_PROJECT_LIMIT = 3
/** How long a deleted project can be restored. */
export const PROJECT_RESTORE_DAYS = 30

export const MAX_SOURCE_BYTES = 10 * 1024 * 1024
export const MAX_COMPRESSED_BYTES = 2 * 1024 * 1024

const count = z.number().int().nonnegative()

const hex = z.string().regex(/^#[0-9a-f]{6}$/)

/** The parts of the editor that make up someone's work, not its view settings. */
export const ProjectStateSchema = z.object({
  version: z.literal(1),
  svgLayers: z.object({
    groups: count,
    paths: count,
    shapes: count,
    total: count,
    hasText: z.boolean(),
    viewBox: z.object({ width: z.number().finite(), height: z.number().finite() }),
  }),
  artworkId: z.string().regex(ARTWORK_ID_PATTERN).nullable(),
  activePresetId: z.string().regex(/^[a-z0-9-]{1,64}$/).nullable(),
  customAnimationPlan: AnimationPlanSchema.nullable(),
  params: z.object({
    speed: z.number().min(0.1).max(10),
    delay: z.number().min(0).max(10),
    loop: z.enum(['once', 'loop', 'bounce']),
    direction: z.enum(['in', 'out', 'in-out']),
    scope: z.enum(['all', 'groups', 'paths']),
    easing: z.enum(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'spring', 'back', 'snappy']),
  }),
  /** Missing from projects saved before the Artwork tab. */
  artwork: z.object({
    background: hex.nullable(),
    padding: z.number().min(0).max(50),
    colors: z.record(hex, hex).refine(colors => Object.keys(colors).length <= 1000, { message: 'Too many colours' }),
  }).optional(),
  format: z.enum(EXPORT_FORMATS),
  isFragmented: z.boolean(),
}).refine(state => !(state.activePresetId && state.customAnimationPlan), {
  message: 'A project uses a preset or a custom animation, not both',
}).refine(state => !JSON.stringify(state).includes('\\u0000'), {
  message: 'Postgres cannot store a NUL character',
})
export type ProjectState = z.infer<typeof ProjectStateSchema>

const name = z.string()
  // Postgres cannot store a NUL, and the rest have no place in a name.
  .transform(value => value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim())
  .pipe(z.string().min(1).max(120))

/** Gzipped SVG as base64, which keeps a save under the platform's body limit. */
const source = z.string().min(1).max(Math.ceil(MAX_COMPRESSED_BYTES / 3) * 4)

/** The editor picks the id, so a create that is retried cannot make a copy. */
export const CreateProjectSchema = z.object({
  id: z.string().uuid(),
  name,
  source,
  state: ProjectStateSchema,
})

export const SaveProjectSchema = z.object({
  /** The revision this change was made from. */
  revision: z.number().int().positive(),
  name: name.optional(),
  source: source.optional(),
  state: ProjectStateSchema.optional(),
}).refine(body => body.name !== undefined || body.source !== undefined || body.state !== undefined, {
  message: 'Nothing to save',
})

export type ProjectSummary = {
  id: string
  name: string
  revision: number
  createdAt: string
  updatedAt: string
  /** False when a free account holds more projects than it can change. */
  editable: boolean
}
export type ProjectDetail = ProjectSummary & { source: string; state: ProjectState }
