import { useSyncExternalStore } from 'react'
import type { Material } from '../lib/format'

export type Lang = 'en' | 'hi' | 'mr'
export const LANGS: { code: Lang; name: string }[] = [{ code: 'en', name: 'English' }, { code: 'hi', name: 'हिन्दी' }, { code: 'mr', name: 'मराठी' }]

const en = {
  title: 'Your pickups', none: 'Nothing assigned to you right now', noneHelp: 'You can still scan any bin you empty.', scan: 'Scan a bin', go: 'Empty this bin',
  overdue: 'Overdue', today: 'Today', later: 'After that', done: 'Done this week', about: 'about', map: 'Open map', weighed: 'Weighed in at the plant', onway: 'Not weighed in yet', cancelled: 'Cancelled',
  point: 'Point at the code on the bin', noCamera: 'The camera is not available. Type the number on the label.', typeNumber: 'Or type the number on the label', find: 'Find bin', notFound: 'No bin with that number. Check the label.',
  notBin: 'That code is not from a CircuLens bin.', what: 'What was in it?', howMuch: 'About how many kg?', save: 'Save pickup', saved: 'Pickup saved', savedOffline: 'Saved on this phone. It will send when you are back online.',
  locating: 'Finding where you are', located: 'Position added', noLocation: 'No position. You can still save.', tryLocation: 'Try again', waiting: 'waiting to send', sendNow: 'Send now', sending: 'Sending', refused: 'The plant refused this pickup',
  remove: 'Remove', offline: 'No connection. Pickups are kept on this phone.', back: 'Back', another: 'Scan another bin', toList: 'See your pickups', language: 'Language', needKg: 'Enter the weight in kg.', tooHeavy: 'That is more than a truck carries. Check the number.', other: 'Choose another bin',
  goneBin: 'That bin is no longer in use.', showManager: '',
  navPickups: 'Pickups', navScan: 'Scan', account: 'Account and settings', light: 'Use the light theme', dark: 'Use the dark theme', signOut: 'Sign out',
  ask: 'Ask or record', sayIt: 'Say it the way you would on the phone', sayHelp: 'Tell it which bin you emptied and the weight. English, Hindi, Marathi or a mix. Nothing is saved until you confirm it.',
  reading: 'Reading it', message: 'Message', send: 'Send', record: 'Record it', discard: 'Discard', recorded: 'Recorded', discarded: 'Discarded. Nothing was recorded.',
  speak: 'Speak', stop: 'Stop', speakIn: 'Language you will speak', listening: 'Listening. Check the words before you send.', whoHears: 'Your browser’s speech service hears this.',
  micOff: 'Allow the microphone in your browser to speak.', notHeard: 'Nothing was heard. Try again.', speechOff: 'Speech is not working right now. Type instead.',
}
const hi: typeof en = {
  title: 'आपके पिकअप', none: 'अभी आपको कोई काम नहीं मिला है', noneHelp: 'आप जो भी बिन खाली करें, उसे स्कैन कर सकते हैं।', scan: 'बिन स्कैन करें', go: 'यह बिन खाली करें',
  overdue: 'बाकी रह गया', today: 'आज', later: 'इसके बाद', done: 'इस हफ्ते हो गया', about: 'लगभग', map: 'नक्शा खोलें', weighed: 'प्लांट में तौला गया', onway: 'अभी तौला नहीं गया', cancelled: 'रद्द',
  point: 'कैमरा बिन के कोड पर रखें', noCamera: 'कैमरा नहीं चल रहा। लेबल पर लिखा नंबर डालें।', typeNumber: 'या लेबल पर लिखा नंबर डालें', find: 'बिन खोजें', notFound: 'इस नंबर का बिन नहीं है। लेबल देखें।',
  notBin: 'यह कोड CircuLens बिन का नहीं है।', what: 'उसमें क्या था?', howMuch: 'लगभग कितने किलो?', save: 'पिकअप सेव करें', saved: 'पिकअप सेव हो गया', savedOffline: 'इस फोन पर सेव है। नेटवर्क आने पर भेज दिया जाएगा।',
  locating: 'आपकी जगह खोज रहे हैं', located: 'जगह जुड़ गई', noLocation: 'जगह नहीं मिली। फिर भी सेव कर सकते हैं।', tryLocation: 'फिर कोशिश करें', waiting: 'भेजना बाकी', sendNow: 'अभी भेजें', sending: 'भेज रहे हैं', refused: 'प्लांट ने यह पिकअप नहीं लिया',
  remove: 'हटाएं', offline: 'नेटवर्क नहीं है। पिकअप इस फोन पर रहेंगे।', back: 'वापस', another: 'दूसरा बिन स्कैन करें', toList: 'अपने पिकअप देखें', language: 'भाषा', needKg: 'वजन किलो में लिखें।', tooHeavy: 'इतना वजन ट्रक में नहीं आता। नंबर देखें।', other: 'दूसरा बिन चुनें',
  goneBin: 'यह बिन अब इस्तेमाल में नहीं है।', showManager: 'यह मैनेजर को दिखाएं:',
  navPickups: 'पिकअप', navScan: 'स्कैन', account: 'खाता और सेटिंग', light: 'हल्की थीम लगाएं', dark: 'गहरी थीम लगाएं', signOut: 'साइन आउट करें',
  ask: 'पूछें या दर्ज करें', sayIt: 'जैसे फोन पर बोलते हैं, वैसे ही लिखें', sayHelp: 'बताएं कि कौन सा बिन खाली किया और कितना वजन था। अंग्रेजी, हिंदी, मराठी या मिला-जुला चलेगा। आपके हां कहने तक कुछ भी सेव नहीं होता। जवाब अंग्रेजी में आते हैं।',
  reading: 'पढ़ रहे हैं', message: 'संदेश', send: 'भेजें', record: 'दर्ज करें', discard: 'रहने दें', recorded: 'दर्ज हो गया', discarded: 'हटा दिया। कुछ दर्ज नहीं हुआ।',
  speak: 'बोलें', stop: 'रोकें', speakIn: 'किस भाषा में बोलेंगे', listening: 'सुन रहे हैं। भेजने से पहले शब्द देख लें।', whoHears: 'आपकी आवाज ब्राउज़र की सेवा सुनती है।',
  micOff: 'बोलने के लिए ब्राउज़र में माइक चालू करें।', notHeard: 'कुछ सुनाई नहीं दिया। फिर कोशिश करें।', speechOff: 'अभी आवाज काम नहीं कर रही। लिखकर भेजें।',
}
const mr: typeof en = {
  title: 'तुमचे पिकअप', none: 'सध्या तुम्हाला काम दिलेले नाही', noneHelp: 'तुम्ही रिकामा केलेला कोणताही बिन स्कॅन करू शकता.', scan: 'बिन स्कॅन करा', go: 'हा बिन रिकामा करा',
  overdue: 'राहून गेलेले', today: 'आज', later: 'यानंतर', done: 'या आठवड्यात झालेले', about: 'सुमारे', map: 'नकाशा उघडा', weighed: 'प्लांटमध्ये वजन झाले', onway: 'अजून वजन झाले नाही', cancelled: 'रद्द',
  point: 'कॅमेरा बिनच्या कोडवर धरा', noCamera: 'कॅमेरा चालू नाही. लेबलवरचा नंबर टाका.', typeNumber: 'किंवा लेबलवरचा नंबर टाका', find: 'बिन शोधा', notFound: 'या नंबरचा बिन नाही. लेबल पाहा.',
  notBin: 'हा कोड CircuLens बिनचा नाही.', what: 'त्यात काय होते?', howMuch: 'सुमारे किती किलो?', save: 'पिकअप सेव्ह करा', saved: 'पिकअप सेव्ह झाला', savedOffline: 'या फोनवर सेव्ह आहे. नेटवर्क आल्यावर पाठवला जाईल.',
  locating: 'तुमचे ठिकाण शोधत आहे', located: 'ठिकाण जोडले', noLocation: 'ठिकाण मिळाले नाही. तरीही सेव्ह करता येईल.', tryLocation: 'पुन्हा प्रयत्न करा', waiting: 'पाठवायचे बाकी', sendNow: 'आता पाठवा', sending: 'पाठवत आहे', refused: 'प्लांटने हा पिकअप घेतला नाही',
  remove: 'काढा', offline: 'नेटवर्क नाही. पिकअप या फोनवर राहतील.', back: 'मागे', another: 'दुसरा बिन स्कॅन करा', toList: 'तुमचे पिकअप पाहा', language: 'भाषा', needKg: 'वजन किलोमध्ये लिहा.', tooHeavy: 'एवढे वजन ट्रकमध्ये मावत नाही. नंबर पाहा.', other: 'दुसरा बिन निवडा',
  goneBin: 'हा बिन आता वापरात नाही.', showManager: 'हे मॅनेजरला दाखवा:',
  navPickups: 'पिकअप', navScan: 'स्कॅन', account: 'खाते आणि सेटिंग', light: 'फिकट थीम लावा', dark: 'गडद थीम लावा', signOut: 'साइन आउट करा',
  ask: 'विचारा किंवा नोंदवा', sayIt: 'फोनवर जसे बोलता तसे लिहा', sayHelp: 'कोणता बिन रिकामा केला आणि किती वजन होते ते सांगा. इंग्रजी, हिंदी, मराठी किंवा मिश्र चालेल. तुम्ही हो म्हणेपर्यंत काहीही सेव्ह होत नाही. उत्तरे इंग्रजीत येतात.',
  reading: 'वाचत आहे', message: 'संदेश', send: 'पाठवा', record: 'नोंदवा', discard: 'राहू द्या', recorded: 'नोंद झाली', discarded: 'काढून टाकले. काहीही नोंदले नाही.',
  speak: 'बोला', stop: 'थांबवा', speakIn: 'कोणत्या भाषेत बोलणार', listening: 'ऐकत आहे. पाठवण्याआधी शब्द तपासा.', whoHears: 'तुमचा आवाज ब्राउझरची सेवा ऐकते.',
  micOff: 'बोलण्यासाठी ब्राउझरमध्ये माइक चालू करा.', notHeard: 'काही ऐकू आले नाही. पुन्हा प्रयत्न करा.', speechOff: 'सध्या आवाज चालत नाही. लिहून पाठवा.',
}
const COPY = { en, hi, mr }
export const MATERIAL_NAMES: Record<Lang, Record<Material, string>> = {
  en: { PET: 'PET bottles', HDPE: 'Hard plastic', ALUMINIUM: 'Aluminium', CARDBOARD: 'Cardboard', EWASTE: 'E-waste', OIL: 'Used oil', MIXED: 'Mixed' },
  hi: { PET: 'बोतलें', HDPE: 'सख्त प्लास्टिक', ALUMINIUM: 'एल्युमिनियम', CARDBOARD: 'गत्ता', EWASTE: 'ई-कचरा', OIL: 'पुराना तेल', MIXED: 'मिला-जुला' },
  mr: { PET: 'बाटल्या', HDPE: 'कडक प्लास्टिक', ALUMINIUM: 'ॲल्युमिनियम', CARDBOARD: 'पुठ्ठा', EWASTE: 'ई-कचरा', OIL: 'वापरलेले तेल', MIXED: 'मिश्र' },
}

const listeners = new Set<() => void>()
const current = (): Lang => { const l = localStorage.getItem('worker-lang'); return l === 'hi' || l === 'mr' ? l : 'en' }
export function setLang(lang: Lang) { localStorage.setItem('worker-lang', lang); listeners.forEach((l) => l()) }
export function useCopy() {
  const lang = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, current)
  return { lang, t: COPY[lang], materials: MATERIAL_NAMES[lang] }
}
/** For the frame around every role's screens: only workers choose a language. */
export function useFrameCopy(worker: boolean): { lang: Lang; t: typeof en } {
  const own = useCopy()
  return worker ? own : { lang: 'en', t: en }
}
