/** Ingredientes que o cliente pode pedir para tirar, separados por vírgula. */
export const IngredientsField = ({ value }: { value?: string[] }) => (
  <label>Ingredientes que o cliente pode tirar
    <input name="ingredientes" maxLength={1300} defaultValue={value?.join(", ")} placeholder="Separe os itens por vírgula" />
  </label>
);
