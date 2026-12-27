import { assertNonnegativeSafeInteger } from "arkbattle/core/common/assert.js";
import type { pool } from "../pool/index.js";
import { canUseBenefit, type Product, type ShopState } from "./shop.js";

export type RefreshTerm = {
    readonly id: string;
    readonly benefit: string | null;
} & (
    | { readonly type: "GUARANTEE"; readonly count: number; readonly allowNextTier: boolean }
    | { readonly type: "PREFER"; readonly count: number }
    | { readonly type: "FILTER" }
);

export type RefreshRequirement = RefreshTerm & {
    readonly matches: (definition: Product) => boolean;
};

type Rule = RefreshTerm & {
    readonly products: ReadonlySet<Product>;
};

function term(rule: RefreshTerm): RefreshTerm {
    const { id, benefit, type } = rule;

    switch (type) {
        case "FILTER":
            return { id, benefit, type };

        case "PREFER":
            return { id, benefit, type, count: rule.count };

        case "GUARANTEE":
            return { id, benefit, type, count: rule.count, allowNextTier: rule.allowNextTier };
    }
}

export interface StockRow {
    readonly slots: readonly number[];
    readonly candidates: pool.View<Product>;
}

export interface StockPlan {
    readonly shop: ShopState;
    readonly rows: readonly StockRow[];
    readonly rules: readonly Rule[];
    readonly terms: readonly RefreshTerm[];
    readonly required: readonly number[];
}

function eligibleRules(
    shop: ShopState,
    rows: readonly StockRow[],
    requirements: readonly RefreshRequirement[],
): readonly Rule[] {
    const reserved: string[] = [];
    const active: Rule[] = [];

    for (const rule of requirements) {
        if (rule.type !== "FILTER") {
            assertNonnegativeSafeInteger(rule.count, "refresh requirement count");

            if (!rule.count) {
                continue;
            }
        }
        if (!canUseBenefit(shop, reserved, rule.benefit)) {
            continue;
        }

        const products = new Set<Product>();

        for (const { candidates } of rows) {
            for (const { definition } of candidates) {
                if (rule.matches(definition)) {
                    products.add(definition);
                }
            }
        }

        if (rule.type === "PREFER" && products.size === 0) {
            continue;
        }
        if (rule.benefit !== null) {
            reserved.push(rule.benefit);
        }

        active.push({ ...term(rule), products });
    }

    return active;
}

export function afterPick(row: StockRow, picked: Product): StockRow {
    return {
        slots: row.slots.slice(1),
        candidates: row.candidates
            .map((entry) =>
                entry.definition === picked
                    ? { definition: picked, remaining: entry.remaining - 1 }
                    : entry,
            )
            .filter((entry) => entry.remaining > 0),
    };
}

export function outstanding(
    rules: readonly Rule[],
    counts: readonly number[],
    product: Product,
): number[] {
    return counts.map((count, i) => (count && rules[i]!.products.has(product) ? count - 1 : count));
}

function allowed(
    level: number,
    rules: readonly Rule[],
    needs: readonly number[],
    product: Product,
): boolean {
    return (
        product.tier <= level ||
        rules.some(
            (rule, i) =>
                rule.type === "GUARANTEE" &&
                rule.allowNextTier &&
                needs[i]! > 0 &&
                rule.products.has(product),
        )
    );
}

// 同排中命中相同保底的同阶商品在试排时可以互换。
function groupKey(rules: readonly Rule[], product: Product): string {
    let key = String(product.tier);

    for (const rule of rules) {
        if (rule.type === "GUARANTEE") {
            key += rule.products.has(product) ? "1" : "0";
        }
    }

    return key;
}

function canFulfill(
    rows: readonly StockRow[],
    level: number,
    rules: readonly Rule[],
    needs: readonly number[],
    pending: readonly number[],
): boolean {
    if (!needs.some(Boolean)) {
        return true;
    }

    const slots = rows.reduce((total, row) => total + row.slots.length, 0);
    if (needs.some((count) => count > slots)) {
        return false;
    }

    const [row, ...rest] = rows;
    if (!row) {
        return false;
    }

    if (row.slots.length) {
        const choices = row.candidates
            .filter(({ definition }) =>
                needs.some((n, i) => n && rules[i]!.products.has(definition)),
            )
            .distinct(({ definition }) => groupKey(rules, definition));

        for (const { definition } of choices) {
            const next = [afterPick(row, definition), ...rest];
            const remaining = outstanding(rules, needs, definition);
            const later = outstanding(rules, pending, definition);
            if (allowed(level, rules, needs, definition)) {
                if (canFulfill(next, level, rules, remaining, later)) {
                    return true;
                }

                continue;
            }

            // 借用后项的越级资格时，该项的剩余缺额也必须能兑现。
            for (const [index, count] of pending.entries()) {
                if (count && rules[index]!.products.has(definition)) {
                    const borrowed = remaining.slice();
                    borrowed[index] = count - 1;

                    if (canFulfill(next, level, rules, borrowed, later)) {
                        return true;
                    }
                }
            }
        }
    }

    return canFulfill(rest, level, rules, needs, pending);
}

function planGuarantees(
    rows: readonly StockRow[],
    level: number,
    rules: readonly Rule[],
    automatic: boolean,
): readonly number[] | null {
    const required = rules.map((rule) => (rule.type === "GUARANTEE" ? rule.count : 0));
    if (canFulfill(rows, level, rules, required, [])) {
        return required;
    }
    if (!automatic) {
        return null;
    }

    const pending = rules.map((rule) =>
        rule.type === "GUARANTEE" && rule.allowNextTier ? rule.count : 0,
    );
    required.fill(0);

    for (const [i, rule] of rules.entries()) {
        if (rule.type === "GUARANTEE") {
            pending[i] = 0;
            required[i] = rule.count;

            if (!canFulfill(rows, level, rules, required, pending)) {
                required[i] = 0;
            }
        }
    }

    return canFulfill(rows, level, rules, required, []) ? required : null;
}

export function resolveRequirements(
    shop: ShopState,
    listings: readonly StockRow[],
    requirements: readonly RefreshRequirement[],
    automatic: boolean,
): StockPlan | null {
    function solve(requested: readonly RefreshRequirement[]): StockPlan | null {
        const rules = eligibleRules(shop, listings, requested);
        const filters = rules.filter((rule) => rule.type === "FILTER");
        const rows =
            filters.length === 0
                ? listings
                : listings.map(({ slots, candidates }) => ({
                      slots,
                      candidates: candidates.filter(({ definition }) =>
                          filters.every((rule) => rule.products.has(definition)),
                      ),
                  }));
        const required = planGuarantees(rows, shop.level, rules, automatic);
        if (!required) {
            return null;
        }

        const available = ({ definition }: pool.Entry<Product>) =>
            allowed(shop.level, rules, required, definition);
        if (!automatic && !rows.some((row) => row.candidates.some(available))) {
            return null;
        }

        if (filters.length) {
            for (const [index, row] of rows.entries()) {
                if (
                    !row.candidates.some(available) &&
                    listings[index]!.candidates.some(
                        ({ definition }) => definition.tier <= shop.level,
                    )
                ) {
                    return null;
                }
            }
        }

        return { shop, rows, rules, terms: rules.map(term), required };
    }

    const plan = solve(requirements);
    if (plan || !automatic || !requirements.some((rule) => rule.type === "FILTER")) {
        return plan;
    }

    return solve(requirements.filter((rule) => rule.type !== "FILTER"));
}

export function candidatesForSlot(
    plan: StockPlan,
    row: StockRow,
    later: readonly StockRow[],
    needs: readonly number[],
    preferences: readonly number[],
): pool.View<Product> {
    const { rules, shop } = plan;
    let candidates = row.candidates.filter(({ definition }) =>
        allowed(shop.level, rules, needs, definition),
    );

    if (needs.some(Boolean)) {
        const eligible = new Set<string>();

        for (const { definition } of candidates.distinct((entry) =>
            groupKey(rules, entry.definition),
        )) {
            const next = [afterPick(row, definition), ...later];
            if (canFulfill(next, shop.level, rules, outstanding(rules, needs, definition), [])) {
                eligible.add(groupKey(rules, definition));
            }
        }

        candidates = candidates.filter(({ definition }) =>
            eligible.has(groupKey(rules, definition)),
        );
    }

    for (const [i, count] of preferences.entries()) {
        if (count) {
            const preferred = candidates.filter(({ definition }) =>
                rules[i]!.products.has(definition),
            );
            if (preferred.some(() => true)) {
                candidates = preferred;
            }
        }
    }

    return candidates;
}
