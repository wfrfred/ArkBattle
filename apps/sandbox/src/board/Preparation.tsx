import { useContext, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { TileCoord } from "arkbattle-web";
import { shopCatalog } from "virtual:sandbox-shop";
import { Artwork, ArtworkContext } from "../Artwork.js";
import type { SandboxController } from "../controller.js";
import type { DeckCardSummary } from "../selectors.js";
import type { ShopItem } from "../shop/catalog.js";
import { numerals } from "../shop/Goods.js";
import { preparationArea } from "./area.js";

const chess = new Map(shopCatalog.operators.map((entry) => [entry.operatorId, entry]));

interface BoardProps {
    readonly controller: SandboxController;
    readonly dragging: DeckCardSummary["ref"] | null;
    readonly equipment: readonly (ShopItem | null)[];
    readonly swap: (from: number, to: number) => void;
    readonly inspect: (item: ShopItem) => void;
}

export function Preparation({ controller, dragging, equipment, swap, inspect }: BoardProps) {
    const anchors = useRef(new Map<HTMLElement, TileCoord>());
    const [moving, setMoving] = useState<{ index: number; x: number; y: number } | null>(null);
    const artwork = useContext(ArtworkContext);
    const { plan, resolveLabel } = controller.currentScenario();
    const area = preparationArea(plan);
    const bench = controller.benchCards();
    const placements = controller.placements();
    const overflow = bench.slice(area.hand.length);
    const deployed = placements.flatMap((entry) =>
        entry.cardRef === dragging ? [] : [{ id: entry.id, tile: entry.tile, stock: 1 }],
    );
    const reserves = area.hand.flatMap((tile, index) => {
        const card = bench[index];
        return card && card.ref !== dragging
            ? [{ id: card.unitDefId, tile, stock: card.stock }]
            : [];
    });
    const bonds = new Map<string, { name: string; count: number }>();
    for (const id of new Set(placements.map((entry) => entry.id))) {
        for (const bond of chess.get(id)?.bonds ?? []) {
            bonds.set(bond.id, { name: bond.name, count: (bonds.get(bond.id)?.count ?? 0) + 1 });
        }
    }

    function attach(tile: TileCoord) {
        return (element: HTMLElement | null) => {
            if (!element) {
                return;
            }
            const { current } = anchors;
            current.set(element, tile);
            return () => {
                current.delete(element);
            };
        };
    }

    useLayoutEffect(() => {
        let scheduled = 0;
        let last: { x: number; y: number } | undefined;
        function layout() {
            const origin = controller.project([0, 0]);
            if (origin && (origin.x !== last?.x || origin.y !== last.y)) {
                for (const [element, tile] of anchors.current) {
                    const point = controller.project(tile);
                    if (point) {
                        element.style.left = `${point.x}px`;
                        element.style.top = `${point.y}px`;
                        element.style.fontSize = `${point.width}px`;
                    }
                }
                last = origin;
            }
            scheduled = requestAnimationFrame(layout);
        }
        layout();
        return () => {
            cancelAnimationFrame(scheduled);
        };
    }, [area, controller, bench, placements, dragging]);

    function destination(x: number, y: number) {
        return area.equipment.findIndex((tile) => {
            const point = controller.project(tile);
            return (
                point &&
                Math.abs(point.x - x) <= point.width / 2 &&
                Math.abs(point.y - y) < point.width * 0.46
            );
        });
    }

    return (
        <>
            {bonds.size > 0 && (
                <div class="prep-bonds" aria-label="场上盟约成员数">
                    {[...bonds]
                        .sort((a, b) => b[1].count - a[1].count)
                        .map(([id, bond]) => (
                            <span
                                key={id}
                                title={`${bond.name} · 场上 ${bond.count} 人，尚未启用加成`}
                            >
                                <i>
                                    <Artwork kind="bond" id={id} />
                                    <b>{bond.count}</b>
                                </i>
                                {bond.name}
                            </span>
                        ))}
                </div>
            )}
            <div class="prep-anchors">
                {[...deployed, ...reserves].map(({ id, tile, stock }) => {
                    const operator = chess.get(id);
                    return (
                        <span
                            key={id + tile.join(",")}
                            class="prep-anchor"
                            data-tile={tile.join(",")}
                            ref={attach(tile)}
                        >
                            {operator ? (
                                <strong class={`tier-${operator.tier}`}>
                                    {numerals[operator.tier]}
                                </strong>
                            ) : (
                                stock > 1 && <strong>×{stock}</strong>
                            )}
                            {!artwork.avatar && <small>{resolveLabel(id)}</small>}
                        </span>
                    );
                })}
                {area.equipment.map((tile, index) => {
                    const item = equipment[index];
                    return (
                        <div
                            key={index}
                            class="prep-anchor"
                            data-tile={tile.join(",")}
                            ref={attach(tile)}
                        >
                            {item && (
                                <button
                                    class={`prep-item tier-${item.tier}`}
                                    aria-label={`装备格 ${index + 1} · ${item.name}`}
                                    title={item.name}
                                    style={moving?.index === index ? { opacity: 0.25 } : {}}
                                    onPointerDown={(event) => {
                                        if (event.button !== 0) {
                                            return;
                                        }
                                        event.currentTarget.setPointerCapture(event.pointerId);
                                        setMoving({ index, x: event.clientX, y: event.clientY });
                                    }}
                                    onPointerMove={(event) => {
                                        if (moving?.index === index) {
                                            setMoving({
                                                index,
                                                x: event.clientX,
                                                y: event.clientY,
                                            });
                                        }
                                    }}
                                    onPointerCancel={() => {
                                        setMoving(null);
                                    }}
                                    onPointerUp={(event) => {
                                        if (moving?.index !== index) {
                                            return;
                                        }
                                        setMoving(null);
                                        const to = destination(event.clientX, event.clientY);
                                        if (to === index) {
                                            inspect(item);
                                        } else if (to >= 0) {
                                            swap(index, to);
                                        }
                                    }}
                                    onClick={(event) => {
                                        if (!event.detail) {
                                            inspect(item);
                                        }
                                    }}
                                >
                                    <Artwork kind="item" id={item.iconId} />
                                    <span>{item.name}</span>
                                </button>
                            )}
                        </div>
                    );
                })}
                {moving && (
                    <div class="prep-moving" style={{ left: moving.x, top: moving.y }}>
                        <Artwork kind="item" id={equipment[moving.index]!.iconId} />
                    </div>
                )}
            </div>
            {overflow.length > 0 && (
                <div class="prep-overflow" aria-label="额外候补">
                    {overflow.map(
                        (card) =>
                            card && (
                                <button
                                    key={card.ref}
                                    onPointerDown={(event) => {
                                        if (event.button === 0) {
                                            event.preventDefault();
                                            controller.beginCardDrag(
                                                card,
                                                event.clientX,
                                                event.clientY,
                                                event.pointerId,
                                            );
                                        }
                                    }}
                                >
                                    {card.label} ×{card.stock}
                                </button>
                            ),
                    )}
                </div>
            )}
        </>
    );
}
