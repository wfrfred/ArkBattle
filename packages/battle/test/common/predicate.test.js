// Contract: [api-conventions](../../../../docs/architecture/api-conventions.md#查询与候选).
import assert from "node:assert/strict";
import { test } from "node:test";
import { create } from "../../dist/core/common/query.js";
import { and, by } from "../../dist/core/common/predicate.js";

test("by projects the input and and tests the same input, short-circuiting on false", () => {
    const visits = [];
    const matches = and(
        by(value => {
            visits.push(`project ${value.id}`);
            return value.stats;
        }, stats => {
            visits.push(`capacity ${stats.capacity}`);
            return stats.capacity > 0;
        }),
        value => {
            visits.push(`eligible ${value.id}`);
            return value.eligible;
        },
        value => {
            visits.push(`accept ${value.id}`);
            return true;
        },
    );
    const values = [
        { id: "a", stats: { capacity: 0 }, eligible: true },
        { id: "b", stats: { capacity: 2 }, eligible: false },
        { id: "c", stats: { capacity: 1 }, eligible: true },
    ];

    assert.deepEqual(create(() => values.values()).filter(matches).toArray(), [values[2]]);
    assert.deepEqual(visits, [
        "project a", "capacity 0",
        "project b", "capacity 2", "eligible b",
        "project c", "capacity 1", "eligible c", "accept c",
    ]);
});
