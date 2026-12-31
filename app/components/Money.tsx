/** Campo de valor com o "R$" já no lugar. */
export function Money({ label, name, value, required }: { label: string; name: string; value?: string; required?: boolean }) {
  return (
    <label>
      {label}
      <span className="money">
        <span aria-hidden="true">R$</span>
        <input name={name} aria-label={label} inputMode="decimal" placeholder="0,00" defaultValue={value} required={required} />
      </span>
    </label>
  );
}
