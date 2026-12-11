// App-wide settings. Change values here rather than in screens.

export const APP_NAME = 'Designer Wife';

export const STORAGE_BUCKET = process.env.EXPO_PUBLIC_STORAGE_BUCKET || 'wardrobe-photos';

// Photos are resized to this width (px) and saved as JPEG before upload.
export const PHOTO_MAX_WIDTH = 1200;
export const PHOTO_JPEG_QUALITY = 0.7;

// How long a photo link stays valid (seconds). Photos are cached on the phone.
export const PHOTO_URL_TTL = 60 * 60 * 24;

export const CLOTHING_TYPES = [
  'Top',
  'Bottom',
  'Dress',
  'Outerwear',
  'Shoes',
  'Bag',
  'Accessory',
  'Ethnic wear',
  'Activewear',
  'Other',
] as const;

export const FORMALITY_LEVELS = ['Casual', 'Smart casual', 'Formal', 'Festive'] as const;

export const SEASONS = ['Spring', 'Summer', 'Fall', 'Winter'] as const;

// Name of the Supabase Edge Function that does all AI work (tagging, outfit ideas, trip plans).
export const AI_FUNCTION = 'stylist';

// Calendar warns when the same outfit was used for another event within this many days.
export const REPEAT_WINDOW_DAYS = 60;

// Trips longer than this are refused (keeps AI requests and weather lookups small).
export const MAX_TRIP_DAYS = 30;

// Declutter: suggest items that aren't in any saved outfit and were added at least this many months ago.
export const DECLUTTER_UNUSED_MONTHS = 6;
// "Keep" hides an item from declutter suggestions for this many months.
export const KEEP_SNOOZE_MONTHS = 6;

// Bulk add: max photos per batch, and pause between AI calls (free Gemini tier allows ~10 per minute).
export const BULK_MAX_PHOTOS = 30;
export const AI_CALL_SPACING_MS = 6500;

// Cut-outs: photos are shrunk to this width before the AI traces the garment's outline (smaller = faster).
export const CUTOUT_PHOTO_WIDTH = 768;

// Crop screen: smallest the box can get, and how far from a corner/edge a touch still grabs it (points).
export const CROP_MIN_SIZE = 48;
export const CROP_HANDLE_SLOP = 28;

/** Path Google sign-in returns to on phones (designerwife://auth-callback). Must be allowed in Supabase Redirect URLs. */
export const GOOGLE_CALLBACK_PATH = 'auth-callback';

/** Duplicate check when adding clothes: how alike (0–1) an existing item must be to ask, and how many to show. */
export const DEDUPE_MIN_SCORE = 0.6;
export const DEDUPE_MAX_MATCHES = 3;

// Bottom tab bar (floating pill). lift = extra space above the home indicator / screen edge so it's easy to reach.
export const TAB_BAR = { height: 64, maxWidth: 520, lift: 8, minBottomGap: 12 };

// The Stage (Closet tab): which clothing types fill each layer row.
export const STAGE_LAYERS = {
  layer: ['Outerwear'],
  top: ['Top'],
  bottom: ['Bottom'],
  onepiece: ['Dress', 'Ethnic wear'],
  shoes: ['Shoes'],
} as const;

// Today's weather on the Stage comes from this place (Open-Meteo, free).
export const STAGE_WEATHER_PLACE = 'Toronto';

// Colours that go with anything when the Stage scores a look.
export const NEUTRAL_COLOURS = [
  'black', 'white', 'off-white', 'ivory', 'cream', 'beige', 'tan', 'camel', 'brown', 'grey', 'gray',
  'charcoal', 'navy', 'denim', 'khaki', 'silver', 'gold', 'nude',
];
