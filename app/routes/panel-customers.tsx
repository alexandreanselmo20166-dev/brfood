import { redirect } from "react-router";
import type { Route } from "./+types/panel-customers";

/** Endereço antigo: a lista de clientes agora fica na gestão da loja. */
export function loader({ params }: Route.LoaderArgs) {
  return redirect(`/gestao/${params.slug}/clientes`);
}
