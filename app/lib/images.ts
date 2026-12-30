/** Endereço público de uma imagem guardada no bucket "imagens". */
export const imageUrl = (base: string, path: string | null) => (path ? `${base}/storage/v1/object/public/imagens/${path}` : null);
