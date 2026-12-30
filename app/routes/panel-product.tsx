import { Form, Link, redirect } from "react-router";
import { PageHero } from "../components/PageHero";
import { ProductArt } from "../components/ProductArt";
import { ExtraFields, SizeFields } from "../components/ExtraFields";
import { ImageInput } from "../components/ImageInput";
import { cloudflareContext } from "../lib/context";
import { readExtras, readSizes } from "../lib/extras";
import { addExtras, addSizes, removeOption } from "../lib/extras.server";
import { imageUrl } from "../lib/images";
import { readImage, removeImage, saveImage } from "../lib/images.server";
import { formatBRL } from "../lib/demo-stores";
import { FormError, integer, money, moneyInput, text } from "../lib/forms";
import { check, dbContext, formAction, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import type { Route } from "./+types/panel-product";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

const RULES = { sum: "soma cada escolha", max: "cobra só a mais cara", avg: "cobra a média" } as const;

export async function loader({ params, context }: Route.LoaderArgs) {
  const db = context.get(dbContext);
  const { store } = await loadStore(db, context.get(userContext).id, params.slug);
  const { data: product, error } = await db.from("products")
    .select("id,name,description,price_cents,image_path,option_groups(id,name,min_select,max_select,price_rule,position,options(id,name,price_cents,position))")
    .eq("id", params.id).eq("store_id", store.id).maybeSingle();
  if (error || !product) throw new Response(null, { status: 404 });
  return { slug: store.slug, product, image: imageUrl(context.get(cloudflareContext).env.SUPABASE_URL, product.image_path) };
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const db = context.get(dbContext);
  const { store } = await loadStore(db, context.get(userContext).id, params.slug);
  const form = await request.formData();
  const store_id = store.id;
  const product_id = params.id;
  const id = String(form.get("id") ?? "");

  const current = async () => {
    const found = await db.from("products").select("image_path").eq("id", product_id).eq("store_id", store_id).maybeSingle();
    check(found);
    if (!found.data) throw new FormError("Produto não encontrado.");
    return found.data.image_path;
  };

  return formAction(async () => {
    switch (String(form.get("intent"))) {
      case "produto":
        return check(await db.from("products").update({
          name: text(form, "nome", "Nome", 100), description: text(form, "descricao", "Descrição", 500, false),
          price_cents: money(form, "preco", "Preço"),
        }).eq("id", product_id).eq("store_id", store_id).select("id"));
      case "apagar-produto": {
        const image = await current();
        check(await db.from("products").delete().eq("id", product_id).eq("store_id", store_id).select("id"));
        await removeImage(db, image);
        return redirect(`/painel/${store.slug}`);
      }
      case "foto": {
        const image = await readImage(form, "foto");
        if (!image) throw new FormError("Escolha uma foto.");
        const old = await current();
        const path = await saveImage(db, store_id, image);
        const saved = await db.from("products").update({ image_path: path }).eq("id", product_id).eq("store_id", store_id).select("id");
        if (saved.error || saved.data.length === 0) await removeImage(db, path);
        check(saved);
        return removeImage(db, old);
      }
      case "remover-foto": {
        const old = await current();
        check(await db.from("products").update({ image_path: null }).eq("id", product_id).eq("store_id", store_id).select("id"));
        return removeImage(db, old);
      }
      case "adicionais": {
        const extras = readExtras(form);
        if (extras.length === 0) throw new FormError("Escreva o nome do adicional.");
        await current(); // o produto precisa ser desta loja
        return addExtras(db, store_id, product_id, extras);
      }
      case "grupo": {
        const min = integer(form, "min", "Mínimo", 0, 20);
        const max = integer(form, "max", "Máximo", 1, 20);
        if (min > max) throw new FormError("O mínimo não pode passar do máximo.");
        const rule = String(form.get("regra"));
        if (!(rule in RULES)) throw new FormError("Escolha como cobrar.");
        return check(await db.from("option_groups").insert({
          store_id, product_id, name: text(form, "nome", "Nome do grupo", 60), min_select: min, max_select: max, price_rule: rule,
        }).select("id"));
      }
      case "apagar-grupo":
        return check(await db.from("option_groups").delete().eq("id", id).eq("store_id", store_id).select("id"));
      case "opcao":
        return check(await db.from("options").insert({
          store_id, group_id: id, name: text(form, "nome", "Opção", 60), price_cents: money(form, "preco", "Preço da opção"),
        }).select("id"));
      case "apagar-opcao":
        return removeOption(db, store_id, id);
      case "preco-opcao": {
        const cents = money(form, "preco", "Valor");
        if (cents === 0 && form.get("tamanho") === "sim") throw new FormError("Cada tamanho precisa de um valor maior que zero.");
        return check(await db.from("options").update({ price_cents: cents }).eq("id", id).eq("store_id", store_id).select("id"));
      }
      case "tamanhos": {
        const sizes = readSizes(form);
        if (sizes.length === 0) throw new FormError("Escreva o nome e o valor do tamanho.");
        return addSizes(db, store_id, product_id, sizes);
      }
      default:
        throw new FormError("Ação desconhecida.");
    }
  });
}

/** Opções com valor editável na própria linha. */
function PriceList({ options, size = false }: { options: { id: string; name: string; price_cents: number; position: number }[]; size?: boolean }) {
  return (
    <ul className="rows prices">
      {[...options].sort((a, b) => a.price_cents - b.price_cents).map((o) => (
        <li key={`${o.id}-${o.price_cents}`}>
          <Form method="post" preventScrollReset>
            <input type="hidden" name="id" value={o.id} />
            {size && <input type="hidden" name="tamanho" value="sim" />}
            <label>{o.name}<input name="preco" inputMode="decimal" required defaultValue={moneyInput(o.price_cents)} /></label>
            <button className="ghost" name="intent" value="preco-opcao" aria-label={`Salvar valor: ${o.name}`}>Salvar</button>
            <button className="ghost" name="intent" value="apagar-opcao" aria-label={`Excluir ${o.name}`}>Excluir</button>
          </Form>
        </li>
      ))}
    </ul>
  );
}

export default function PanelProduct({ loaderData, actionData }: Route.ComponentProps) {
  const { slug, product, image } = loaderData;
  const optionCount = product.option_groups.reduce((n, g) => n + g.options.length, 0);
  const sizes = product.option_groups.find((g) => g.name === "Tamanho" && g.price_rule === "sum");
  const extras = product.option_groups.find((g) => g.name === "Adicionais" && g.price_rule === "sum");
  const others = product.option_groups.filter((g) => g !== sizes && g !== extras).sort((a, b) => a.position - b.position);

  return (
    <>
      <PageHero seed={product.name} title={product.name}>
        <p><Link className="hero-button" to={`/painel/${slug}`}>Voltar para a loja</Link></p>
      </PageHero>
      <div className="wrap columns">
      <div className="side">
        <div className="preview">
          <ProductArt name={product.name} category="" image={image} />
          {!image && <p className="note">Sem foto, o cliente vê esta ilustração.</p>}
        </div>
        <div className="block">
          <Form method="post" encType="multipart/form-data" className="form" key={product.image_path}>
            <ImageInput name="foto" label="Foto do produto" maxSide={1200} required />
            <button className="solid" name="intent" value="foto">Salvar foto</button>
          </Form>
          {image && <Form method="post"><button className="ghost" name="intent" value="remover-foto">Remover foto</button></Form>}
        </div>
      </div>
      <div className="stack">
      {actionData?.error && <p className="error toast" role="alert">{actionData.error}</p>}
      {actionData && !actionData.error && <p className="saved toast" role="status">Salvo</p>}
      <Form method="post" className="form block" key={product.id}>
        <label>Nome<input name="nome" required maxLength={100} defaultValue={product.name} /></label>
        <label>Descrição<input name="descricao" maxLength={500} defaultValue={product.description} /></label>
        {sizes && product.price_cents === 0
          ? <><input type="hidden" name="preco" value={moneyInput(product.price_cents)} /><p className="note">O preço deste produto é definido por tamanho, logo abaixo.</p></>
          : <label>Preço<input name="preco" inputMode="decimal" defaultValue={moneyInput(product.price_cents)} /></label>}
        <button className="solid" name="intent" value="produto">Salvar produto</button>
      </Form>

      <section className="block">
        <h2>Tamanhos</h2>
        {sizes && <PriceList options={sizes.options} size />}
        <Form method="post" className="form" preventScrollReset key={`tamanhos-${optionCount}`}>
          <SizeFields legend={sizes ? "Novos tamanhos" : "Criar tamanhos"} />
          <button className="solid" name="intent" value="tamanhos">Salvar tamanhos</button>
        </Form>
      </section>

      <Form method="post" className="form block" preventScrollReset key={`adicionais-${optionCount}`}>
        <h2>Adicionais</h2>
        {extras && <p className="note">Já cadastrados: altere o valor ou exclua abaixo.</p>}
        <ExtraFields />
        <button className="solid" name="intent" value="adicionais">Salvar adicionais</button>
      </Form>

      {extras && <section className="block"><h3>Valores dos adicionais</h3><PriceList options={extras.options} /></section>}

      <h2>Outras escolhas do cliente</h2>
      <p className="note">Use para sabores, ponto da carne ou acompanhamentos.</p>
      {others.map((group) => (
        <section key={group.id} className="block">
          <h3>{group.name}</h3>
          <p className="note">De {group.min_select} a {group.max_select}, {RULES[group.price_rule as keyof typeof RULES]}.</p>
          <ul className="rows">
            {group.options.map((o) => (
              <li key={o.id}>
                <span>{o.name}: {formatBRL(o.price_cents)}</span>
                <Form method="post" preventScrollReset>
                  <input type="hidden" name="id" value={o.id} />
                  <button className="ghost" name="intent" value="apagar-opcao" aria-label={`Excluir ${o.name}`}>Excluir</button>
                </Form>
              </li>
            ))}
          </ul>
          <Form method="post" className="form" preventScrollReset key={group.options.length}>
            <input type="hidden" name="id" value={group.id} />
            <label>Nova opção em {group.name}<input name="nome" required maxLength={60} /></label>
            <label>Preço em {group.name}<input name="preco" required inputMode="decimal" defaultValue="0,00" /></label>
            <button className="solid" name="intent" value="opcao">Adicionar opção em {group.name}</button>
          </Form>
          <Form method="post" preventScrollReset>
            <input type="hidden" name="id" value={group.id} />
            <button className="ghost" name="intent" value="apagar-grupo">Excluir grupo {group.name}</button>
          </Form>
        </section>
      ))}

      <Form method="post" className="form block" preventScrollReset key={product.option_groups.length}>
        <h3>Novo grupo</h3>
        <label>Nome do grupo<input name="nome" required maxLength={60} placeholder="Sabores, ponto da carne, acompanhamento" /></label>
        <label>Mínimo de escolhas<input name="min" inputMode="numeric" defaultValue="0" /></label>
        <label>Máximo de escolhas<input name="max" inputMode="numeric" defaultValue="1" /></label>
        <label>Como cobrar
          <select name="regra" defaultValue="sum">
            <option value="sum">Somar cada escolha (adicionais)</option>
            <option value="max">Cobrar só a mais cara (meio a meio)</option>
            <option value="avg">Cobrar a média (meio a meio)</option>
          </select>
        </label>
        <button className="solid" name="intent" value="grupo">Criar grupo</button>
      </Form>

      <details className="danger">
        <summary>Excluir este produto</summary>
        <Form method="post"><button className="ghost" name="intent" value="apagar-produto">Excluir {product.name} de vez</button></Form>
      </details>
      </div>
      </div>
    </>
  );
}
