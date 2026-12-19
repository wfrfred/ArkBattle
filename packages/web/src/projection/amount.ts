export function displayAmount(amount: number): number {
    return amount < 1 ? Number(amount.toPrecision(2)) : Math.round(amount);
}
