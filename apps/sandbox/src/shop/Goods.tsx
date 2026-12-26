import { Artwork } from "../Artwork.js";
import { operators, type Offer } from "./session.js";

export function nameOf(offer: Offer): string {
    return "operatorId" in offer ? operators.get(offer.operatorId)!.name : offer.name;
}

export function Price({ value }: { value: number }) {
    return (
        <span class="shop-price">
            <i aria-hidden="true" />
            {value}
        </span>
    );
}

interface GoodsProps {
    readonly offer: Offer;
    readonly frozen: boolean;
    readonly selected: boolean;
    readonly blocked: string | null;
    readonly inspect: () => void;
    readonly buy: () => void;
}

export function Goods({ offer, frozen, selected, blocked, inspect, buy }: GoodsProps) {
    const name = nameOf(offer);
    const operator = "operatorId" in offer ? operators.get(offer.operatorId) : null;
    return (
        <button
            class={`shop-goods tier-${offer.tier}`}
            aria-label={`${selected ? (blocked ?? "购买") : "查看"} ${name}，${offer.tier} 阶，${offer.price} 资金`}
            aria-pressed={selected}
            onClick={selected ? buy : inspect}
        >
            <span class="shop-image">
                {"operatorId" in offer ? (
                    <Artwork kind="portrait" id={offer.operatorId} />
                ) : (
                    <Artwork kind="item" id={offer.iconId} class="shop-item" />
                )}
            </span>
            <span class="shop-tier">
                <Artwork kind="shop" id={`shopCard/img_chess_level_${offer.tier}`} />
                <span>{offer.tier} 阶</span>
            </span>
            <Price value={offer.price} />
            <span class="shop-label">
                {operator && <Artwork kind="profession" id={operator.id} />}
                <strong>{name}</strong>
            </span>
            <span class="shop-bonds">
                {"operatorId" in offer ? (
                    offer.bonds.map((bond) => (
                        <span key={bond.id}>
                            <Artwork kind="bond" id={bond.id} />
                            {bond.name}
                        </span>
                    ))
                ) : (
                    <span>
                        <Artwork kind="shop" id="shopCard/icon_item" />
                        装备
                    </span>
                )}
            </span>
            {frozen && (
                <span class="shop-ice">
                    <Artwork kind="shop" id="shopCard/ice_matte" />
                    <Artwork kind="shop" id="shopPanel/frozen_icon" />
                </span>
            )}
            {selected && (
                <span class="shop-confirm">
                    {blocked ?? (
                        <>
                            购买 <Price value={offer.price} />
                        </>
                    )}
                </span>
            )}
        </button>
    );
}

export function Details({ offer }: { offer: Offer }) {
    const operator = "operatorId" in offer ? operators.get(offer.operatorId)! : null;
    return (
        <aside class={`shop-details tier-${offer.tier}`}>
            <header>
                <strong>{nameOf(offer)}</strong>
                {"operatorId" in offer && operator ? (
                    <>
                        <span>
                            {operator.profession} · {operator.branch}
                        </span>
                        <Artwork kind="skill" id={operator.skills[offer.skillIndex]!.id} />
                        <span>
                            S{offer.skillIndex + 1} {operator.skills[offer.skillIndex]!.name}
                        </span>
                    </>
                ) : (
                    <span>装备</span>
                )}
            </header>
            <p>{offer.description}</p>
            <small>图鉴预览 · 驻守特质、盟约和装备加成暂未生效</small>
        </aside>
    );
}
