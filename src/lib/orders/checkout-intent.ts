// While checkout waits for the address or the name, is this text that
// answer — or the customer asking for something else (add or change a
// product, a question)? Keyword rules: free and instant. Pure.

const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')

/** Changing the order: always a request, even with numbers ("agrégame 2 poleras"). */
const ACTION =
  /\b(agreg\w*|anad\w*|sum(a|ar|ame|ale)|cambi\w*|quit\w*|sac(a|ar|ame|ale)|elimin\w*|borr\w*|cancel\w*|ya no|add|remove|change|cancel|instead)\b/

/** About products or the order: a request when there is no number in the text (addresses have numbers). */
const TOPIC =
  /\b(otr[oa]s?|mejor|talla|color(es)?|cantidad|producto?s?|carrito|precio|cuanto|stock|tienen|hay|catalogo|another|size|colou?r|product|cart|price|how much|catalog)\b/

/** Short replies that answer something else, never an address or a name. */
const SMALL_TALK = /^(si|sip|no|ok|okay|okey|ya|vale|listo|gracias|hola|buenas|yes|yeah|nope|thanks|hi|hello|espera|wait|un momento)[\s.!]*$/

export function isOtherRequest(text: string, step: 'address' | 'name'): boolean {
  const t = fold(text.trim())
  if (!t) return false
  if (t.includes('?') || t.includes('¿')) return true
  if (SMALL_TALK.test(t)) return true
  if (ACTION.test(t)) return true
  if (TOPIC.test(t)) return step === 'name' || !/\d/.test(t)
  return false
}
