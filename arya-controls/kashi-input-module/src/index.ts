/* Arya KashiInput Module — entry point; do not alter without approval. */
import { KashiInput } from "./kashi-input.js";
export { KashiInput };
export const registerAryaKashiInput = () => {
  if (!customElements.get("arya-kashi-input")) customElements.define("arya-kashi-input", KashiInput);
};
registerAryaKashiInput();
