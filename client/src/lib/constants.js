export const APP_NAME = 'NQ-talk';

// Keep in sync with MAX_PREVIEW_CHARS / MAX_GENERATE_CHARS on the server
export const PREVIEW_MAX = 200;
export const GENERATE_MAX = 5000;

export const DEFAULT_SETTINGS = { speed: 1, pitch: 0, volume: 0, format: 'mp3' };

// Sample lines keyed by base language code. Languages without one just hide the sample button.
export const SAMPLES = {
  en: 'Welcome to NQ-talk. Type anything, pick a voice, and hear it spoken back in seconds.',
  hi: 'नमस्ते! NQ-Talk में आपका स्वागत है। अपना टेक्स्ट डालें, आवाज़ चुनें और उसे सुनें।',
  kn: 'ನಮಸ್ಕಾರ! NQ-Talk ಗೆ ಸ್ವಾಗತ. ನಿಮ್ಮ ಪಠ್ಯವನ್ನು ನಮೂದಿಸಿ, ಧ್ವನಿಯನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಅದನ್ನು ಆಲಿಸಿ.',
  ta: 'வணக்கம்! NQ-Talk-க்கு வரவேற்கிறோம். உங்கள் உரையை உள்ளிட்டு, ஒரு குரலைத் தேர்ந்தெடுத்து, அதைக் கேட்டு மகிழுங்கள்.',
  te: 'హలో! NQ-Talk కి స్వాగతం. మీ వచనం టైప్ చేయండి, ఒక వాయిస్‌ని ఎంచుకోండి మరియు దాన్ని వినండి.',
  bn: 'হ্যালো! NQ-Talk-এ স্বাগতম। আপনার লেখা টাইপ করুন, একটি ভয়েস নির্বাচন করুন এবং এটি শুনুন।',
};
