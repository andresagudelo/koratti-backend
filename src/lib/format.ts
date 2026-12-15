const cop = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
const millones = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });

export const formatCOP = (v: number) => cop.format(v);
export const formatM = (v: number) => `$${millones.format(v / 1_000_000)} M`;
export const formatPct = (v: number) => `${millones.format(v * 100)} %`;
