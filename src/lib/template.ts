/**
 * Known layout facts about the "Carolyn's flyers" Canva Brand Template
 * (brand_template_id EAHchXBwrL8), gathered by inspecting the live
 * reference flyer (design DAHchdNc5KU). These numbers are the exact
 * pixel box size of each photo slot on the 1080x1350 flyer page.
 *
 * WHY THIS FILE EXISTS:
 * Canva's autofill-design API always recalculates a default "centered
 * cover crop" for every image field on every run — it does NOT keep
 * whatever crop is stored in the template. That is what caused the
 * recurring "main photo crop is wrong" bug during manual fixes.
 *
 * The fix used in this app: instead of fighting Canva's autofill after
 * the fact, we pre-crop every uploaded photo, on our own server, to
 * exactly match the aspect ratio of its destination box *before*
 * uploading it as a Canva asset. When the photo's aspect ratio already
 * matches the box, Canva's "centered" default crop has nothing left to
 * recenter — it just scales to fit, so the framing comes out the way
 * the agent chose it when they cropped the photo on upload.
 */

export const BRAND_TEMPLATE_ID = "EAHchXBwrL8";

export const PAGE_WIDTH = 1080;
export const PAGE_HEIGHT = 1350;

export type PhotoFieldKey =
  | "main_photo"
  | "small_photo_1"
  | "small_photo_2"
  | "small_photo_3"
  | "agent_headshot";

interface PhotoSlot {
  /** Canva autofill dataset field name */
  field: PhotoFieldKey;
  /** Human label for the admin UI */
  label: string;
  /** Exact box width/height in design pixels, used to compute aspect ratio */
  boxWidth: number;
  boxHeight: number;
  /** Is this slot a circle (headshot) vs rectangle? Affects crop UI only, not math. */
  shape: "rect" | "circle";
}

export const PHOTO_SLOTS: Record<PhotoFieldKey, PhotoSlot> = {
  main_photo: {
    field: "main_photo",
    label: "Main / hero photo",
    boxWidth: 1119.6776045420759,
    boxHeight: 602.0166830048092,
    shape: "rect",
  },
  small_photo_1: {
    field: "small_photo_1",
    label: "Small photo 1",
    boxWidth: 342.88570901225125,
    boxHeight: 298.74262989258796,
    shape: "rect",
  },
  small_photo_2: {
    field: "small_photo_2",
    label: "Small photo 2",
    boxWidth: 352.1226386691846,
    boxHeight: 299.54376842808324,
    shape: "rect",
  },
  small_photo_3: {
    field: "small_photo_3",
    label: "Small photo 3",
    boxWidth: 347.66908762849425,
    boxHeight: 298.59192574564804,
    shape: "rect",
  },
  agent_headshot: {
    field: "agent_headshot",
    label: "Agent headshot",
    boxWidth: 213.28126521150438,
    boxHeight: 213.28126521150438,
    shape: "circle",
  },
};

export function aspectRatioFor(field: PhotoFieldKey): number {
  const slot = PHOTO_SLOTS[field];
  return slot.boxWidth / slot.boxHeight;
}

/** Non-photo text fields on the flyer, for reference/typing. */
export const TEXT_FIELDS = [
  "agent_name",
  "agent_phone",
  "agent_label",
  "bilingual_tagline",
  "address",
  "open_house_time",
  "old_price",
  "new_price",
  "feature_highlight",
  "beds_baths_cars",
  "status_banner",
] as const;

export type TextFieldKey = (typeof TEXT_FIELDS)[number];
