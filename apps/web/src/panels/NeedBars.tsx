import { level, NEED_IDS, needWord, type NeedId, type Needs } from "../office-model/index.ts";

const LABELS: Readonly<Record<NeedId, string>> = {
  energy: "Energy",
  coffee: "Coffee",
  hunger: "Hunger",
  fun: "Fun",
  company: "Company",
};
const label = (id: NeedId): string => {
  // eslint-disable-next-line security/detect-object-injection -- id is one of the five fixed NeedIds
  return LABELS[id];
};

/**
 * An agent's five needs, one row each: the name, a bar and the level in a word ("Low", "Okay", "Full"). A real
 * `<meter>` per need, so screen readers hear "Coffee: low"; the word is hidden from them to avoid saying it
 * twice. The bar's colour follows the level (red, amber, green), but is never the only signal.
 */
export function NeedBars({ needs }: { readonly needs: Needs }) {
  return (
    <div className="need-bars">
      {NEED_IDS.map((id) => {
        const value = level(needs, id);
        const word = needWord(value);
        return (
          <label key={id} className="need-row" data-level={word}>
            <span className="need-name">{label(id)}</span>
            <meter
              min={0}
              max={1}
              low={0.34}
              high={0.75}
              optimum={1}
              value={value}
              aria-valuetext={`${label(id)}: ${word}`}
            />
            <span className="need-word" aria-hidden="true">
              {word.charAt(0).toUpperCase() + word.slice(1)}
            </span>
          </label>
        );
      })}
    </div>
  );
}
