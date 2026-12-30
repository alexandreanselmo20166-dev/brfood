import type { Dish } from "../lib/demo-stores";

/** Ilustração própria usada enquanto a loja não tem foto. */
export function Plate({ dish }: { dish: Dish }) {
  return (
    <svg className="plate" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="38" fill="#fff" />
      {dish === "pizza" && (
        <>
          <circle cx="50" cy="50" r="31" fill="#efc27a" />
          <circle cx="50" cy="50" r="25" fill="#c8412b" />
          {[[40, 40], [61, 44], [47, 62], [62, 61]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5.5" fill="#fff3d6" />)}
          <path fill="#1f7a4d" d="M49 46q7-8 12-3-5 8-12 3M38 54q8-2 9 5-9 3-9-5" />
        </>
      )}
      {dish === "burger" && (
        <>
          <path fill="#e59a3c" d="M22 47c0-30 56-30 56 0z" />
          <path fill="#1f7a4d" d="M20 47h60q-5 9-10 3t-10 2-10-2-10 2-10-2-10-3" />
          <rect x="22" y="54" width="56" height="10" rx="5" fill="#6d3b1f" />
          <path fill="#e59a3c" d="M23 66h54q-2 10-12 10H35q-10 0-12-10" />
          {[[38, 33], [50, 29], [62, 34]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="2.4" ry="1.4" fill="#fff3d6" />)}
        </>
      )}
      {dish === "salada" && (
        <>
          <circle cx="50" cy="50" r="30" fill="#2f8a57" />
          {[[38, 40], [60, 36], [64, 60], [42, 63]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="8" fill="#9ccc65" />)}
          {[[52, 50], [36, 53], [56, 68], [68, 46]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill="#d94a32" />)}
          <path fill="#ffa41b" d="M45 30l8 3-6 9zM28 46l9-2-4 9z" />
        </>
      )}
      {dish === "acai" && (
        <>
          <circle cx="50" cy="50" r="31" fill="#4a1d5c" />
          {[[38, 36], [34, 50], [39, 64]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="7" fill="#f6dc8b" />)}
          <path stroke="#c99545" strokeWidth="7" strokeDasharray="2 2" d="M52 24v52" />
          {[[65, 44], [69, 59], [63, 73]].map(([x, y]) => <path key={y} fill="#d6304a" d={`M${x} ${y}l-6-10q6-6 12 0z`} />)}
        </>
      )}
    </svg>
  );
}
