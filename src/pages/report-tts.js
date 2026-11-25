// 풀이 음성 듣기(서버 낭독): MonoGPT MonoRouter의 OpenAI 호환 TTS(gpt-4o-mini-tts)로 읽는다.
// 선생님마다 인사 목소리(ElevenLabs, docs/revamp/VOICES.md)와 성별·나이·말투가 가장 가까운 목소리와 말투 지시를 고른다.
// 같은 목소리 그대로는 아니다(ElevenLabs 목소리는 MonoGPT에 없음). 키: MONOROUTER_KEY secret. 없으면 브라우저 음성으로 읽는다.
import crypto from 'node:crypto';

export const TTS_MODEL = 'gpt-4o-mini-tts';
export const TTS_BASE = 'https://monogpt.kr/api/monorouter/v1/openai';

// [OpenAI 목소리, 인사 목소리와 맞춘 인물 묘사]
const VOICE = {
  eul: ['marin', 'a warm, clear Korean woman in her 30s, a gentle Buddhist counselor'],
  dongbaek: ['sage', 'a warm, calm and steady Korean woman in her 30s, graceful like reading a letter'],
  gye: ['shimmer', 'a warm, meditative and soft Korean woman, a quiet Buddhist nun-like counselor'],
  sin: ['coral', 'a calm, professional Korean woman in her 40s, precise and composed'],
  wolha: ['sage', 'an inviting, calm and measured Korean woman, soft moonlit mood'],
  donghaeng: ['ash', 'a warm, engaging and clear Korean man in his 30s, friendly companion'],
  jeong: ['shimmer', 'a soft, clear and bright Korean woman, tender and comforting'],
  yeonwol: ['cedar', 'an intellectual, calm and reliable Korean man in his 40s'],
  gi: ['sage', 'a kind Korean grandmother in her 60s, homely and caring, slightly slower'],
  geumban: ['onyx', 'a serious, husky and measured Korean man in his 50s, like a careful accountant'],
  gyeong: ['cedar', 'a diplomatic, clear and steady Korean man in his 40s, direct and decisive'],
  gap: ['ash', 'a natural, friendly Korean man in his 30s, upbeat but grounded'],
  cheongun: ['onyx', 'an inviting, calm and deep Korean man in his 50s, big-picture thinker'],
  mu: ['onyx', 'a wise elderly Korean man in his 70s, relaxed and unhurried, warm laugh in the voice'],
  eunha: ['marin', 'a warm and intelligent Korean woman in her 30s, starry night mood'],
  byeong: ['verse', 'a bright and friendly young Korean man in his 20s, energetic but not loud'],
  im: ['ash', 'an encouraging and natural Korean man in his 40s, hopeful tone'],
  seolmaji: ['ballad', 'a calm and gentle Korean man in his 50s, like a calligrapher'],
  yangji: ['cedar', 'a warm and clear Korean man in his 30s, light and easy'],
  tojeong: ['onyx', 'an old Korean sage in his 70s, dignified, slow and deep'],
  hanyang: ['echo', 'a young, calm and clear Korean man in his 20s, a polite scholar'],
  dodam: ['coral', 'a warm, clear and trustworthy Korean woman, like a kind kindergarten teacher'],
  haesol: ['cedar', 'a clear Korean male lecturer in his 30s, tidy and encouraging'],
  onsaemi: ['sage', 'a calm Korean woman in her 40s, accepting and soothing'],
  jami: ['ash', 'a steady and conversational Korean man in his 40s'],
};
export const ttsVoice = id => {
  const [voice, who] = VOICE[id] || ['marin', 'a warm, calm Korean woman in her 30s'];
  return { voice, instructions: `Voice: ${who}. Speak natural, fluent standard Korean like a native speaker, reading a personal fortune letter to one listener. ` +
    'Unhurried pace, short natural pauses at commas and sentence ends, soft endings on -요/-지요/-니다. Warm and sincere, not theatrical, no foreign accent.' };
};

// 요청 글이 이 주문의 풀이 글인지: 한글·영문·숫자만 남겨(한자·기호·공백 제거) 풀이 안에 그대로 있는지 본다
const norm = s => String(s || '').replace(/&[a-z#0-9]+;/gi, '').replace(/[^가-힣a-zA-Z0-9]/g, '');
const ADDED = /^\s*(?:\d+장\.\s*|오늘 해볼 것\.\s*)/;   // pinda-tts.js 가 앞에 붙이는 말
export const inReport = (rep, text) => {
  const n = norm(String(text).replace(ADDED, ''));
  return n.length > 0 && norm(JSON.stringify(rep)).includes(n);
};

// 낭독 mp3. 같은 목소리·같은 글은 Cloudflare 캐시에서 다시 쓴다(다시 듣기·다른 사람의 같은 문장)
export async function speak({ key, base = TTS_BASE, teacherId, text, ctx }) {
  const { voice, instructions } = ttsVoice(teacherId), input = String(text).trim();
  const id = crypto.createHash('sha256').update([TTS_MODEL, voice, instructions, input].join('\n')).digest('hex');
  const ck = new Request(`https://saju.pinda.kr/__tts/${id}.mp3`), cache = globalThis.caches?.default;
  const hit = cache && await cache.match(ck).catch(() => null); if (hit) return hit;
  const r = await fetch(`${base}/audio/speech`, { method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ model: TTS_MODEL, voice, input, instructions, response_format: 'mp3' }) });
  if (!r.ok || !/^audio\//.test(r.headers.get('content-type') || '')) { console.error('[tts] 실패', r.status, (await r.text().catch(() => '')).slice(0, 200)); return null; }
  const res = new Response(await r.arrayBuffer(), { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=86400' } });
  if (cache) { const put = cache.put(ck, new Response(res.clone().body, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=2592000' } })).catch(() => {}); ctx?.waitUntil ? ctx.waitUntil(put) : await put; }
  return res;
}
