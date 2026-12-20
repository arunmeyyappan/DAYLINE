/**
 * Shared schema options: timestamps, no __v, and a consistent `id` field.
 * Kept as a plain object with literal types so Mongoose can infer generics.
 */
export const baseSchemaOptions = {
  timestamps: true as const,
  versionKey: false as const,
  toJSON: {
    virtuals: false as const,
    transform: (_doc: unknown, ret: Record<string, unknown>) => {
      if (ret._id) {
        ret.id = String(ret._id);
        delete ret._id;
      }
      delete ret.passwordHash;
      return ret;
    },
  },
};
