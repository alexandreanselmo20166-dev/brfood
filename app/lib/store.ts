import { imageUrl } from "./images";

/** Leitura da loja e do cardápio pela API pública (a RLS decide o que aparece). */
export type Option = { id: string; name: string; priceCents: number };
export type PriceRule = "sum" | "max" | "avg";
export type OptionGroup = { id: string; name: string; min: number; max: number; rule: PriceRule; options: Option[] };
export type Product = { id: string; name: string; description: string; priceCents: number; available: boolean; groups: OptionGroup[]; image?: string | null; ingredients?: string[] };
export type StoreView = {
  slug: string; name: string; description: string; color: string | null; paused: boolean; logo?: string | null; cover?: string | null;
  heroText?: string | null; textColor?: string | null; titleScale?: number; textScale?: number;
  minOrderCents: number; prepMinutes: number; phone: string | null; pixKey: string | null; fees: { maxMeters: number; cents: number }[]; neighborhoods?: { name: string; cents: number }[];
  categories: { id: string; name: string; products: Product[] }[];
};

const SELECT =
  "slug,name,description,logo_path,cover_path,theme_color,hero_text_color,text_color,title_scale,text_scale,is_paused,min_order_cents,prep_time_minutes,phone,pix_key," +
  "delivery_fee_tiers(max_distance_m,fee_cents),delivery_neighborhoods(name,fee_cents)," +
  "menu_categories(id,name,position,active,products(id,name,description,ingredients,image_path,price_cents,available,position," +
  "option_groups(id,name,min_select,max_select,price_rule,position,options(id,name,price_cents,available,position))))";

type Positioned = { position: number };
type Row = {
  slug: string; name: string; description: string; theme_color: string | null; is_paused: boolean; hero_text_color?: string | null; text_color?: string | null; title_scale?: number; text_scale?: number; logo_path?: string | null; cover_path?: string | null;
  min_order_cents: number; prep_time_minutes: number; phone: string | null; pix_key: string | null;
  delivery_fee_tiers: { max_distance_m: number; fee_cents: number }[];
  delivery_neighborhoods?: { name: string; fee_cents: number }[];
  menu_categories: (Positioned & {
    id: string; name: string; active: boolean;
    products: (Positioned & {
      id: string; name: string; description: string; ingredients?: string[]; image_path?: string | null; price_cents: number; available: boolean;
      option_groups: (Positioned & {
        id: string; name: string; min_select: number; max_select: number; price_rule: PriceRule;
        options: (Positioned & { id: string; name: string; price_cents: number; available: boolean })[];
      })[];
    })[];
  })[];
};

const byPosition = <T extends Positioned>(list: T[]) => [...list].sort((a, b) => a.position - b.position);

export function toStoreView(row: Row, base = ""): StoreView {
  return {
    slug: row.slug, name: row.name, description: row.description, color: row.theme_color,
    heroText: row.hero_text_color ?? null, textColor: row.text_color ?? null, titleScale: row.title_scale ?? 100, textScale: row.text_scale ?? 100,
    logo: imageUrl(base, row.logo_path ?? null), cover: imageUrl(base, row.cover_path ?? null),
    paused: row.is_paused, phone: row.phone, pixKey: row.pix_key, minOrderCents: row.min_order_cents, prepMinutes: row.prep_time_minutes,
    fees: [...row.delivery_fee_tiers]
      .sort((a, b) => a.max_distance_m - b.max_distance_m)
      .map((f) => ({ maxMeters: f.max_distance_m, cents: f.fee_cents })),
    neighborhoods: (row.delivery_neighborhoods ?? [])
      .map((n) => ({ name: n.name, cents: n.fee_cents }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    categories: byPosition(row.menu_categories.filter((c) => c.active))
      .map((c) => ({
        id: c.id, name: c.name,
        products: byPosition(c.products).map((p) => ({
          id: p.id, name: p.name, description: p.description, priceCents: p.price_cents, available: p.available, image: imageUrl(base, p.image_path ?? null), ingredients: p.ingredients ?? [],
          groups: byPosition(p.option_groups).map((g) => ({
            id: g.id, name: g.name, min: g.min_select, max: g.max_select, rule: g.price_rule,
            options: byPosition(g.options.filter((o) => o.available)).map((o) => ({ id: o.id, name: o.name, priceCents: o.price_cents })),
          })),
        })),
      }))
      .filter((c) => c.products.length > 0),
  };
}

export const isSlug = (slug: string) => slug.length <= 60 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug);

/** null = loja não existe (ou não está aprovada). Falha de rede ou da API lança erro. */
export async function fetchStore(url: string, key: string, slug: string, fetcher: typeof fetch = fetch): Promise<StoreView | null> {
  if (!isSlug(slug)) return null;
  const query = new URLSearchParams({ select: SELECT, slug: `eq.${slug}`, status: "eq.approved" });
  const response = await fetcher(`${url}/rest/v1/stores?${query}`, {
    headers: { apikey: key },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`API respondeu ${response.status}`);
  const [row] = (await response.json()) as Row[];
  return row ? toStoreView(row, url) : null;
}
