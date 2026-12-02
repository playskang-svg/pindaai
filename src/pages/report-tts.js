// 풀이 음성 듣기(서버 낭독). 2026-12-02부터 MonoRouter ElevenLabs(eleven_multilingual_v2, 한국어 원어민 목소리)를 먼저 쓴다(사용자 "음성의 질":
// gpt-4o-mini-tts는 한국어에 외국인 억양이 남음). ElevenLabs 키(MONOROUTER_EL_KEY)가 없거나 실패하면 gpt-4o-mini-tts.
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
// ElevenLabs 한국어 목소리(MonoRouter 계정 /voices 목록에 있는 것만 쓸 수 있음, 2026-12-02 확인). 백검도사(Minho)·한양 서생(Leo)은 인사 목소리와 같다
const EL_V = { hessi: 'fO7cRyAPqxprQ3ZaVbnt', rumi: 'sf8Bpb1IU97NI9BHSMRf', chungman: '8MwPLtBplylvbrksiBOC', minzy: 'QaVYJESdOtUP82UYCoA1', leejin: 'F9mMsBUFaCLedtYXXjLD',
  sola: 'KlstlYt9VVf3zgie2Oht', ruach: 'hWXqitL3DEOLD49pgNWR', eunha: 'cBOtnpVZNlQ5VJygXGB8', anna: 'uyVNoMrnUku1dZyVEXwD',
  seojin: 'BaW4Cx7nYOh1XNVQBrK2', choigold: 'ZNSVYmudV9pOqphY0x8C', yohan: '4JJwo477JUAx3HV0T7n7', minho: 'U1cJYS4EdbaHmfR7YzHd', harry: 'pb3lVZVjdFWbkhPKlelB',
  hyunbin: 's07IwTCOrCDCaETjUVjx', bin: 'jB1Cifc2UQbq1gR3wnb0', teddy: 'RU7aSi6lT4uQBXMLgDxK', leo: 'zBfkllpYmUyxwRyQt8Zw' };
const EL = { eul: 'hessi', dongbaek: 'rumi', gye: 'chungman', sin: 'minzy', wolha: 'leejin', jeong: 'sola', gi: 'ruach', eunha: 'eunha', dodam: 'anna', onsaemi: 'chungman',
  donghaeng: 'seojin', yeonwol: 'choigold', geumban: 'yohan', gyeong: 'minho', gap: 'harry', cheongun: 'hyunbin', mu: 'bin', byeong: 'teddy', im: 'minho',
  seolmaji: 'choigold', yangji: 'harry', tojeong: 'bin', hanyang: 'leo', haesol: 'seojin', jami: 'hyunbin' };
export const EL_MODEL = 'eleven_multilingual_v2', EL_BASE = 'https://monogpt.kr/api/monorouter/elevenlabs/v1';
export const elVoice = id => EL_V[EL[id] || 'hessi'];
export const ttsVoice = id => {
  const [voice, who] = VOICE[id] || ['marin', 'a warm, calm Korean woman in her 30s'];
  return { voice, instructions: `Voice: ${who}. Speak natural, fluent standard Korean like a native speaker, giving a saju reading face to face to one client, talking naturally.` +
    'Unhurried pace, short natural pauses at commas and sentence ends, soft endings on -요/-지요/-니다. Warm and sincere, not theatrical, no foreign accent.' };
};

// 요청 글이 이 주문의 풀이 글인지: 한글·영문·숫자만 남겨(한자·기호·공백 제거) 풀이 안에 그대로 있는지 본다
// 낭독 글은 괄호 안을 빼고 보내므로(pinda-tts.js PAREN) 풀이 쪽도 같은 괄호를 빼고 견준다
const PAREN = /\([^()]*\)|（[^（）]*）|\[[^\[\]]*\]|［[^［］]*］|【[^【】]*】|〔[^〔〕]*〕/g;
const norm = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/gi, '').replace(PAREN, '').replace(/[^가-힣a-zA-Z0-9]/g, '');
const ADDED = /^\s*(?:\d+장\.\s*|오늘 해볼 것\.\s*)/;   // pinda-tts.js 가 앞에 붙이는 말
// 풀이 안의 글(문자열)만 하나씩 모은다. JSON 통째로 괄호를 빼면 배열의 [ ] 까지 지워져 본문이 사라진다(2026-12-02 장 제목만 읽힌 원인)
const strings = (v, out = []) => { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') for (const x of Object.values(v)) strings(x, out); return out; };
export const inReport = (rep, text) => {
  const n = norm(String(text).replace(ADDED, ''));
  return n.length > 0 && strings(rep).map(norm).join('|').includes(n);
};

// 낭독 mp3. 같은 목소리·같은 글은 Cloudflare 캐시에서 다시 쓴다(다시 듣기·다른 사람의 같은 문장)
export async function speak({ key, base = TTS_BASE, el = '', teacherId, text, ctx }) {
  const input = String(text).trim(), cache = globalThis.caches?.default, tries = [];   // [캐시 이름표, 요청] 순서대로: ElevenLabs → gpt-4o-mini-tts
  if (el) { const v = elVoice(teacherId); tries.push([['el', EL_MODEL, v, input], () => fetch(`${EL_BASE}/text-to-speech/${v}?output_format=mp3_44100_64`, { method: 'POST',
    headers: { 'xi-api-key': el, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: input, model_id: EL_MODEL, language_code: 'ko', voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: 0.95 } }) })]); }
  if (key) { const { voice, instructions } = ttsVoice(teacherId); tries.push([[TTS_MODEL, voice, instructions, input], () => fetch(`${base}/audio/speech`, { method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' }, body: JSON.stringify({ model: TTS_MODEL, voice, input, instructions, response_format: 'mp3' }) })]); }
  let r = null, ck = null;
  for (const [tag, go] of tries) {
    ck = new Request(`https://saju.pinda.kr/__tts/${crypto.createHash('sha256').update(tag.join('\n')).digest('hex')}.mp3`);
    const hit = cache && await cache.match(ck).catch(() => null); if (hit) return hit;
    r = await go().catch(e => (console.error('[tts]', tag[0], e.message), null));
    if (r?.ok && /^audio\//.test(r.headers.get('content-type') || '')) break;
    if (r) console.error('[tts] 실패', tag[0], r.status, (await r.text().catch(() => '')).slice(0, 200));
    r = null;
  }
  if (!r) return null;
  const res = new Response(await r.arrayBuffer(), { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'private, max-age=86400' } });
  if (cache) { const put = cache.put(ck, new Response(res.clone().body, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=2592000' } })).catch(() => {}); ctx?.waitUntil ? ctx.waitUntil(put) : await put; }
  return res;
}
