// OG 카드 렌더링 시험: node tools/og-test.mjs → %TEMP%\og-chat.png, og-article.png
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ImageResponse, GoogleFont } from '@cf-wasm/og/node';
import { cardTree, cardText } from '../src/og-card.mjs';

async function png(tree, file) {
  const text = cardText(tree);
  const res = await ImageResponse.async(tree, { width: 1200, height: 630, emoji: 'twemoji',
    fonts: [new GoogleFont('Noto Sans KR', { weight: 400, text }), new GoogleFont('Noto Sans KR', { weight: 700, text })] });
  await fs.writeFile(file, Buffer.from(await res.arrayBuffer()));
  console.log(file);
}
await png(cardTree({ layout: 'chat', badge: '사주·자미두수 상담 결과', question: '헤어진 그 사람, 다시 연락 올까?',
  answer: '📌 원국 여덟 글자\n\n결론부터 말하면 **올해 12월이 고비**예요. 일지 묘와 세운 오가 파를 이뤄서, 큰 싸움보다 사소한 서운함이 쌓여 금이 가는 구조예요. 그런데 내년 계미 대운부터는 이야기가 달라져요. 이유는 바로' }),
  path.join(os.tmpdir(), 'og-chat.png'));
await png(cardTree({ layout: 'article', badge: '사주', title: '자미두수 명궁(命宮)과 14주성: 내 운명의 주인공 별 찾기',
  excerpt: '명궁은 자미두수 명반 12궁의 중심으로 타고난 기질과 인생 태도를 보여주며, 명궁에 앉은 14주성이 내 운명의 주인공 별입니다. 명궁을 정하는 원리와 북두·남두 14주성 전체 정리표까지' }),
  path.join(os.tmpdir(), 'og-article.png'));
