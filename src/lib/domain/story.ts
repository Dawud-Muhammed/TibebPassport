import {
  addressSchema,
  cooperativeSchema,
  craftItemSchema,
  makerSchema,
  storyDocumentSchema,
} from "./schemas";
import type {
  CraftItem,
  Cooperative,
  Maker,
  StoryDocument,
  Vouch,
} from "./types";

type StoryInput = {
  item: CraftItem;
  maker: Maker;
  cooperative: Cooperative;
  origin: string;
  assetAddress: string;
  vouch?: Vouch;
};

export function buildStoryDocument(input: StoryInput): StoryDocument {
  const item = craftItemSchema.parse(input.item);
  const maker = makerSchema.parse(input.maker);
  const cooperative = cooperativeSchema.parse(input.cooperative);
  if (item.makerId !== maker.id || item.cooperativeId !== cooperative.id) {
    throw new Error("The maker and cooperative must match this item.");
  }
  const origin = new URL(input.origin).origin;
  const image = new URL(item.image, origin);
  if (image.origin !== origin)
    throw new Error("The craft image must be hosted on the passport site.");
  const assetAddress = addressSchema.parse(input.assetAddress);
  const imageType = image.pathname.endsWith(".svg")
    ? "image/svg+xml"
    : image.pathname.endsWith(".png")
      ? "image/png"
      : /\.jpe?g$/i.test(image.pathname)
        ? "image/jpeg"
        : "image/webp";
  return storyDocumentSchema.parse({
    name: item.title.en,
    symbol: "TIBEB",
    description: item.story.en,
    image: image.href,
    external_url: new URL(`/p/${assetAddress}`, origin).href,
    attributes: [
      { trait_type: "Craft", value: item.craft.en },
      { trait_type: "Maker", value: maker.firstName.en },
      { trait_type: "Region", value: maker.region.en },
      { trait_type: "Materials", value: item.materials.en },
    ],
    properties: {
      category: "image",
      files: [{ uri: image.href, type: imageType }],
    },
    tibeb: {
      schemaVersion: 1,
      sampleData: item.sampleData || maker.sampleData || cooperative.sampleData,
      maker,
      cooperative,
      craft: {
        id: item.id,
        title: item.title,
        craft: item.craft,
        materials: item.materials,
        hoursToMake: item.hoursToMake,
      },
      consent: item.consent,
      story: item.story,
      ...(input.vouch ? { vouch: input.vouch } : {}),
    },
  });
}
