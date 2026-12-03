import assert from 'node:assert/strict';
import test from 'node:test';
import { answerQuestion, chatbotService, maskQuestion } from '../../src/services/chatbot.service';
import { isFaithful } from '../../src/services/chatbot-llm';
import { cleanChatAnswer, cleanChatText, safeChatHref } from '../../src/domain/chat';
import { findExternalEvidence } from '../../src/services/external-evidence.service';
import { findMarkdownAnswer, parseMarkdownFaq } from '../../src/services/chatbot-markdown';
import { answerDeepDomainWithWusRouter, answerWithWusRouter, sendWusRouterChat } from '../../src/services/wusrouter-llm';
import { repositories } from '../repositories';

test('chatbot analytics log masks contact details', () => {
  const masked = maskQuestion('Liên hệ em qua test@example.com hoặc 0912345678');
  assert.equal(masked.includes('test@example.com'), false);
  assert.equal(masked.includes('0912345678'), false);
});

test('Markdown FAQ answers normalized navigation questions without querying the catalog', async () => {
  const original = repositories.majors.findAll;
  repositories.majors.findAll = async () => { throw new Error('Catalog should not load for FAQ'); };
  try {
    const answer = await answerQuestion('  XEM  danh sách ngành ở đâu?!\u200b');
    assert.equal(answer.intent, 'markdown-faq');
    assert.equal(answer.sources[0].href, '/nganh');
    assert.match(answer.text, /Khám phá ngành/);
    assert.equal(findMarkdownAnswer('Điểm chuẩn ngành Marketing năm 2025'), null);
  } finally {
    repositories.majors.findAll = original;
  }
});

test('Markdown FAQ rejects duplicate questions and unsafe source links', () => {
  assert.throws(() => parseMarkdownFaq('## A?\nSource: [X](/nganh)\n> Một câu.\n## A!\nSource: [X](/truong)\n> Câu khác.'), /Duplicate/);
  assert.throws(() => parseMarkdownFaq('## A?\nSource: [X](javascript:alert(1))\n> Một câu.'), /Invalid/);
});

test('chat text cleanup removes invisible and broken characters while retaining Vietnamese', () => {
  const text = cleanChatText('Điểm\u200b chuẩn\u202e 22,5\ufffd\r\nngành học');
  assert.equal(text, 'Điểm chuẩn 22,5\nngành học');
  const answer = cleanChatAnswer({ kind: 'answer', intent: 'test', text, items: [], sources: [], suggestions: ['Xem\u200b ngành'], context: {} });
  assert.equal(answer.suggestions[0], 'Xem ngành');
});

test('grounded AI cannot introduce new numbers or links', () => {
  const facts = 'Điểm chuẩn 2025 là 24,5.';
  assert.equal(isFaithful('Điểm chuẩn năm 2025 là 24,5.', facts), true);
  assert.equal(isFaithful('Điểm chuẩn dự kiến là 26.', facts), false);
  assert.equal(isFaithful('Xem tại https://example.com', facts), false);
});

test('chat source links accept real https article URLs and reject unsafe schemes', () => {
  assert.equal(safeChatHref('https://vi.wikipedia.org/wiki/K%E1%BB%B9_s%C6%B0?oldformat=true'), 'https://vi.wikipedia.org/wiki/K%E1%BB%B9_s%C6%B0?oldformat=true');
  assert.equal(safeChatHref('javascript:alert(1)'), null);
  assert.equal(safeChatHref('https://user:pass@example.com/path'), null);
});

test('outside evidence requires a relevant real article', async () => {
  const fetchMock = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('list=search')) return Response.json({ query: { search: [
      { pageid: 1, title: 'Địa lý' },
      { pageid: 2, title: 'Kỹ sư phần mềm' },
    ] } });
    return Response.json({ query: { pages: {
      2: { title: 'Kỹ sư phần mềm', extract: 'Kỹ sư phần mềm thiết kế, phát triển, kiểm thử và bảo trì phần mềm theo yêu cầu của người dùng. Công việc còn bao gồm phối hợp với các nhóm khác để triển khai sản phẩm.' },
    } } });
  }) as typeof fetch;
  const evidence = await findExternalEvidence('Kỹ sư phần mềm làm gì?', fetchMock);
  assert.equal(evidence?.sources.length, 1);
  assert.match(evidence?.sources[0].href ?? '', /^https:\/\/vi\.wikipedia\.org\/wiki\//);
  assert.match(evidence?.text ?? '', /thiết kế, phát triển/);
  assert.equal(await findExternalEvidence('Quy chế tuyển sinh năm nay?', fetchMock), null);

  const unrelatedMock = (async () => Response.json({
    query: {
      search: [
        { pageid: 10, title: 'Vắc-xin' },
        { pageid: 11, title: 'Nhân quyền tại Việt Nam' },
      ],
    },
  })) as typeof fetch;
  assert.equal(await findExternalEvidence('xin chào', unrelatedMock), null);
  assert.equal(await findExternalEvidence('trí tuệ nhân tạo tại Việt Nam', unrelatedMock), null);
});

test('chat aliases are reused and refreshed after an admin deletion', async () => {
  const original = {
    majors: repositories.majors.findAll,
    schools: repositories.schools.findAll,
    programs: repositories.programs.findAll,
    aliases: repositories.chatAliases.list,
    delete: repositories.chatAliases.delete,
    audit: repositories.audit.append,
  };
  const alias = {
    id: '11111111-1111-4111-8111-111111111111', alias: 'test alias', label: 'Test alias',
    kind: 'major' as const, targetId: 'test-major', createdAt: new Date().toISOString(), createdBy: 'admin',
  };
  let aliases = [alias];
  let reads = 0;
  try {
    repositories.majors.findAll = async () => [];
    repositories.schools.findAll = async () => [];
    repositories.programs.findAll = async () => [];
    repositories.chatAliases.list = async () => { reads++; return aliases; };
    repositories.chatAliases.delete = async () => { aliases = []; return true; };
    repositories.audit.append = async () => {};
    await answerQuestion('xin chào');
    assert.equal(reads, 0);
    await answerQuestion('ngành không tồn tại là gì?');
    await answerQuestion('ngành không tồn tại là gì?');
    assert.equal(reads, 1);
    assert.equal(await chatbotService.deleteAlias({ id: 'admin', email: 'admin@example.com' } as Parameters<typeof chatbotService.deleteAlias>[0], alias.id), true);
    await answerQuestion('ngành không tồn tại là gì?');
    assert.equal(reads, 3);
  } finally {
    repositories.majors.findAll = original.majors;
    repositories.schools.findAll = original.schools;
    repositories.programs.findAll = original.programs;
    repositories.chatAliases.list = original.aliases;
    repositories.chatAliases.delete = original.delete;
    repositories.audit.append = original.audit;
  }
});

test('school questions about current staff and FPT Polytechnic bypass generic school details', async () => {
  const original = {
    majors: repositories.majors.findAll,
    schools: repositories.schools.findAll,
    programs: repositories.programs.findAll,
    aliases: repositories.chatAliases.list,
  };
  try {
    repositories.majors.findAll = async () => [];
    repositories.schools.findAll = async () => [{ id: 'fpt', name: 'Trường Đại học FPT', shortName: 'FPT', slug: 'dai-hoc-fpt' } as Awaited<ReturnType<typeof original.schools>>[number]];
    repositories.programs.findAll = async () => [];
    repositories.chatAliases.list = async () => [];
    assert.equal((await answerQuestion('FPT')).intent, 'school-info');
    assert.equal((await answerQuestion('Hiệu trưởng FPT?')).kind, 'unknown');
    const polytechnic = await answerQuestion('Hiện tại FPT Polytechnic do ai là hiệu trưởng?');
    assert.equal(polytechnic.kind, 'unknown');
    assert.equal(polytechnic.context.schoolId, undefined);
  } finally {
    repositories.majors.findAll = original.majors;
    repositories.schools.findAll = original.schools;
    repositories.programs.findAll = original.programs;
    repositories.chatAliases.list = original.aliases;
  }
});

test('chat log write and conversation lookup start together', async () => {
  const original = {
    add: repositories.chatLogs.add,
    find: repositories.chatHistory.findById,
    put: repositories.chatHistory.append,
  };
  let finishLog: (() => void) | undefined;
  let lookupStarted = false;
  try {
    repositories.chatLogs.add = () => new Promise<void>((resolve) => { finishLog = resolve; });
    repositories.chatHistory.findById = async () => { lookupStarted = true; return null; };
    repositories.chatHistory.append = async (c) => c;
    const pending = chatbotService.ask('xin chào', {}, { userId: 'test-user', conversationId: '11111111-1111-4111-8111-111111111111' });
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(lookupStarted, true);
    finishLog?.();
    assert.equal((await pending).ok, true);
  } finally {
    finishLog?.();
    repositories.chatLogs.add = original.add;
    repositories.chatHistory.findById = original.find;
    repositories.chatHistory.append = original.put;
  }
});

test('model request is bounded and upstream text errors are not shown as answers', async () => {
  const previous = process.env.WUSROUTER_API_KEY;
  process.env.WUSROUTER_API_KEY = 'test-key';
  let maxTokens = 0;
  const fetchMock = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    maxTokens = JSON.parse(String(init?.body)).max_tokens;
    return Response.json({ choices: [{ message: { content: 'Upstream temporarily unavailable, please retry.' } }] });
  }) as typeof fetch;
  try {
    assert.equal(await sendWusRouterChat([{ role: 'user', content: 'test' }], {}, fetchMock), null);
    assert.equal(maxTokens, 240);
  } finally {
    if (previous === undefined) delete process.env.WUSROUTER_API_KEY;
    else process.env.WUSROUTER_API_KEY = previous;
  }
});

test('open question prompt asks for a concise sourced answer', async () => {
  const previous = process.env.WUSROUTER_API_KEY;
  process.env.WUSROUTER_API_KEY = 'test-key';
  let request: any = null;
  const fetchMock = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    request = JSON.parse(String(init?.body));
    return Response.json({ choices: [{ message: { content: 'Trả lời ngắn.' } }] });
  }) as typeof fetch;
  try {
    assert.equal(await answerWithWusRouter({ question: 'Kỹ sư phần mềm làm gì?', evidence: 'Tài liệu về nghề nghiệp' }, fetchMock), 'Trả lời ngắn.');
    assert.equal(request?.max_tokens, 300);
    assert.match(request!.messages[0].content, /2-4 câu ngắn/);
    assert.match(request!.messages[0].content, /Tài liệu về nghề nghiệp/);
  } finally {
    if (previous === undefined) delete process.env.WUSROUTER_API_KEY;
    else process.env.WUSROUTER_API_KEY = previous;
  }
});

test('outside questions use the configured model without requiring retrieved evidence', async (t) => {
  const previous = process.env.WUSROUTER_API_KEY;
  process.env.WUSROUTER_API_KEY = 'test-key';
  let request: any = null;
  const fetchMock = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    request = JSON.parse(String(init?.body));
    return Response.json({ choices: [{ message: { content: 'Cà phê chứa caffeine và có thể giúp tăng sự tỉnh táo trong thời gian ngắn.' } }] });
  }) as typeof fetch;
  try {
    const answer = await answerWithWusRouter({ question: 'Cà phê có tác dụng gì?', mode: 'general' }, fetchMock);
    assert.match(answer ?? '', /caffeine/);
    assert.match(request.messages[0].content, /OUTSIDE WEBSITE/);
    assert.match(request.messages[0].content, /2-4 câu ngắn/);
  } finally {
    if (previous === undefined) delete process.env.WUSROUTER_API_KEY;
    else process.env.WUSROUTER_API_KEY = previous;
  }
});

test('model integration rejects unsupported numbers, fabricated links, truncation and invalid payloads', async (t) => {
  const previous = process.env.WUSROUTER_API_KEY;
  process.env.WUSROUTER_API_KEY = 'test-key';
  const request = { question: 'Tóm tắt dữ liệu học phí được cung cấp', evidence: 'Học phí năm 2026 là 20 triệu đồng.' };
  try {
    for (const content of ['Học phí là 30 triệu đồng.', 'Xem https://invented.example.com', { text: 'not a string' }]) {
      const upstream = (async () => Response.json({ choices: [{ message: { content } }] })) as typeof fetch;
      assert.equal(await answerWithWusRouter(request, upstream), null);
    }
    const truncated = (async () => Response.json({ choices: [{ finish_reason: 'length', message: { content: 'Học phí năm 2026 là 20 triệu đồng nhưng' } }] })) as typeof fetch;
    assert.equal(await answerWithWusRouter(request, truncated), null);
    const upstream = t.mock.fn(async () => Response.json({ choices: [{ message: { content: 'Đoán số liệu' } }] }));
    assert.equal(await answerWithWusRouter({ question: 'Điểm cộng chứng chỉ IELTS 2026?', mode: 'general' }, upstream as typeof fetch), null);
    assert.equal(upstream.mock.callCount(), 0);
  } finally {
    if (previous === undefined) delete process.env.WUSROUTER_API_KEY;
    else process.env.WUSROUTER_API_KEY = previous;
  }
});

test('unrelated outside questions allow broad external knowledge and higher token budget', async () => {
  const previous = process.env.WUSROUTER_API_KEY;
  process.env.WUSROUTER_API_KEY = 'test-key';
  let request: any = null;
  const fetchMock = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    request = JSON.parse(String(init?.body));
    return Response.json({
      choices: [{
        message: {
          content: 'Python ra mắt năm 1991 do Guido van Rossum phát triển, nổi bật nhờ cú pháp dễ đọc và hệ sinh thái AI/Web lớn.',
        },
      }],
    });
  }) as typeof fetch;
  try {
    const answer = await answerWithWusRouter(
      {
        question: 'Python là ngôn ngữ gì?',
        evidence: '[1] Python: Ngôn ngữ lập trình bậc cao đa năng.',
        mode: 'general',
        allowBroadKnowledge: true,
      },
      fetchMock,
    );
    assert.match(answer ?? '', /1991/);
    assert.equal(request?.max_tokens, 700);
    assert.match(request!.messages[0].content, /OUTSIDE WEBSITE/);
  } finally {
    if (previous === undefined) delete process.env.WUSROUTER_API_KEY;
    else process.env.WUSROUTER_API_KEY = previous;
  }
});

test('dedicated chatbot KB answers major comparisons and policy topics directly from system knowledge', async () => {
  const original = {
    majors: repositories.majors.findAll,
    schools: repositories.schools.findAll,
    programs: repositories.programs.findAll,
    aliases: repositories.chatAliases.list,
  };
  try {
    repositories.majors.findAll = async () => [
      {
        id: 'cong-nghe-thong-tin',
        slug: 'cong-nghe-thong-tin',
        code: '7480201',
        name: 'Công nghệ thông tin',
        groupId: 'may-tinh',
        riasec: ['I', 'R', 'C'],
        summary: 'Đào tạo phát triển phần mềm và hạ tầng số.',
        description: '',
      },
    ];
    repositories.schools.findAll = async () => [];
    repositories.programs.findAll = async () => [];
    repositories.chatAliases.list = async () => [];

    // 1. Mã ngành 7 chữ số Bộ GD&ĐT nhận diện trực tiếp từ hệ thống
    const byCode = await answerQuestion('Mã ngành 7480201 là gì?');
    assert.equal(byCode.kind, 'answer');
    assert.equal(byCode.intent, 'major-info');
    assert.match(byCode.text, /Công nghệ thông tin/);

    // 2. Câu hỏi phân biệt cặp ngành trả lời từ kho bách khoa `trovio_chatbot`
    const cmp = await answerQuestion('Phân biệt Công nghệ thông tin, Khoa học máy tính và Kỹ thuật phần mềm?');
    assert.equal(cmp.kind, 'answer');
    assert.equal(cmp.intent, 'chatbot-kb');
    assert.match(cmp.text, /Khoa học máy tính/);
    assert.match(cmp.text, /Kỹ thuật phần mềm/);
  } finally {
    repositories.majors.findAll = original.majors;
    repositories.schools.findAll = original.schools;
    repositories.programs.findAll = original.programs;
    repositories.chatAliases.list = original.aliases;
  }
});

test('answerDeepDomainWithWusRouter injects verified system facts and enforces domain guardrails', async () => {
  const previous = process.env.WUSROUTER_API_KEY;
  process.env.WUSROUTER_API_KEY = 'test-key';
  const captured: { maxTokens?: number; systemPrompt?: string } = {};

  const fetchMock = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const parsed = JSON.parse(String(init?.body)) as {
      max_tokens?: number;
      messages?: Array<{ content?: string }>;
    };
    captured.maxTokens = parsed.max_tokens;
    captured.systemPrompt = parsed.messages?.[0]?.content;
    return Response.json({
      choices: [
        {
          message: {
            content:
              'Sinh viên năm nhất ngành Trí tuệ nhân tạo nên củng cố Đại số tuyến tính, Xác suất thống kê và kỹ năng lập trình Python trước khi học Học máy.',
          },
        },
      ],
    });
  }) as typeof fetch;

  try {
    const out = await answerDeepDomainWithWusRouter(
      {
        question: 'Lộ trình năm nhất ngành Trí tuệ nhân tạo cần chuẩn bị những kỹ năng gì?',
        systemFacts: '• [Ngành Trí tuệ nhân tạo (7480107)]: Đào tạo tại 28 trường, điểm chuẩn THPT 24–28,8 điểm.',
        domainRules: ['Giữ nghiêm chuyên môn tuyển sinh và hướng nghiệp đại học của Trovio.'],
      },
      fetchMock,
    );

    assert.match(out ?? '', /Đại số tuyến tính/);
    assert.equal(captured.maxTokens, 650);
    const systemPrompt = captured.systemPrompt ?? '';
    assert.match(systemPrompt, /VERIFIED WEBSITE FACTS/);
    assert.match(systemPrompt, /7480107/);
    assert.match(systemPrompt, /CHẾ ĐỘ CỐ VẤN CHUYÊN SÂU TRIOVO/);
  } finally {
    if (previous === undefined) delete process.env.WUSROUTER_API_KEY;
    else process.env.WUSROUTER_API_KEY = previous;
  }
});
