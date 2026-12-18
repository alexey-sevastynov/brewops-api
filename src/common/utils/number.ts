export function roundToPrecision(value: number, decimals = 2) {
    return Number(value.toFixed(decimals));
}

export function formatPercent(value: number, decimals = 2) {
    const percentFormatter = new Intl.NumberFormat("uk-UA", {
        minimumFractionDigits: 0,
        maximumFractionDigits: decimals,
    });

    return `${percentFormatter.format(value)} %`;
}

export function formatNumber(value: number, decimals = 0) {
    const numberFormatter = new Intl.NumberFormat("uk-UA", {
        minimumFractionDigits: 0,
        maximumFractionDigits: decimals,
    });

    return numberFormatter.format(value);
}

export function formatNumberFixed(value: number, decimals = 2) {
    const numberFormatter = new Intl.NumberFormat("uk-UA", {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    });

    return numberFormatter.format(value);
}

export function toNumber(value: string | number | undefined) {
    if (value === undefined || value === "") return undefined;

    const result = Number(value);

    return Number.isFinite(result) ? result : undefined;
}
