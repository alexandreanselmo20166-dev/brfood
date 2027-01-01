import { Form, Link, redirect } from "react-router";
import { Money } from "../components/Money";
import { Sheet } from "../components/Sheet";
import { useSheet } from "../components/useSheet";
import { ProductArt } from "../components/ProductArt";
import { ExtraFields, SizeFields } from "../components/ExtraFields";
import { IngredientsField } from "../components/IngredientsField";
import { ImageInput } from "../components/ImageInput";
import { cloudflareContext } from "../lib/context";
import { readExtras, readIngredients, readSizes } from "../lib/extras";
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
    .select("id,name,description,ingredients,price_cents,image_path,option_groups(id,name,min_select,max_select,price_rule,position,options(id,name,price_cents,position))")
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
          price_cents: money(form, "preco", "Preço"), ingredients: readIngredients(form),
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

type Option = { id: string; name: string; price_cents: number };
type Open =
  | { kind: "info" | "foto" | "tamanhos" | "adicionais" | "grupo" | "apagar" }
  | { kind: "opcao"; groupId: string; groupName: string }
  | { kind: "valor"; option: Option; size: boolean };

/** Cada opção é um selo com o valor: tocar abre para mudar ou excluir. */
function Stamps({ options, plus, onPick, onAdd, sum = false }:
  { options: Option[]; plus: string; onPick: (o: Option) => void; onAdd: () => void; sum?: boolean }) {
  return (
    <ul className="stamps">
      {[...options].sort((a, b) => a.price_cents - b.price_cents).map((o) => (
        <li key={o.id}>
          <button type="button" className="stamp" onClick={() => onPick(o)}>
            <small>{o.name}</small><strong>{sum && "+ "}{formatBRL(o.price_cents)}</strong>
          </button>
        </li>
      ))}
      <li><button type="button" className="stamp empty" onClick={onAdd}><span aria-hidden="true">+</span>{plus}</button></li>
    </ul>
  );
}

export default function PanelProduct({ loaderData, actionData }: Route.ComponentProps) {
  const { slug, product, image } = loaderData;
  const [sheet, setSheet] = useSheet<Open>(actionData);
  const sizes = product.option_groups.find((g) => g.name === "Tamanho" && g.price_rule === "sum");
  const extras = product.option_groups.find((g) => g.name === "Adicionais" && g.price_rule === "sum");
  const others = product.option_groups.filter((g) => g !== sizes && g !== extras).sort((a, b) => a.position - b.position);
  const bySize = !!sizes && product.price_cents === 0;
  const close = () => setSheet(null);
  const error = actionData?.error;
  const pickSize = (option: Option) => setSheet({ kind: "valor", option, size: true });
  const pick = (option: Option) => setSheet({ kind: "valor", option, size: false });

  return (
    <div className="editor-page">
      <div className="product-canvas">
        <div className="canvas-art">
          <ProductArt name={product.name} category="" image={image} />
          <button type="button" className="pill on-art" onClick={() => setSheet({ kind: "foto" })}>{image ? "Trocar foto" : "Colocar foto"}</button>
        </div>
        <div className="wrap product-head">
          <Link className="link-button" to={`/painel/${slug}`}>Voltar para a loja</Link>
          <h1>{product.name}</h1>
          {product.description && <p className="lede">{product.description}</p>}
          <p className="price-tag">{bySize ? "Preço por tamanho" : formatBRL(product.price_cents)}</p>
          <button type="button" className="pill" onClick={() => setSheet({ kind: "info" })}>Editar nome e preço</button>
        </div>
      </div>

      <div className="wrap editor-body">
        {error && !sheet && <p className="error toast" role="alert">{error}</p>}
        <section aria-labelledby="ingredientes">
          <h2 id="ingredientes">Ingredientes</h2>
          <p className="note">{product.ingredients.length ? `O cliente pode tirar: ${product.ingredients.join(", ")}.` : "Liste o que o cliente pode pedir para tirar."}</p>
          <button type="button" className="pill" onClick={() => setSheet({ kind: "info" })}>Editar ingredientes</button>
        </section>
        <section aria-labelledby="tamanhos">
          <h2 id="tamanhos">Tamanhos</h2>
          <Stamps options={sizes?.options ?? []} plus="Novo tamanho" onPick={pickSize} onAdd={() => setSheet({ kind: "tamanhos" })} />
        </section>
        <section aria-labelledby="adicionais">
          <h2 id="adicionais">Adicionais</h2>
          <Stamps options={extras?.options ?? []} plus="Novo adicional" onPick={pick} onAdd={() => setSheet({ kind: "adicionais" })} sum />
        </section>
        {others.map((group) => (
          <section key={group.id} aria-labelledby={group.id}>
            <h2 id={group.id}>{group.name}</h2>
            <p className="note">De {group.min_select} a {group.max_select}, {RULES[group.price_rule as keyof typeof RULES]}.</p>
            <Stamps options={group.options} plus={`Nova opção em ${group.name}`} onPick={pick}
              onAdd={() => setSheet({ kind: "opcao", groupId: group.id, groupName: group.name })} />
            <Form method="post" preventScrollReset>
              <input type="hidden" name="id" value={group.id} />
              <button className="link-button" name="intent" value="apagar-grupo">Excluir grupo {group.name}</button>
            </Form>
          </section>
        ))}
        <button type="button" className="add-tile wide" onClick={() => setSheet({ kind: "grupo" })}>
          <span aria-hidden="true">+</span>Outra escolha (sabores, ponto, acompanhamento)
        </button>
        <button type="button" className="link-button" onClick={() => setSheet({ kind: "apagar" })}>Excluir este produto</button>
      </div>
      {actionData && !error && !sheet && <p key={JSON.stringify(product)} className="flash" role="status">Salvo</p>}

      {sheet?.kind === "foto" && (
        <Sheet title="Foto do produto" error={error} onClose={close}>
          <Form method="post" encType="multipart/form-data" className="form">
            <ImageInput name="foto" label="Foto do produto" current={image} maxSide={1200} required />
            <button className="solid big" name="intent" value="foto">Salvar foto</button>
          </Form>
          {image && <Form method="post"><button className="link-button" name="intent" value="remover-foto">Remover foto</button></Form>}
        </Sheet>
      )}
      {sheet?.kind === "info" && (
        <Sheet title="Nome e preço" error={error} onClose={close}>
          <Form method="post" className="form">
            <label className="headline">Nome<input name="nome" required maxLength={100} defaultValue={product.name} /></label>
            <label>Descrição<input name="descricao" maxLength={500} defaultValue={product.description} /></label>
            <IngredientsField value={product.ingredients} />
            {bySize
              ? <><input type="hidden" name="preco" value={moneyInput(product.price_cents)} /><p className="note">O preço deste produto é definido por tamanho.</p></>
              : <Money label="Preço" name="preco" value={moneyInput(product.price_cents)} />}
            <button className="solid big" name="intent" value="produto">Salvar produto</button>
          </Form>
        </Sheet>
      )}
      {(sheet?.kind === "tamanhos" || sheet?.kind === "adicionais") && (
        <Sheet title={sheet.kind === "tamanhos" ? "Novos tamanhos" : "Novos adicionais"} error={error} onClose={close}>
          <Form method="post" className="form">
            {sheet.kind === "tamanhos" ? <SizeFields legend="Tamanhos" /> : <ExtraFields />}
            <button className="solid big" name="intent" value={sheet.kind}>Salvar {sheet.kind}</button>
          </Form>
        </Sheet>
      )}
      {sheet?.kind === "valor" && (
        <Sheet title={sheet.option.name} error={error} onClose={close}>
          <Form method="post" className="form">
            <input type="hidden" name="id" value={sheet.option.id} />
            {sheet.size && <input type="hidden" name="tamanho" value="sim" />}
            <Money label="Valor" name="preco" value={moneyInput(sheet.option.price_cents)} required />
            <button className="solid big" name="intent" value="preco-opcao">Salvar valor</button>
          </Form>
          <Form method="post">
            <input type="hidden" name="id" value={sheet.option.id} />
            <button className="link-button" name="intent" value="apagar-opcao">Excluir {sheet.option.name}</button>
          </Form>
        </Sheet>
      )}
      {sheet?.kind === "opcao" && (
        <Sheet title={`Nova opção em ${sheet.groupName}`} error={error} onClose={close}>
          <Form method="post" className="form">
            <input type="hidden" name="id" value={sheet.groupId} />
            <label className="headline">Nome<input name="nome" required maxLength={60} /></label>
            <Money label="Valor" name="preco" value="0,00" required />
            <button className="solid big" name="intent" value="opcao">Adicionar opção</button>
          </Form>
        </Sheet>
      )}
      {sheet?.kind === "grupo" && (
        <Sheet title="Outra escolha do cliente" error={error} onClose={close}>
          <Form method="post" className="form">
            <label className="headline">Nome do grupo<input name="nome" required maxLength={60} placeholder="Sabores" /></label>
            <label>Mínimo de escolhas<input name="min" inputMode="numeric" defaultValue="0" /></label>
            <label>Máximo de escolhas<input name="max" inputMode="numeric" defaultValue="1" /></label>
            <label>Como cobrar
              <select name="regra" defaultValue="sum">
                <option value="sum">Somar cada escolha</option>
                <option value="max">Cobrar só a mais cara (meio a meio)</option>
                <option value="avg">Cobrar a média (meio a meio)</option>
              </select>
            </label>
            <button className="solid big" name="intent" value="grupo">Criar grupo</button>
          </Form>
        </Sheet>
      )}
      {sheet?.kind === "apagar" && (
        <Sheet title="Excluir este produto?" error={error} onClose={close}>
          <p>{product.name} sai do cardápio de vez.</p>
          <Form method="post" className="form"><button className="solid big" name="intent" value="apagar-produto">Excluir {product.name}</button></Form>
        </Sheet>
      )}
    </div>
  );
}
