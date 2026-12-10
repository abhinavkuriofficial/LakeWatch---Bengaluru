import type { Lake } from '../types'
import type { Lang } from './lang'
import { longTrend } from './condition'

/*
 * PUBLIC SAFETY STATUS
 *
 * A plain-language version of the condition rating, for people living near the lake:
 *   Good -> Safe,  Fair -> Caution,  Poor -> Danger
 * The condition rating itself comes from satellite data (water area, algae, murkiness);
 * see the rule table in condition.ts. Satellites cannot see bacteria or sewage, so every
 * warning says it is an estimate, not a lab test.
 */

export type Safety = 'safe' | 'caution' | 'danger'

export function safetyLevel(lake: Lake): Safety {
  return lake.condition === 'Poor' ? 'danger' : lake.condition === 'Fair' ? 'caution' : 'safe'
}

export const SAFETY_COLOUR: Record<Safety, string> = {
  safe: '#22c55e',
  caution: '#f59e0b',
  danger: '#ef4444',
}

type Text = Record<Lang, string>

export const SAFETY_LABEL: Record<Safety, Text> = {
  safe: { en: 'Safe', hi: 'सुरक्षित', kn: 'ಸುರಕ್ಷಿತ' },
  caution: { en: 'Caution', hi: 'सावधान', kn: 'ಎಚ್ಚರಿಕೆ' },
  danger: { en: 'Danger', hi: 'खतरा', kn: 'ಅಪಾಯ' },
}

export const SAFETY_HEADLINE: Record<Safety, Text> = {
  safe: { en: 'Safe for visits', hi: 'घूमने के लिए सुरक्षित', kn: 'ಭೇಟಿಗೆ ಸುರಕ್ಷಿತ' },
  caution: { en: 'Be careful near this lake', hi: 'इस झील के पास सावधान रहें', kn: 'ಈ ಕೆರೆಯ ಬಳಿ ಎಚ್ಚರಿಕೆ ವಹಿಸಿ' },
  danger: { en: 'Warning: polluted water', hi: 'चेतावनी: पानी प्रदूषित है', kn: 'ಎಚ್ಚರಿಕೆ: ನೀರು ಕಲುಷಿತವಾಗಿದೆ' },
}

const TIPS = {
  no_contact: {
    en: 'Do not swim, bathe or wash clothes in this water.',
    hi: 'इस पानी में न नहाएँ, न तैरें और न कपड़े धोएँ।',
    kn: 'ಈ ನೀರಿನಲ್ಲಿ ಈಜಬೇಡಿ, ಸ್ನಾನ ಮಾಡಬೇಡಿ ಅಥವಾ ಬಟ್ಟೆ ತೊಳೆಯಬೇಡಿ.',
  },
  avoid_contact: {
    en: 'Avoid touching the water. Wash your hands if you do.',
    hi: 'पानी को छूने से बचें। छू लें तो हाथ धो लें।',
    kn: 'ನೀರನ್ನು ಮುಟ್ಟಬೇಡಿ. ಮುಟ್ಟಿದರೆ ಕೈ ತೊಳೆಯಿರಿ.',
  },
  no_fish: {
    en: 'Do not eat fish caught from this lake.',
    hi: 'इस झील की मछली न खाएँ।',
    kn: 'ಈ ಕೆರೆಯ ಮೀನನ್ನು ತಿನ್ನಬೇಡಿ.',
  },
  fish_care: {
    en: 'Avoid eating fish from this lake.',
    hi: 'इस झील की मछली खाने से बचें।',
    kn: 'ಈ ಕೆರೆಯ ಮೀನು ತಿನ್ನುವುದನ್ನು ತಪ್ಪಿಸಿ.',
  },
  pets: {
    en: 'Do not let pets or cattle drink this water.',
    hi: 'पालतू जानवरों और मवेशियों को यह पानी न पीने दें।',
    kn: 'ಸಾಕುಪ್ರಾಣಿಗಳು ಮತ್ತು ಜಾನುವಾರುಗಳಿಗೆ ಈ ನೀರು ಕುಡಿಯಲು ಬಿಡಬೇಡಿ.',
  },
  kids: {
    en: "Keep children away from the water's edge.",
    hi: 'बच्चों को पानी के किनारे से दूर रखें।',
    kn: 'ಮಕ್ಕಳನ್ನು ನೀರಿನ ಅಂಚಿನಿಂದ ದೂರವಿಡಿ.',
  },
  foam: {
    en: 'Keep away from white foam or a bad smell. Foam can carry chemicals and can even catch fire.',
    hi: 'सफ़ेद झाग या बदबू से दूर रहें। झाग में केमिकल हो सकते हैं और उसमें आग भी लग सकती है।',
    kn: 'ಬಿಳಿ ನೊರೆ ಅಥವಾ ಕೆಟ್ಟ ವಾಸನೆಯಿಂದ ದೂರವಿರಿ. ನೊರೆಯಲ್ಲಿ ರಾಸಾಯನಿಕಗಳಿರಬಹುದು, ಅದು ಬೆಂಕಿಯನ್ನೂ ಹಿಡಿಯಬಹುದು.',
  },
  walk: {
    en: 'Good for walks, jogging and birdwatching.',
    hi: 'सैर, जॉगिंग और पक्षी देखने के लिए अच्छी जगह है।',
    kn: 'ವಾಕಿಂಗ್, ಜಾಗಿಂಗ್ ಮತ್ತು ಪಕ್ಷಿ ವೀಕ್ಷಣೆಗೆ ಒಳ್ಳೆಯದು.',
  },
  no_drink: {
    en: 'Even so, never drink lake water without treating it.',
    hi: 'फिर भी, झील का पानी बिना साफ़ किए कभी न पिएँ।',
    kn: 'ಆದರೂ, ಕೆರೆಯ ನೀರನ್ನು ಶುದ್ಧೀಕರಿಸದೆ ಎಂದಿಗೂ ಕುಡಿಯಬೇಡಿ.',
  },
  shrinking: {
    en: 'This lake is losing water area. If you see dumping or building on the lake bed, report it.',
    hi: 'यह झील छोटी होती जा रही है। झील में कचरा डालते या निर्माण होते देखें तो रिपोर्ट करें।',
    kn: 'ಈ ಕೆರೆಯ ನೀರಿನ ವಿಸ್ತೀರ್ಣ ಕಡಿಮೆಯಾಗುತ್ತಿದೆ. ಕಸ ಸುರಿಯುವುದು ಅಥವಾ ಒತ್ತುವರಿ ಕಂಡರೆ ವರದಿ ಮಾಡಿ.',
  },
  report: {
    en: 'Saw dead fish, foam, sewage or garbage? Use the Report button below.',
    hi: 'मरी मछली, झाग, गंदा नाला या कचरा दिखे? नीचे Report बटन दबाएँ।',
    kn: 'ಸತ್ತ ಮೀನು, ನೊರೆ, ಕೊಳಚೆ ಅಥವಾ ಕಸ ಕಂಡಿತೇ? ಕೆಳಗಿನ Report ಬಟನ್ ಒತ್ತಿ.',
  },
} satisfies Record<string, Text>

/** "What this means for you": short do / don't tips for this lake, in order of importance. */
export function safetyTips(lake: Lake, lang: Lang): string[] {
  const level = safetyLevel(lake)
  const keys: (keyof typeof TIPS)[] =
    level === 'danger'
      ? ['no_contact', 'no_fish', 'pets', 'kids', 'foam']
      : level === 'caution'
        ? ['avoid_contact', 'fish_care', 'pets']
        : ['walk', 'no_drink']
  if (longTrend(lake) < -3) keys.push('shrinking')
  keys.push('report')
  return keys.map((k) => TIPS[k][lang])
}

const REASON = {
  algae_high: { en: 'a lot of algae', hi: 'बहुत ज़्यादा काई (एल्गी)', kn: 'ಹೆಚ್ಚು ಪಾಚಿ' },
  algae_mod: { en: 'some algae', hi: 'कुछ काई', kn: 'ಸ್ವಲ್ಪ ಪಾಚಿ' },
  murky: { en: 'murky water', hi: 'गंदला पानी', kn: 'ಕೆಸರು ನೀರು' },
  cloudy: { en: 'slightly cloudy water', hi: 'थोड़ा धुंधला पानी', kn: 'ಸ್ವಲ್ಪ ಮಬ್ಬು ನೀರು' },
  shrinking: { en: 'shrinking water area', hi: 'घटता पानी', kn: 'ಕುಗ್ಗುತ್ತಿರುವ ನೀರಿನ ವಿಸ್ತೀರ್ಣ' },
  fine: { en: 'clear water, little algae, steady size', hi: 'साफ़ पानी, कम काई, स्थिर आकार', kn: 'ಸ್ವಚ್ಛ ನೀರು, ಕಡಿಮೆ ಪಾಚಿ, ಸ್ಥಿರ ಗಾತ್ರ' },
} satisfies Record<string, Text>

/** Why the lake got its status, in a few words (what the satellite saw). */
export function safetyReason(lake: Lake, lang: Lang): string {
  const parts: string[] = []
  if (lake.algae_level === 'High') parts.push(REASON.algae_high[lang])
  else if (lake.algae_level === 'Moderate') parts.push(REASON.algae_mod[lang])
  if (lake.turbidity === 'Murky') parts.push(REASON.murky[lang])
  else if (lake.turbidity === 'Moderate') parts.push(REASON.cloudy[lang])
  if (longTrend(lake) < 0) parts.push(REASON.shrinking[lang])
  return parts.length ? parts.join(', ') : REASON.fine[lang]
}

/** Fixed bits of interface text for the safety banner and alert form. */
export const UI = {
  why: { en: 'Satellite saw', hi: 'सैटेलाइट ने देखा', kn: 'ಉಪಗ್ರಹ ಕಂಡದ್ದು' },
  meaning: { en: 'What this means for you', hi: 'आपके लिए इसका मतलब', kn: 'ನಿಮಗೆ ಇದರ ಅರ್ಥ' },
  disclaimer: {
    en: 'Estimate from satellite images, not a lab test. Bacteria and sewage cannot be seen from space.',
    hi: 'यह सैटेलाइट तस्वीरों पर आधारित अंदाज़ा है, लैब टेस्ट नहीं। बैक्टीरिया और सीवेज अंतरिक्ष से नहीं दिखते।',
    kn: 'ಇದು ಉಪಗ್ರಹ ಚಿತ್ರಗಳ ಆಧಾರಿತ ಅಂದಾಜು, ಪ್ರಯೋಗಾಲಯ ಪರೀಕ್ಷೆಯಲ್ಲ. ಬ್ಯಾಕ್ಟೀರಿಯಾ ಮತ್ತು ಕೊಳಚೆ ನೀರು ಬಾಹ್ಯಾಕಾಶದಿಂದ ಕಾಣುವುದಿಲ್ಲ.',
  },
  sample: {
    en: 'Sample data: this status is a placeholder for now.',
    hi: 'सैंपल डेटा: यह स्टेटस अभी असली नहीं है।',
    kn: 'ಮಾದರಿ ದತ್ತಾಂಶ: ಈ ಸ್ಥಿತಿ ಸದ್ಯಕ್ಕೆ ನಿಜವಲ್ಲ.',
  },
  alertTitle: { en: 'Get alerts for this lake', hi: 'इस झील के अलर्ट पाएँ', kn: 'ಈ ಕೆರೆಯ ಎಚ್ಚರಿಕೆ ಪಡೆಯಿರಿ' },
  alertBody: {
    en: "We'll email you if this lake's status gets worse.",
    hi: 'अगर इस झील की हालत बिगड़ी तो हम आपको ईमेल करेंगे।',
    kn: 'ಈ ಕೆರೆಯ ಸ್ಥಿತಿ ಹದಗೆಟ್ಟರೆ ನಾವು ನಿಮಗೆ ಇಮೇಲ್ ಮಾಡುತ್ತೇವೆ.',
  },
  email: { en: 'Your email', hi: 'आपका ईमेल', kn: 'ನಿಮ್ಮ ಇಮೇಲ್' },
  alertMe: { en: 'Alert me', hi: 'अलर्ट करें', kn: 'ನನಗೆ ತಿಳಿಸಿ' },
  saving: { en: 'Saving…', hi: 'सेव हो रहा है…', kn: 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…' },
  done: {
    en: "Done! You'll get an email if things change.",
    hi: 'हो गया! हालत बदली तो आपको ईमेल आएगा।',
    kn: 'ಆಯಿತು! ಸ್ಥಿತಿ ಬದಲಾದರೆ ನಿಮಗೆ ಇಮೇಲ್ ಬರುತ್ತದೆ.',
  },
  already: {
    en: "You're already signed up for this lake.",
    hi: 'आप पहले से इस झील के लिए साइन अप हैं।',
    kn: 'ನೀವು ಈಗಾಗಲೇ ಈ ಕೆರೆಗೆ ನೋಂದಾಯಿಸಿದ್ದೀರಿ.',
  },
  invalid: { en: 'Please enter a valid email.', hi: 'सही ईमेल डालें।', kn: 'ಸರಿಯಾದ ಇಮೇಲ್ ನಮೂದಿಸಿ.' },
  off: {
    en: 'Alerts are switched off in this copy of the app.',
    hi: 'ऐप की इस कॉपी में अलर्ट बंद हैं।',
    kn: 'ಈ ಆವೃತ್ತಿಯಲ್ಲಿ ಎಚ್ಚರಿಕೆಗಳು ಆಫ್ ಆಗಿವೆ.',
  },
  failed: { en: 'Could not save. Please try again.', hi: 'सेव नहीं हुआ, फिर कोशिश करें।', kn: 'ಉಳಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.' },
  privacy: {
    en: 'Your email is used only for lake alerts.',
    hi: 'आपका ईमेल सिर्फ़ झील के अलर्ट के लिए है।',
    kn: 'ನಿಮ್ಮ ಇಮೇಲ್ ಅನ್ನು ಕೆರೆ ಎಚ್ಚರಿಕೆಗಳಿಗೆ ಮಾತ್ರ ಬಳಸಲಾಗುತ್ತದೆ.',
  },
} satisfies Record<string, Text>
