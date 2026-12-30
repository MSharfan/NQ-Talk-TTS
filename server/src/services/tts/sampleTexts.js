/**
 * Short, fixed lines used for the "play a sample" button on each voice.
 * One line per base language, so every voice in a language shares the same wording
 * and each sample is synthesized only once (then cached).
 * A language that isn't listed simply has no sample button.
 */
const SAMPLES = {
  en: 'Hello! This is a short sample of how I sound.',
  hi: 'नमस्ते! यह मेरी आवाज़ का एक छोटा सा नमूना है।',
  kn: 'ನಮಸ್ಕಾರ! ಇದು ನನ್ನ ಧ್ವನಿಯ ಒಂದು ಚಿಕ್ಕ ಮಾದರಿ.',
  ta: 'வணக்கம்! இது என் குரலின் ஒரு சிறிய மாதிரி.',
  es: '¡Hola! Esta es una breve muestra de mi voz.',
  fr: 'Bonjour ! Voici un court échantillon de ma voix.',
  de: 'Hallo! Das ist eine kurze Hörprobe meiner Stimme.',
};

export const sampleTextFor = (language) => SAMPLES[(language || '').split('-')[0].toLowerCase()];
