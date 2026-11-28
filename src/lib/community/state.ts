import "server-only";
import { z } from "zod";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import { addressSchema, idSchema } from "@/lib/domain/schemas";

const reviewSchema = z.object({
  id: z.uuid(),
  buyer: z.uuid(),
  item: idSchema,
  rating: z.int().min(1).max(5),
  text: z.string().min(1).max(1000),
  status: z.enum(["pending", "published", "hidden"]),
  created: z.iso.datetime(),
});
const reportSchema = z.object({
  id: z.uuid(),
  user: z.uuid(),
  address: addressSchema,
  reason: z.enum(["incorrect", "consent", "inappropriate", "other"]),
  text: z.string().min(1).max(1000),
  created: z.iso.datetime(),
  closed: z.boolean(),
  resolution: z.string().max(500).optional(),
  moderator: z.uuid().optional(),
});
const storyText = z.object({
  title: z.string().trim().min(1).max(100),
  summary: z.string().trim().min(1).max(240),
  body: z.string().trim().min(1).max(5000),
});
export const storySchema = z.object({
  id: z.uuid(),
  en: storyText,
  am: storyText,
  published: z.boolean(),
  featured: z.boolean(),
  editedBy: z.uuid(),
  updated: z.iso.datetime(),
});
const schema = z.object({
  saved: z.record(
    z.uuid(),
    z
      .array(z.string().regex(/^(practice|product)\/[a-zA-Z0-9_-]{1,80}$/))
      .max(150),
  ),
  reviews: z.array(reviewSchema),
  reports: z.array(reportSchema),
  stories: z.array(storySchema),
});
export type CommunityState = z.infer<typeof schema>;
const initial = (): CommunityState => ({
  saved: {},
  reviews: [],
  reports: [],
  stories: [],
});
export const community = () => readPrivateState("community", schema, initial);
export const updateCommunity = <T>(f: (s: CommunityState) => T) =>
  updatePrivateState("community", schema, initial, f);
