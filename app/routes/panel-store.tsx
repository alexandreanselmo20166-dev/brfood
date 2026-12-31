import { useState } from "react";
import { Form, Link } from "react-router";
import { StyleForm, type Style } from "../components/StyleForm";
import { PageHero } from "../components/PageHero";
import { ProductArt } from "../components/ProductArt";
import { ExtraFields, SizeFields } from "../components/ExtraFields";
import { ImageInput } from "../components/ImageInput";
import { cloudflareContext } from "../lib/context";
import { readExtras, readSizes } from "../lib/extras";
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
  const [fees, categories] = await Promise.all([
    db.from("delivery_fee_tiers").select("max_distance_m,fee_cents").eq("store_id", store.id).order("max_distance_m"),
    db.from("menu_categories").select("id,name,products(id,name,price_cents,available,position,image_path)")
      .eq("store_id", store.id).order("position").order("name"),
  ]);
  if (fees.error) throw fees.error;
  if (categories.error) throw categories.error;
  return { base: context.get(cloudflareContext).env.SUPABASE_URL, store, isMember, isAdmin, fees: fees.data, categories: categories.data };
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
        return check(await db.from("stores").update({
          name: text(form, "nome", "Nome", 80),
          phone: text(form, "whatsapp", "WhatsApp", 20, false) || null,
          pix_key: text(form, "pix", "Chave Pix", 140, false) || null,
          description: text(form, "descricao", "Descrição", 500, false),
          min_order_cents: money(form, "minimo", "Pedido mínimo"),
          prep_time_minutes: integer(form, "preparo", "Tempo de preparo", 1, 240),
          is_paused: form.get("pausada") === "on",
        }).eq("id", store_id).select("id"));
      }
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
      case "publicar":
        return check(await db.rpc("review_store", { p_store: store_id, p_status: "approved", p_commission_bps: 0 }));
      default:
        throw new FormError("Ação desconhecida.");
    }
  });
}

export default function PanelStore({ loaderData, actionData }: Route.ComponentProps) {
  const { base, store, isMember, isAdmin, fees, categories } = loaderData;
  const logo = imageUrl(base, store.logo_path);
  const cover = imageUrl(base, store.cover_path);
  const [copied, setCopied] = useState(false);
  // As cores mudam na tela na hora; só são gravadas ao salvar.
  const [style, setStyle] = useState<Style>({
    color: store.theme_color ?? "#1b3fb5", heroText: store.hero_text_color, textColor: store.text_color,
    titleScale: store.title_scale, textScale: store.text_scale,
  });
  const color = style.color;
  const published = store.status === "approved";
  const path = `/loja/${store.slug}`;
  const steps = [
    { done: categories.length > 0, label: "Criar uma categoria", href: "#cardapio" },
    { done: categories.some((c) => c.products.length > 0), label: "Cadastrar um produto", href: "#cardapio" },
    { done: fees.length > 0, label: "Definir a taxa de entrega", href: "#entrega" },
    { done: !!store.phone, label: "Informar o WhatsApp", href: "#dados" },
    { done: published, label: "Publicar", href: "#link" },
  ];
  const done = steps.filter((s) => s.done).length;

  return (
    <div style={{ "--store": color, "--on-store": textOn(color) } as React.CSSProperties}>
      <PageHero seed={store.slug} title={store.name} cover={cover}>
        <span className={published ? "status" : "status closed"}>{published ? "no ar" : "ainda não publicada"}</span>
        <p><Link className="hero-button" to="pedidos" relative="path">Ver pedidos</Link></p>
      </PageHero>

      {isMember && (
        <nav className="cats" aria-label="Partes do cadastro">
          <ul className="wrap">
            <li><a href="#estilo">Cores e letras</a></li>
            <li><a href="#aparencia">Imagens</a></li>
            <li><a href="#cardapio">Cardápio</a></li>
            <li><a href="#entrega">Entrega</a></li>
            <li><a href="#dados">Dados da loja</a></li>
          </ul>
        </nav>
      )}

      <div className="wrap columns">
        <div className="side">
          <section className="ticket" id="link">
            <h2>Seu link de delivery</h2>
            {published ? (
              <>
                <p><a href={path}>{path}</a></p>
                <button type="button" className="solid big" onClick={async () => {
                  await navigator.clipboard.writeText(new URL(path, location.origin).href);
                  setCopied(true);
                }}>{copied ? "Link copiado" : "Copiar link"}</button>
              </>
            ) : (
              <>
                <p>A loja ainda não está no ar.{!isAdmin && " Avise o administrador quando o cardápio estiver pronto."}</p>
                {isAdmin && <Form method="post"><button className="solid big" name="intent" value="publicar">Publicar loja</button></Form>}
              </>
            )}
          </section>
          {isMember && done < steps.length && (
            <section className="block">
              <h2>Falta pouco</h2>
              <progress max={steps.length} value={done} aria-label="Preparação da loja" />
              <p className="note">{done} de {steps.length} passos prontos</p>
              <ol className="steps">
                {steps.map((s) => (
                  <li key={s.label} data-done={s.done || undefined}><a href={s.href}>{s.label}</a>{s.done && <span className="sr-only"> (feito)</span>}</li>
                ))}
              </ol>
            </section>
          )}
        </div>

        <div className="stack">
          {actionData?.error && <p className="error toast" role="alert">{actionData.error}</p>}
          {actionData && !actionData.error && <p className="saved toast" role="status">Salvo</p>}
          {!isMember ? <p>Só a equipe da loja altera os dados e o cardápio.</p> : (
            <>
          <section className="block" id="estilo">
            <h2>Cores e letras</h2>
            <StyleForm name={store.name} value={style} onChange={setStyle} />
          </section>

          <section className="block" id="aparencia">
            <h2>Imagens da loja</h2>
            <p className="note">Sem imagem, a página usa os azulejos.</p>
            {([["logo", "Logo da loja", logo, 600], ["capa", "Capa (fundo do topo)", cover, 1600]] as const).map(([intent, label, current, maxSide]) => (
              <div key={intent} className="shelf">
                <Form method="post" encType="multipart/form-data" className="form" preventScrollReset key={current}>
                  <ImageInput name="imagem" label={label} current={current} maxSide={maxSide} required />
                  <button className="solid" name="intent" value={intent}>Salvar {intent}</button>
                </Form>
                {current && (
                  <Form method="post" preventScrollReset>
                    <button className="ghost" name="intent" value={`remover-${intent}`}>Remover {intent}</button>
                  </Form>
                )}
              </div>
            ))}
          </section>

          <section className="block" id="cardapio">
            <h2>Cardápio</h2>
            {categories.length === 0 && <p>Para cadastrar um produto, crie primeiro uma categoria, como “Lanches” ou “Bebidas”.</p>}
            {categories.map((category) => (
              <div key={category.id} className="shelf">
                <h3>{category.name}</h3>
                <ul className="rows products">
                  {[...category.products].sort((a, b) => a.position - b.position || a.name.localeCompare(b.name)).map((p) => (
                    <li key={p.id} data-sold-out={!p.available || undefined}>
                      <ProductArt name={p.name} category={category.name} image={imageUrl(base, p.image_path)} />
                      <Link to={`produto/${p.id}`} relative="path" className="cover">{p.name}</Link>
                      <span>{p.price_cents > 0 ? formatBRL(p.price_cents) : "preço por opção"}</span>
                      <Form method="post" preventScrollReset>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="valor" value={p.available ? "nao" : "sim"} />
                        <button className="ghost" name="intent" value="disponivel" aria-label={`${p.available ? "Marcar como esgotado" : "Voltar a vender"}: ${p.name}`}>
                          {p.available ? "Esgotar" : "Voltar a vender"}
                        </button>
                      </Form>
                    </li>
                  ))}
                </ul>
                <details open={category.products.length === 0 || undefined}>
                  <summary className="solid">+ Adicionar produto em {category.name}</summary>
                  <Form method="post" encType="multipart/form-data" className="form" preventScrollReset key={category.products.length}>
                    <input type="hidden" name="categoria" value={category.id} />
                    <label>Nome do produto<input name="nome" required maxLength={100} /></label>
                    <label>Descrição<input name="descricao" maxLength={500} /></label>
                    <label>Preço<input name="preco" inputMode="decimal" placeholder="0,00" /></label>
                    <p className="note">Com tamanhos, deixe o preço em branco.</p>
                    <SizeFields />
                    <ImageInput name="foto" label="Foto do produto (opcional)" maxSide={1200} />
                    <ExtraFields />
                    <button className="solid" name="intent" value="produto">Adicionar produto</button>
                  </Form>
                </details>
                {category.products.length === 0 && (
                  <Form method="post" preventScrollReset>
                    <input type="hidden" name="id" value={category.id} />
                    <button className="ghost" name="intent" value="apagar-categoria">Excluir categoria</button>
                  </Form>
                )}
              </div>
            ))}
            <Form method="post" className="form" preventScrollReset key={categories.length}>
              <label>Nova categoria<input name="nome" required maxLength={60} placeholder="Pizzas, marmitas, doces, bebidas" /></label>
              <button className="solid" name="intent" value="categoria">Criar categoria</button>
            </Form>
          </section>

          <section className="block" id="entrega">
            <h2>Taxas de entrega</h2>
            <ul className="rows">
              {fees.map((f) => (
                <li key={f.max_distance_m}>
                  <span>Até {f.max_distance_m / 1000} km: {formatBRL(f.fee_cents)}</span>
                  <Form method="post" preventScrollReset>
                    <input type="hidden" name="id" value={f.max_distance_m} />
                    <button className="ghost" name="intent" value="apagar-taxa">Excluir</button>
                  </Form>
                </li>
              ))}
            </ul>
            <Form method="post" className="form" preventScrollReset key={fees.length}>
              <label>Até quantos km<input name="km" required inputMode="numeric" /></label>
              <label>Taxa<input name="valor" required inputMode="decimal" placeholder="0,00" /></label>
              <button className="solid" name="intent" value="taxa">Salvar taxa</button>
            </Form>
          </section>

          <section className="block" id="dados">
            <h2>Dados da loja</h2>
            <Form method="post" className="form" preventScrollReset key={store.id}>
              <label>Nome<input name="nome" required maxLength={80} defaultValue={store.name} /></label>
              <label>Descrição<input name="descricao" maxLength={500} defaultValue={store.description} /></label>
              <label>WhatsApp que recebe os pedidos<input name="whatsapp" inputMode="tel" maxLength={20} placeholder="11 99999-0000" defaultValue={store.phone ?? ""} /></label>
              <label>Chave Pix (opcional)<input name="pix" maxLength={140} defaultValue={store.pix_key ?? ""} /></label>
              <label>Pedido mínimo<input name="minimo" inputMode="decimal" defaultValue={moneyInput(store.min_order_cents)} /></label>
              <label>Tempo de preparo (minutos)<input name="preparo" inputMode="numeric" defaultValue={store.prep_time_minutes} /></label>
              <label className="choice"><input name="pausada" type="checkbox" defaultChecked={store.is_paused} />Pausar pedidos (loja fechada)</label>
              <button className="solid big" name="intent" value="loja">Salvar dados</button>
            </Form>
          </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
