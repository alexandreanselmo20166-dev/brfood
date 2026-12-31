import { useState } from "react";
import { Form, Link } from "react-router";
import { StyleForm, type Style } from "../components/StyleForm";
import { Money } from "../components/Money";
import { Sheet } from "../components/Sheet";
import { StoreArt } from "../components/StoreArt";
import { useSheet } from "../components/useSheet";
import { ProductArt } from "../components/ProductArt";
import { ExtraFields, SizeFields } from "../components/ExtraFields";
import { CityFields } from "../components/CityFields";
import { NeighborhoodSearch } from "../components/NeighborhoodSearch";
import { STATES } from "../lib/places";
import { IngredientsField } from "../components/IngredientsField";
import { ImageInput } from "../components/ImageInput";
import { cloudflareContext } from "../lib/context";
import { readExtras, readIngredients, readSizes } from "../lib/extras";
import { addExtras, addSizes } from "../lib/extras.server";
import { imageUrl } from "../lib/images";
import { readImage, removeImage, saveImage } from "../lib/images.server";
import { formatBRL } from "../lib/demo-stores";
import { FormError, integer, money, moneyInput, text } from "../lib/forms";
import { check, dbContext, formAction, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import { textOn } from "../lib/theme";
import type { Route } from "./+types/panel-store";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

export async function loader({ params, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store, isMember, isAdmin } = await loadStore(db, context.get(userContext).id, params.slug);
  const [fees, areas, categories] = await Promise.all([
    db.from("delivery_fee_tiers").select("max_distance_m,fee_cents").eq("store_id", store.id).order("max_distance_m"),
    db.from("delivery_neighborhoods").select("name,fee_cents").eq("store_id", store.id).order("name"),
    db.from("menu_categories").select("id,name,products(id,name,price_cents,available,position,image_path,option_groups(min_select,options(price_cents)))")
      .eq("store_id", store.id).order("position").order("name"),
  ]);
  if (fees.error) throw fees.error;
  if (categories.error) throw categories.error;
  // Sem a tabela (banco ainda não atualizado) a tela continua funcionando.
  if (areas.error && areas.error.code !== "PGRST205") throw areas.error;
  return { base: context.get(cloudflareContext).env.SUPABASE_URL, store, isMember, isAdmin, fees: fees.data, areas: areas.data ?? [], categories: categories.data };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const db = context.get(dbContext);
  const { store } = await loadStore(db, context.get(userContext).id, params.slug);
  const form = await request.formData();
  const intent = String(form.get("intent"));
  const store_id = store.id;
  const id = String(form.get("id") ?? "");

  return formAction(async () => {
    switch (intent) {
      case "estilo": {
        const hex = (field: string) => {
          const value = String(form.get(field) ?? "").trim();
          if (value && !/^#[0-9a-f]{6}$/i.test(value)) throw new FormError("Escolha uma cor válida.");
          return value || null;
        };
        return check(await db.from("stores").update({
          theme_color: hex("cor"), hero_text_color: hex("cor_topo"), text_color: hex("cor_texto"),
          title_scale: integer(form, "titulo", "Tamanho dos títulos", 80, 130),
          text_scale: integer(form, "texto", "Tamanho dos textos", 90, 130),
        }).eq("id", store_id).select("id"));
      }
      case "loja": {
        const state = text(form, "estado", "Estado", 2, false);
        if (state && !(STATES as readonly string[]).includes(state)) throw new FormError("Escolha um estado.");
        return check(await db.from("stores").update({
          state: state || null, city: text(form, "cidade", "Cidade", 80, false),
          name: text(form, "nome", "Nome", 80),
          phone: text(form, "whatsapp", "WhatsApp", 20, false) || null,
          pix_key: text(form, "pix", "Chave Pix", 140, false) || null,
          description: text(form, "descricao", "Descrição", 500, false),
          min_order_cents: money(form, "minimo", "Pedido mínimo"),
          prep_time_minutes: integer(form, "preparo", "Tempo de preparo", 1, 240),
        }).eq("id", store_id).select("id"));
      }
      case "bairros": {
        const names = [...new Set(form.getAll("bairro").map((n) => String(n).trim()).filter(Boolean))];
        if (names.length === 0) throw new FormError("Marque ou digite pelo menos um bairro.");
        if (names.length > 300 || names.some((n) => n.length < 2 || n.length > 80)) throw new FormError("Confira os nomes dos bairros.");
        const fee_cents = money(form, "valor", "Taxa");
        return check(await db.from("delivery_neighborhoods").upsert(names.map((name) => ({ store_id, name, fee_cents }))).select("store_id"));
      }
      case "apagar-bairro":
        return check(await db.from("delivery_neighborhoods").delete().eq("store_id", store_id)
          .eq("name", text(form, "id", "Bairro", 80)).select("store_id"));
      case "taxa":
        return check(await db.from("delivery_fee_tiers").upsert({
          store_id, max_distance_m: integer(form, "km", "Distância em km", 1, 50) * 1000, fee_cents: money(form, "valor", "Taxa"),
        }).select("store_id"));
      case "apagar-taxa":
        return check(await db.from("delivery_fee_tiers").delete().eq("store_id", store_id)
          .eq("max_distance_m", integer(form, "id", "Faixa", 1, 50000)).select("store_id"));
      case "categoria":
        return check(await db.from("menu_categories").insert({ store_id, name: text(form, "nome", "Categoria", 60) }).select("id"));
      case "apagar-categoria": {
        const { count } = await db.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
        if (count) throw new FormError("Apague ou mova os produtos antes de excluir a categoria.");
        return check(await db.from("menu_categories").delete().eq("id", id).eq("store_id", store_id).select("id"));
      }
      case "produto": {
        // Valida tudo antes de gravar, para não deixar produto pela metade.
        const sizes = readSizes(form);
        const product = {
          store_id, category_id: text(form, "categoria", "Categoria", 36), name: text(form, "nome", "Produto", 100),
          description: text(form, "descricao", "Descrição", 500, false), price_cents: sizes.length ? 0 : money(form, "preco", "Preço"),
          ingredients: readIngredients(form),
        };
        const extras = readExtras(form);
        const photo = await readImage(form, "foto");
        const image_path = photo && (await saveImage(db, store_id, photo));
        const created = await db.from("products").insert({ ...product, image_path }).select("id").single();
        if (created.error) await removeImage(db, image_path);
        check(created);
        if (created.data) {
          await addSizes(db, store_id, created.data.id, sizes);
          await addExtras(db, store_id, created.data.id, extras);
        }
        return;
      }
      case "logo":
      case "capa": {
        const column = intent === "logo" ? "logo_path" : "cover_path";
        const image = await readImage(form, "imagem");
        if (!image) throw new FormError("Escolha uma imagem.");
        const path = await saveImage(db, store_id, image);
        const saved = await db.from("stores").update(intent === "logo" ? { logo_path: path } : { cover_path: path }).eq("id", store_id).select("id");
        if (saved.error || saved.data.length === 0) await removeImage(db, path);
        check(saved);
        return removeImage(db, store[column]);
      }
      case "remover-logo":
      case "remover-capa": {
        const column = intent === "remover-logo" ? "logo_path" : "cover_path";
        check(await db.from("stores").update(intent === "remover-logo" ? { logo_path: null } : { cover_path: null }).eq("id", store_id).select("id"));
        return removeImage(db, store[column]);
      }
      case "disponivel":
        return check(await db.from("products").update({ available: form.get("valor") === "sim" })
          .eq("id", id).eq("store_id", store_id).select("id"));
      case "pausar":
        return check(await db.from("stores").update({ is_paused: form.get("valor") === "sim" }).eq("id", store_id).select("id"));
      case "publicar":
        return check(await db.rpc("review_store", { p_store: store_id, p_status: "approved", p_commission_bps: 0 }));
      default:
        throw new FormError("Ação desconhecida.");
    }
  });
}

/** Menor preço possível, contando as escolhas obrigatórias (como o cliente vê). */
function fromPrice(p: { price_cents: number; option_groups: { min_select: number; options: { price_cents: number }[] }[] }) {
  return p.option_groups.reduce((total, g) => {
    const cheapest = g.options.map((o) => o.price_cents).sort((a, b) => a - b).slice(0, g.min_select);
    return total + cheapest.reduce((sum, cents) => sum + cents, 0);
  }, p.price_cents);
}

type Open =
  | { kind: "capa" | "logo" | "estilo" | "dados" | "faixa" | "categoria" | "bairros" }
  | { kind: "bairro"; name: string; cents: number }
  | { kind: "produto"; id: string; name: string }
  | { kind: "taxa"; meters: number; cents: number };

export default function PanelStore({ loaderData, actionData }: Route.ComponentProps) {
  const { base, store, isMember, isAdmin, fees, areas, categories } = loaderData;
  const logo = imageUrl(base, store.logo_path);
  const cover = imageUrl(base, store.cover_path);
  const saved: Style = {
    color: store.theme_color ?? "#1b3fb5", heroText: store.hero_text_color, textColor: store.text_color,
    titleScale: store.title_scale, textScale: store.text_scale,
  };
  const [sheet, setSheet] = useSheet<Open>(actionData);
  const [draft, setDraft] = useState<Style>(saved);
  const [copied, setCopied] = useState(false);
  // Enquanto a paleta está aberta, a loja ao fundo mostra o que está sendo escolhido.
  const style = sheet?.kind === "estilo" ? draft : saved;
  const published = store.status === "approved";
  const path = `/loja/${store.slug}`;
  const openStyle = () => { setDraft(saved); setSheet({ kind: "estilo" }); };
  const firstCategory = categories[0];
  const steps: { done: boolean; label: string; open?: () => void }[] = [
    { done: categories.length > 0, label: "Criar uma categoria", open: () => setSheet({ kind: "categoria" }) },
    { done: categories.some((c) => c.products.length > 0), label: "Cadastrar um produto",
      open: () => setSheet(firstCategory ? { kind: "produto", id: firstCategory.id, name: firstCategory.name } : { kind: "categoria" }) },
    { done: fees.length > 0 || areas.length > 0, label: "Definir a taxa de entrega", open: () => setSheet({ kind: "bairros" }) },
    { done: !!store.phone, label: "Informar o WhatsApp", open: () => setSheet({ kind: "dados" }) },
    { done: published, label: "Publicar" },
  ];
  const pending = steps.filter((step) => !step.done);
  const close = () => setSheet(null);
  const error = actionData?.error;

  return (
    <div className="editor-page" data-text={style.textColor ? "" : undefined} style={{
      "--store": style.color, "--on-store": textOn(style.color),
      ...(style.heroText && { "--hero-text": style.heroText }),
      ...(style.textColor && { "--text-custom": style.textColor }),
      "--title-scale": style.titleScale / 100, "--text-scale": style.textScale / 100,
    } as React.CSSProperties}>
      <header className="store-hero canvas">
        <div className="canvas-art">
          {cover ? <img className="mural" src={cover} alt="Capa atual" /> : <StoreArt seed={store.slug} cols={8} rows={8} className="mural" />}
          {isMember && <button type="button" className="pill on-art" onClick={() => setSheet({ kind: "capa" })}>Trocar capa</button>}
        </div>
        <div className="hero-panel">
          <p className={published && !store.is_paused ? "status" : "status closed"}>
            {!published ? "ainda não publicada" : store.is_paused ? "pedidos pausados" : "no ar"}
          </p>
          {isMember && (
            <button type="button" className="logo-slot" onClick={() => setSheet({ kind: "logo" })}>
              {logo ? <img className="logo" src={logo} alt="" /> : <span aria-hidden="true">+</span>}
              <span>{logo ? "Trocar logo" : "Colocar logo"}</span>
            </button>
          )}
          <h1 style={{ "--chars": Math.max(...store.name.split(" ").map((w) => w.length), 5) } as React.CSSProperties}>{store.name}</h1>
          {store.description && <p className="tagline">{store.description}</p>}
          {isMember && (
            <div className="pills">
              <button type="button" className="pill" onClick={openStyle}>Cores e letras</button>
              <button type="button" className="pill" onClick={() => setSheet({ kind: "dados" })}>Editar informações</button>
            </div>
          )}
        </div>
      </header>

      <div className="wrap editor-body">
        {error && !sheet && <p className="error toast" role="alert">{error}</p>}
        {!isMember && <p>Só a equipe da loja altera os dados e o cardápio.</p>}

        {isMember && pending.length > 0 && (
          <section aria-label="Falta pouco">
            <p className="note">Falta pouco: {steps.length - pending.length} de {steps.length} passos prontos</p>
            <ul className="todo">
              {pending.map((step) => (
                <li key={step.label}>
                  {step.open ? <button type="button" className="pill" onClick={step.open}>{step.label}</button> : <span className="pill">{step.label}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}

        {isMember && (
          <>
            {categories.map((category) => (
              <section key={category.id} aria-labelledby={`c-${category.id}`}>
                <h2 id={`c-${category.id}`}>{category.name}</h2>
                <ul className="menu">
                  {[...category.products].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)).map((p) => (
                    <li key={p.id} className="dish" data-sold-out={!p.available || undefined}>
                      <ProductArt name={p.name} category={category.name} image={imageUrl(base, p.image_path)} />
                      <div className="dish-text">
                        <h3><Link to={`produto/${p.id}`} relative="path" className="cover">{p.name}</Link></h3>
                        <strong>{fromPrice(p) > p.price_cents && <small>a partir de </small>}{formatBRL(fromPrice(p))}</strong>
                      </div>
                      <Form method="post" preventScrollReset className="sold">
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="valor" value={p.available ? "nao" : "sim"} />
                        <button className="pill" name="intent" value="disponivel" aria-label={`${p.available ? "Marcar como esgotado" : "Voltar a vender"}: ${p.name}`}>
                          {p.available ? "Esgotar" : "Voltar a vender"}
                        </button>
                      </Form>
                    </li>
                  ))}
                  <li>
                    <button type="button" className="add-tile" onClick={() => setSheet({ kind: "produto", id: category.id, name: category.name })}>
                      <span aria-hidden="true">+</span>Novo produto em {category.name}
                    </button>
                  </li>
                </ul>
                {category.products.length === 0 && (
                  <Form method="post" preventScrollReset>
                    <input type="hidden" name="id" value={category.id} />
                    <button className="link-button" name="intent" value="apagar-categoria">Excluir categoria {category.name}</button>
                  </Form>
                )}
              </section>
            ))}
            <button type="button" className="add-tile wide" onClick={() => setSheet({ kind: "categoria" })}>
              <span aria-hidden="true">+</span>Nova categoria
            </button>

            <section aria-labelledby="entrega">
              <h2 id="entrega">Entrega</h2>
              <h3>Por bairro</h3>
              <ul className="stamps">
                {areas.map((n) => (
                  <li key={n.name}>
                    <button type="button" className="stamp" onClick={() => setSheet({ kind: "bairro", name: n.name, cents: n.fee_cents })}>
                      <small>{n.name}</small><strong>{formatBRL(n.fee_cents)}</strong>
                    </button>
                  </li>
                ))}
                <li><button type="button" className="stamp empty" onClick={() => setSheet({ kind: "bairros" })}><span aria-hidden="true">+</span>Adicionar bairros</button></li>
              </ul>
              <h3>Por distância</h3>
              {areas.length > 0 && <p className="note">Desligada: com bairros cadastrados, o cliente escolhe o bairro.</p>}
              <ul className="stamps">
                {fees.map((f) => (
                  <li key={f.max_distance_m}>
                    <button type="button" className="stamp" onClick={() => setSheet({ kind: "taxa", meters: f.max_distance_m, cents: f.fee_cents })}>
                      <small>até {f.max_distance_m / 1000} km</small><strong>{formatBRL(f.fee_cents)}</strong>
                    </button>
                  </li>
                ))}
                <li><button type="button" className="stamp empty" onClick={() => setSheet({ kind: "faixa" })}><span aria-hidden="true">+</span>Nova distância</button></li>
              </ul>
            </section>

            <section aria-labelledby="funcionamento">
              <p><Link className="pill" to="clientes" relative="path">Ver clientes</Link></p>
              <h2 id="funcionamento">Como sua loja funciona</h2>
              <ul className="stamps">
                {([
                  ["WhatsApp", store.phone ?? "não informado"], ["Chave Pix", store.pix_key ?? "não informada"],
                  ["Cidade", store.city ? [store.city, store.state].filter(Boolean).join(", ") : "não informada"],
                  ["Pedido mínimo", store.min_order_cents ? formatBRL(store.min_order_cents) : "sem mínimo"], ["Preparo", `${store.prep_time_minutes} min`],
                ] as const).map(([label, value]) => (
                  <li key={label}><button type="button" className="stamp" onClick={() => setSheet({ kind: "dados" })}><small>{label}</small><strong>{value}</strong></button></li>
                ))}
              </ul>
              <Form method="post" preventScrollReset className="switch-row">
                <input type="hidden" name="valor" value={store.is_paused ? "nao" : "sim"} />
                <span>Receber pedidos</span>
                <button className="switch" role="switch" aria-checked={!store.is_paused} aria-label="Receber pedidos" name="intent" value="pausar" />
              </Form>
            </section>
          </>
        )}
      </div>

      <nav className="dock" aria-label="Ações da loja">
        <Link className="pill" to="pedidos" relative="path">Ver pedidos</Link>
        {published ? (
          <>
            <a className="pill" href={path}>Ver loja</a>
            <button type="button" className="pill strong" onClick={async () => {
              await navigator.clipboard.writeText(new URL(path, location.origin).href);
              setCopied(true);
            }}>{copied ? "Link copiado" : "Copiar link"}</button>
          </>
        ) : isAdmin ? (
          <Form method="post"><button className="pill strong" name="intent" value="publicar">Publicar loja</button></Form>
        ) : <span className="note">Avise o administrador para publicar.</span>}
      </nav>
      {actionData && !error && !sheet && <p key={JSON.stringify([store, categories, fees, areas])} className="flash" role="status">Salvo</p>}

      {(sheet?.kind === "capa" || sheet?.kind === "logo") && (
        <Sheet title={sheet.kind === "capa" ? "Capa da loja" : "Logo da loja"} error={error} onClose={close}>
          <Form method="post" encType="multipart/form-data" className="form" preventScrollReset>
            <ImageInput name="imagem" label={sheet.kind === "capa" ? "Capa (fundo do topo)" : "Logo da loja"} current={sheet.kind === "capa" ? cover : logo} maxSide={sheet.kind === "capa" ? 1600 : 600} required />
            <button className="solid big" name="intent" value={sheet.kind}>Salvar {sheet.kind}</button>
          </Form>
          {(sheet.kind === "capa" ? cover : logo) && (
            <Form method="post" preventScrollReset>
              <button className="link-button" name="intent" value={`remover-${sheet.kind}`}>Remover {sheet.kind}</button>
            </Form>
          )}
        </Sheet>
      )}
      {sheet?.kind === "estilo" && (
        <Sheet title="Cores e letras" error={error} onClose={close}>
          <StyleForm name={store.name} value={draft} onChange={setDraft} />
        </Sheet>
      )}
      {sheet?.kind === "categoria" && (
        <Sheet title="Nova categoria" error={error} onClose={close}>
          <Form method="post" className="form" preventScrollReset>
            <label className="headline">Nome da categoria<input name="nome" required maxLength={60} placeholder="Açaís, pizzas, bebidas" /></label>
            <button className="solid big" name="intent" value="categoria">Criar categoria</button>
          </Form>
        </Sheet>
      )}
      {sheet?.kind === "produto" && (
        <Sheet title={`Novo produto em ${sheet.name}`} error={error} onClose={close}>
          <NewProduct category={sheet.id} />
        </Sheet>
      )}
      {sheet?.kind === "faixa" && (
        <Sheet title="Nova distância de entrega" error={error} onClose={close}>
          <Form method="post" className="form" preventScrollReset>
            <label className="headline">Até quantos km<input name="km" required inputMode="numeric" placeholder="3" /></label>
            <Money label="Taxa" name="valor" required />
            <button className="solid big" name="intent" value="taxa">Salvar taxa</button>
          </Form>
        </Sheet>
      )}
      {sheet?.kind === "taxa" && (
        <Sheet title={`Entrega até ${sheet.meters / 1000} km`} error={error} onClose={close}>
          <Form method="post" className="form" preventScrollReset>
            <input type="hidden" name="km" value={sheet.meters / 1000} />
            <Money label="Taxa" name="valor" value={moneyInput(sheet.cents)} required />
            <button className="solid big" name="intent" value="taxa">Salvar taxa</button>
          </Form>
          <Form method="post" preventScrollReset>
            <input type="hidden" name="id" value={sheet.meters} />
            <button className="link-button" name="intent" value="apagar-taxa">Excluir esta distância</button>
          </Form>
        </Sheet>
      )}
      {sheet?.kind === "bairros" && (
        <Sheet title="Adicionar bairros" error={error} onClose={close}>
          {store.city && store.state
            ? <NeighborhoodSearch state={store.state} city={store.city} added={areas.map((n) => n.name)} />
            : (
              <>
                <p>Primeiro diga em qual cidade sua loja fica, para eu buscar os bairros.</p>
                <button type="button" className="solid big" onClick={() => setSheet({ kind: "dados" })}>Informar a cidade</button>
              </>
            )}
        </Sheet>
      )}
      {sheet?.kind === "bairro" && (
        <Sheet title={sheet.name} error={error} onClose={close}>
          <Form method="post" className="form" preventScrollReset>
            <input type="hidden" name="bairro" value={sheet.name} />
            <Money label="Taxa" name="valor" value={moneyInput(sheet.cents)} required />
            <button className="solid big" name="intent" value="bairros">Salvar taxa</button>
          </Form>
          <Form method="post" preventScrollReset>
            <input type="hidden" name="id" value={sheet.name} />
            <button className="link-button" name="intent" value="apagar-bairro">Excluir este bairro</button>
          </Form>
        </Sheet>
      )}
      {sheet?.kind === "dados" && (
        <Sheet title="Informações da loja" error={error} onClose={close}>
          <Form method="post" className="form" preventScrollReset>
            <label className="headline">Nome<input name="nome" required maxLength={80} defaultValue={store.name} /></label>
            <label>Descrição<input name="descricao" maxLength={500} defaultValue={store.description} /></label>
            <CityFields state={store.state ?? ""} city={store.city} />
            <label>WhatsApp que recebe os pedidos<input name="whatsapp" inputMode="tel" maxLength={20} placeholder="11 99999-0000" defaultValue={store.phone ?? ""} /></label>
            <label>Chave Pix (opcional)<input name="pix" maxLength={140} defaultValue={store.pix_key ?? ""} /></label>
            <Money label="Pedido mínimo" name="minimo" value={moneyInput(store.min_order_cents)} />
            <label>Tempo de preparo (minutos)<input name="preparo" inputMode="numeric" defaultValue={store.prep_time_minutes} /></label>
            <button className="solid big" name="intent" value="loja">Salvar dados</button>
          </Form>
        </Sheet>
      )}
    </div>
  );
}

/** Foto, nome e preço primeiro; tamanhos e adicionais só se a pessoa pedir. */
function NewProduct({ category }: { category: string }) {
  const [sizes, setSizes] = useState(false);
  const [extras, setExtras] = useState(false);
  return (
    <Form method="post" encType="multipart/form-data" className="form" preventScrollReset>
      <input type="hidden" name="categoria" value={category} />
      <ImageInput name="foto" label="Foto do produto (opcional)" maxSide={1200} />
      <label className="headline">Nome do produto<input name="nome" required maxLength={100} placeholder="Açaí da casa" /></label>
      <label>Descrição<input name="descricao" maxLength={500} placeholder="O que vem nele" /></label>
      <IngredientsField />
      {!sizes && <Money label="Preço" name="preco" />}
      <div className="pills">
        <button type="button" className="pill" aria-pressed={sizes} onClick={() => setSizes(!sizes)}>Tem tamanhos</button>
        <button type="button" className="pill" aria-pressed={extras} onClick={() => setExtras(!extras)}>Tem adicionais</button>
      </div>
      {sizes && <SizeFields />}
      {extras && <ExtraFields />}
      <button className="solid big" name="intent" value="produto">Adicionar produto</button>
    </Form>
  );
}
