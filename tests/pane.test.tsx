import { expect, mock, test } from 'claude-code/testing'

// Тестовые данные: ответ сборщика и лимиты, как их отдал бы движок
const NOW = Date.parse('2026-10-29T10:30:00Z')
const LINK = 'claude://claude.ai/epitaxy/local_0b67965a-0000-0000-0000-000000000000'
const SNAPSHOT = {
  at: NOW,
  tzOffsetMin: 180,
  today: { units: 32_400_000, tokens: 215_000_000, out: 1_190_000, models: { 'opus-5-5': 32_100_000, 'sonnet-5-5': 300_000 } },
  todayPct: 110,
  sinceWindow: 5_000_000,
  rate30Pct: 17,
  hours: [0, 0, 0, 2, 0, 0, 0, 2, 39, 19, 0, 0, 0, 20, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  winStart: Date.parse('2026-10-29T10:10:00Z'),
  winBuckets: [9, 8, ...Array(28).fill(0)],
  cal: 294_000,
  limitKind: 'five_hour',
  day: null,
  agents: 2,
  // Эта сессия молчит 70 минут: кэш остыл
  self: { id: '14815d4b', lastTs: NOW - 70 * 60_000, ctx: 356_000 },
  // Неделя началась 26.10 в 03:00 UTC, сброс 02.11; по темпу лимит кончится до сброса
  week: {
    start: Date.parse('2026-10-26T03:00:00Z'),
    reset: Date.parse('2026-11-02T03:00:00Z'),
    points: [[Date.parse('2026-10-27T03:00:00Z'), 20], [Date.parse('2026-10-29T03:00:00Z'), 60]],
    perDay: 18,
    hitAt: Date.parse('2026-10-30T22:00:00Z'),
    endPct: 100,
  },
  appInFront: true,
  sessions: [
    // Цена всей сессии с первого сообщения; у строки кейса её нет, как у сборщика прошлой версии
    { id: '14815d4b', title: 'Тестовый проект А', project: 'Проект-А', link: 'claude://claude.ai/epitaxy/local_14815d4b-0000-0000-0000-000000000000', note: null, needs: false, doneAt: NOW, seen: true, status: 'running', idleMin: 0, ctx: 356_000, agents: 2, units: 14_900_000, usd: 64.79, tok: 151_000_000, since: Date.parse('2026-10-28T09:00:00Z'), coldPct: null, coldInMin: null, urgent: false },
    { id: '0b67965a', title: 'Тестовый кейс & <клиент>', project: 'Кейс', link: LINK, note: 'Доделать его в этой же папке?', needs: true, doneAt: NOW - 300_000, seen: true, status: 'waiting', idleMin: 5, ctx: 120_000, agents: 0, units: 2_000_000, coldPct: null, coldInMin: null, urgent: false },
    // Сессия из терминала: ссылки нет, статус нарисован на картинке
    { id: 'a97eb71a', title: 'Тестовый проект В', project: 'Проект-В', link: null, note: null, needs: false, doneAt: NOW - 19_560_000, seen: true, status: 'stopped', idleMin: 326, ctx: 517_000, agents: 0, units: 0, coldPct: 3.5, coldInMin: null, urgent: false },
  ],
  top: [{ title: 'Тестовый проект А', pct: 50.7 }],
  // Деньги и скиллы по папкам: за всё время два проекта на виду и семь в остатке, из них подробно два
  // (как у сборщика, когда проектов больше 150); за 30 дней один и без счёта скиллов, как у старого сборщика; сегодня пусто
  projects: {
    since: Date.parse('2026-06-26T10:00:00Z'),
    progress: 1,
    periods: {
      all: {
        usd: 1934.5,
        tok: 4_120_000_000,
        count: 9,
        skillKinds: 75,
        top: [
          {
            name: 'Тестовый проект А',
            path: 'F:\\Проекты\\Проект-А',
            usd: 1697.14,
            tok: 4_051_579_997,
            sessions: 44,
            skills: [['bulletproof', 13], ['vtbm-context', 7], ['superpowers:brainstorming', 5], ['claude-api', 4]],
            skillKinds: 4,
            skillCalls: 29,
            models: [['opus-5-5', 874.47], ['fable-5-2', 495.43], ['sonnet-5-5', 172.11]],
            recent: [
              { title: 'Тестовый проект А', usd: 64.79, at: NOW - 600_000 },
              { title: 'Диск & <C>', usd: 10.53, at: Date.parse('2026-10-26T08:00:00Z') },
            ],
          },
          { name: null, path: null, usd: 3.2, tok: 2_000_000, sessions: 1, skills: [], skillKinds: 0, skillCalls: 0, models: [['opus-5-5', 3.2]], recent: [{ title: 'a97eb71a', usd: 3.2, at: NOW - 86_400_000 }] },
        ],
        more: [
          {
            name: 'Тестовый пульт',
            path: 'F:\\Проекты\\Пульт',
            usd: 2.96,
            tok: 7_000_000,
            sessions: 3,
            skills: [['plugin-authoring', 4], ['bulletproof', 3]],
            skillKinds: 2,
            skillCalls: 7,
            models: [['opus-5-5', 2.96]],
            recent: [{ title: 'Тестовый пульт', usd: 2.96, at: NOW - 3_600_000 }],
          },
          { name: 'Тестовый проект Г', path: 'F:\\Проекты\\Г', usd: 1.2, tok: 900_000, sessions: 1, skills: [], skillKinds: 0, skillCalls: 0, models: [['sonnet-5-5', 1.2]], recent: [] },
        ],
        rest: { count: 7, usd: 234.16 },
      },
      month: {
        usd: 637,
        tok: 1_500_000_000,
        count: 1,
        top: [{ name: 'Тестовый проект А', path: 'F:\\Проекты\\Проект-А', usd: 637, tok: 1_500_000_000, sessions: 21, skills: [['bulletproof', 5]], models: [['opus-5-5', 637]], recent: [] }],
        rest: { count: 0, usd: 0 },
      },
      today: { usd: 0, tok: 0, count: 0, top: [], rest: { count: 0, usd: 0 } },
    },
  },
}
const USAGE = {
  startedAt: NOW - 3_600_000,
  context: { tokens: 356_000, window: 1_000_000, percent: 36 },
  rateLimits: [
    { kind: 'five_hour', percentUsed: 17, resetsAt: '2026-10-29T15:10:00Z' },
    { kind: 'seven_day', percentUsed: 72, resetsAt: '2026-11-01T03:00:00Z' },
  ],
}

const PANE = {
  plugin: 'session-pult',
  component: 'Pane',
  requestId: 'session-pult',
  props: {
    title: 'Пульт сессий',
    isFocused: false,
    bodyColumns: 44,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 60 },
    view: {},
  },
} as const

const sources = async (ui: { findAll: (q: { type: string }) => Promise<{ props: Record<string, unknown> }[]> }) =>
  (await ui.findAll({ type: 'Svg' })).map(el => ({ alt: String(el.props.alt), source: String(el.props.source) }))
// Подписи кнопок: на desktop подпись в картинке под прозрачной кнопкой, в остальных приложениях у самой кнопки
const shown = async (ui: Parameters<typeof sources>[0]) => [
  ...(await sources(ui)).map(c => c.alt),
  ...(await ui.findAll({ type: 'Button' })).map(b => String(b.props.label)),
]
// Без кнопок-картинок: у них своя рамка
const charts = async (ui: Parameters<typeof sources>[0]) => (await sources(ui)).filter(c => !c.source.includes('vector-effect'))

test('пульт рисует кольца, прогноз, сессии разным цветом и кнопку сжатия', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', () => ({
    value: { exitCode: 0, stdout: JSON.stringify(SNAPSHOT), stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))

  await $.command.run({ command: 'pult', args: '' } as never)

  for (const surface of ['desktop', 'vscode'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    const [gauges, , forecast, week, head, rowA, rowCase, rowB, projectsHead, , , hours, spend] = await charts(ui)
    expect(gauges?.alt).toBe('Лимит 5 часов 17%, неделя 72%, контекст 36%')
    expect(forecast?.alt).toContain('кончится ≈ 15:56')
    expect(week?.alt).toBe('Недельное окно: 72%, кончится ≈ 31 окт 01:00')
    expect(week?.source).toContain('темп 18,0% в сутки')
    expect(week?.source).toContain('>пн</text>')
    // Подпись прогноза стоит ниже заголовка и не наезжает на него
    expect(forecast?.source).toContain('y="29" text-anchor="end" class="t" style="fill:#E8A26B">кончится')
    expect(head?.alt).toBe('Сессии: внимание 1, работают 1, ждут 0, стоп 1, агентов 2')
    // Статус показывает цвет строки: зелёный работает, красный требует внимания, серый остановлена
    expect(rowA?.source).toContain('rx="2" fill="#7FBF8E"')
    expect(rowCase?.source).toContain('rx="2" fill="#E5604D"')
    expect(rowB?.source).toContain('rx="2" fill="#9A938A"')
    expect(rowCase?.source).toContain('Тестовый кейс &amp; &lt;клиент&gt;')
    expect(rowCase?.alt).toBe('Тестовый кейс & <клиент>: ждёт вас, 5 мин, контекст 120 тыс.')
    expect(rowB?.source).toContain('❄ 3,5%')
    // Строка шириной с карточки: со ссылкой справа знак Enter, без ссылки статус подписан на картинке
    expect(rowA?.source).toContain('viewBox="0 0 320 44"')
    expect(rowCase?.source).toContain('viewBox="0 0 320 44"')
    expect(rowB?.source).toContain('viewBox="0 0 320 44"')
    expect(rowA?.source).toContain('stroke-linejoin="round"')
    expect(rowB?.source).not.toContain('stroke-linejoin="round"')
    expect(rowB?.source).toContain('остановлена</text>')
    expect(await ui.find({ key: 'open-0b67965a' })).toBeDefined()
    expect(await ui.find({ key: 'open-14815d4b' })).toBeDefined()
    expect(await ui.find({ key: 'open-a97eb71a' })).toBeUndefined()
    // Что ждёт сессия видно сразу, а отвечают в самом чате: кнопки ответа нет
    expect((await ui.find({ type: 'Text', text: /в этой же папке/ }))?.text).toBe('Доделать его в этой же папке?')
    expect(await ui.find({ key: 'reply-0b67965a' })).toBeUndefined()
    expect(projectsHead?.alt).toContain('$1 935')
    expect(await shown(ui)).toContain('Ещё 7 проектов: $234 | показать все ▾')
    expect(hours?.alt).toContain('110%')
    expect(spend?.alt).toContain('opus-5-5 99%')
    expect(await shown(ui)).toContain('Сжать · 356K')
    await ui.unmount()
  }
})

test('оформление меняется кнопками сверху, запоминается для всех сессий и не прячет кнопки', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', answerSnapshot)
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const row = async () => (await sources(ui)).find(c => c.alt.startsWith('Тестовый кейс'))
  const chip = async (alt: string) => (await sources(ui)).find(c => c.alt === alt)?.source

  // Золото по умолчанию: кнопки нарисованы, рамка тонкая, шрифт как у подписи квадрата; нажатие ловит прозрачная кнопка поверх
  expect((await row())?.source).toContain('rx="2" fill="#E5604D"')
  expect(await chip('Статус')).toContain('stroke="#D4AF6A" stroke-width="1"')
  expect(await chip('Статус')).toContain('font-size:11.5px')
  expect(await chip('Золото')).toContain('11.5px;font-weight:600')
  // На тёмном фоне выбранная кнопка закрашена плотно, иначе её не отличить
  expect(await chip('Золото')).toContain('fill="#D4AF6A" fill-opacity=".45"')
  expect(await chip('RU')).toContain('fill-opacity=".45"')
  expect(await chip('Кость')).not.toContain('11.5px;font-weight:600')
  for (const key of ['style-ivory', 'style-gold', 'lang-ru', 'compact', 'status', 'open-0b67965a', 'refresh']) {
    expect((await ui.find({ key }))?.props.plain).toBe(true)
  }
  // Строка выше кнопки, поэтому нажатие ловят две кнопки
  expect(await ui.find({ key: 'open-0b67965a-1' })).toBeDefined()

  // Кость: краски «Слоновой кости», тревога красным сигналом, рамки бирюзой, без тёмной темы в картинке
  await ui.press({ key: 'style-ivory' })
  const ivory = await row()
  expect(ivory?.source).toContain('rx="2" fill="#C0504D"')
  expect(ivory?.source).not.toContain('prefers-color-scheme')
  expect(await chip('Кость')).toContain('fill="#3FA8A0" fill-opacity=".16"')
  expect(await chip('Статус')).toContain('stroke="#3FA8A0" stroke-width="1"')

  // Фиолет: краски «Ультрафиолета», тревога розовым, без тёмной темы в картинке
  await ui.press({ key: 'style-violet' })
  const violet = await row()
  expect(violet?.source).toContain('rx="2" fill="#F45B96"')
  expect(violet?.source).not.toContain('prefers-color-scheme')
  expect(await chip('Фиолет')).toContain('stroke="#8B30F4" stroke-width="1"')
  await ui.unmount()
})

for (const [old, now, alarm] of [['blue', 'Фиолет', '#F45B96'], ['color', 'Кость', '#C0504D']]) {
  test(`кто выбрал прежнее оформление ${old}, получает ${now}`, async ($, on) => {
    mock.clock(on, { now: NOW })
    mock.store(on, { style: old })
    mock.env(on, { LANG: 'ru_RU.UTF-8' })
    on('ui.open', () => ({ value: { isPlaced: true } }))
    on('session.id', () => ({ value: 'test-session' }))
    on('session.usage', () => ({ value: USAGE }))
    on('ui.toast', () => ({ value: undefined }))
    on('process.run', answerSnapshot)
    await $.command.run({ command: 'pult', args: '' } as never)

    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    const all = await sources(ui)
    expect(all.find(c => c.alt.startsWith('Тестовый кейс'))?.source).toContain(alarm)
    expect(all.find(c => c.alt === now)?.source).toContain('11.5px;font-weight:600')
    await ui.unmount()
  })
}

test('выбор оформления общий для сессий: панель берёт его из хранилища и записывает новый', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on, { style: 'ivory' })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', answerSnapshot)
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const row = async () => (await sources(ui)).find(c => c.alt.startsWith('Тестовый кейс'))?.source
  expect(await row()).toContain('#C0504D')

  // Без записи в хранилище следующее обновление вернуло бы Кость
  await ui.press({ key: 'style-violet' })
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(await row()).toContain('#F45B96')
  await ui.unmount()
})

test('блоки: порядок, сворачивание, закрытие и возврат, выбор общий для сессий', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', answerSnapshot)
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const place = async (text: string) => (await charts(ui)).findIndex(c => c.alt.includes(text))
  const [SESSIONS, HOURS, MODELS] = ['Сессии:', '110%', 'opus-5-5 99%']
  const weekAlt = async () => (await charts(ui))[3]?.alt ?? ''
  const week = await weekAlt()

  // Пока настройка выключена, у блоков нет своих кнопок
  expect(await ui.find({ key: 'block-up-hours' })).toBeUndefined()
  await ui.press({ key: 'arrange' })
  expect(await ui.find({ key: 'block-up-hours' })).toBeDefined()

  // Вверх: часы встают перед проектами, потом перед сессиями. Без записи в хранилище следующее обновление вернуло бы порядок
  expect(await place(HOURS)).toBeGreaterThan(await place(SESSIONS))
  await ui.press({ key: 'block-up-hours' })
  expect(await place(HOURS)).toBeLessThan(await place('Проекты,'))
  expect(await place(HOURS)).toBeGreaterThan(await place(SESSIONS))
  await ui.press({ key: 'block-up-hours' })
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(await place(HOURS)).toBeLessThan(await place(SESSIONS))

  // Закрытый блок исчезает и возвращается кнопкой, соседом для стрелки он не считается
  await ui.press({ key: 'block-close-week' })
  expect(await place(week)).toBe(-1)
  await ui.press({ key: 'block-up-spend' })
  await ui.press({ key: 'block-up-spend' })
  await ui.press({ key: 'block-up-spend' })
  expect(await place(MODELS)).toBeLessThan(await place(HOURS))
  await ui.press({ key: 'block-open-week' })
  expect(await place(week)).toBeGreaterThan(-1)

  // Свёрнутый блок после настройки остаётся полоской с названием
  await ui.press({ key: 'block-fold-spend' })
  await ui.press({ key: 'arrange-done' })
  expect(await ui.find({ key: 'block-up-hours' })).toBeUndefined()
  expect(await place(MODELS)).toBe(-1)
  expect(await shown(ui)).toContain('Модели ▾')
  await ui.press({ key: 'unfold-spend' })
  expect(await place(MODELS)).toBeGreaterThan(-1)

  await ui.press({ key: 'arrange' })
  await ui.press({ key: 'layout-reset' })
  expect(await place(HOURS)).toBeGreaterThan(await place(SESSIONS))
  expect(await place(MODELS)).toBeGreaterThan(await place(HOURS))
  await ui.unmount()
})

test('блоки: старое сохранённое значение не ломает панель', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on, { layout: { order: ['spend', 'старый блок'], folded: ['hours'], closed: ['week'] } })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', answerSnapshot)
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const all = await charts(ui)
  // Модели первые, остальные блоки на месте, свёрнутые и закрытые учтены
  expect(all[0]?.alt).toContain('opus-5-5 99%')
  expect(all.some(c => c.alt.startsWith('Лимит 5 часов'))).toBe(true)
  expect(await shown(ui)).toContain('По часам ▾')
  expect(all.some(c => c.alt.includes('110%'))).toBe(false)
  await ui.unmount()
})

test('квадрат: скорость, замер раз в полчаса на все сессии, кнопка Обновить мерит сразу', async ($, on) => {
  const clock = mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  let measured = 0
  let answer: Record<string, unknown> = { mbit: 75.6 }
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const argv = (e as unknown as { argv: string[] }).argv ?? []
    if (!argv.some(a => String(a).includes('netcheck'))) return answerSnapshot()
    measured += 1
    return { value: { exitCode: 0, stdout: JSON.stringify(answer), stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  const before = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await sources(before)).some(c => c.alt === 'замеряю, скорость не измерена')).toBe(true)
  await before.unmount()

  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const square = async () => (await sources(ui)).find(c => c.source.includes('Мбит/с'))
  expect(measured).toBe(1)
  expect((await square())?.alt).toBe('Интернет, 76 Мбит/с')
  expect((await square())?.source).toContain('>76</text>')

  // Повторное обновление не мерит, кнопка мерит сразу, через полчаса снова
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(measured).toBe(1)
  await ui.press({ key: 'refresh' })
  expect(measured).toBe(2)
  await clock.advance(31 * 60_000)
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(measured).toBe(3)

  // Без сети панель не падает и говорит об этом
  answer = { mbit: null }
  await ui.press({ key: 'refresh' })
  expect((await square())?.alt).toBe('нет сети, скорость не измерена')
  await ui.unmount()
})

test('язык: переключатель рядом со стилями, панель и просьбы на английском, выбор общий для сессий', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  const sent: string[] = []
  on('prompt.submit', (_, e) => {
    sent.push(e.text)
    return { text: e.text }
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const argv = (e as unknown as { argv: string[] }).argv ?? []
    if (!argv.some(a => String(a).includes('netcheck'))) return answerSnapshot()
    return { value: { exitCode: 0, stdout: JSON.stringify({ mbit: 75.6 }), stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await shown(ui)).toContain('RU')
  expect(await shown(ui)).toContain('Статус')
  expect((await sources(ui)).map(c => c.alt)).toContain('Интернет, 76 Мбит/с')

  await ui.press({ key: 'lang-en' })
  expect(await shown(ui)).toContain('Status')
  expect(await ui.find({ key: 'open-0b67965a' })).toBeDefined()
  expect(await shown(ui)).toContain('Gold')
  expect(await shown(ui)).toContain('Compact · 356K')
  const all = await sources(ui)
  expect(all.map(c => c.alt)).toContain('Internet, 76 Mbit/s')
  expect(all.map(c => c.alt)).toContain('5-hour limit 17%, week 72%, context 36%')
  expect(all.some(c => c.source.includes('ATTENTION'))).toBe(true)
  // Числа с точкой, а кириллицы нет ни в подписях графиков, ни в названии дня недели
  expect(all.some(c => c.source.includes('pace 18.0% per day'))).toBe(true)
  for (const chart of all) expect(chart.source.replace(/Тестовый[^<]*|<title>[^<]*<\/title>/g, '')).not.toMatch(/[А-Яа-я]/)

  await ui.press({ key: 'status' })
  expect(sent.at(-1)).toContain('Session status')
  await ui.unmount()
})

test('язык по умолчанию как у системы, систему спрашивает один раз, нажатая кнопка сильнее системы', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.store(on)
  mock.env(on, { USERPROFILE: 'C:\\Users\\test' })
  let asked = 0
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', (_, e) => {
    const argv = (e as unknown as { argv: string[] }).argv ?? []
    if (!argv.some(a => String(a).includes('CurrentUICulture'))) return answerSnapshot()
    asked += 1
    return { value: { exitCode: 0, stdout: 'en\r\n', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(asked).toBe(1)
  expect(await shown(ui)).toContain('Status')

  // Обновление не спрашивает систему заново
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(asked).toBe(1)

  // Нажатие RU запоминается и после обновления остаётся, хотя система английская
  await ui.press({ key: 'lang-ru' })
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(await shown(ui)).toContain('Статус')
  await ui.unmount()
})

for (const [code, word] of [['ru_RU.UTF-8', 'Статус'], ['en_US.UTF-8', 'Status'], ['C', 'Status']] as const) {
  test(`язык системы LANG=${code}: на панели ${word}`, async ($, on) => {
    mock.clock(on, { now: NOW })
    mock.store(on)
    mock.env(on, { LANG: code })
    on('ui.open', () => ({ value: { isPlaced: true } }))
    on('session.id', () => ({ value: 'test-session' }))
    on('session.usage', () => ({ value: USAGE }))
    on('ui.toast', () => ({ value: undefined }))
    on('process.run', answerSnapshot)
    await $.command.run({ command: 'pult', args: '' } as never)
    const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
    expect(await shown(ui)).toContain(word)
    await ui.unmount()
  })
}

test('кнопка сжимает с инструкцией, а во время ответа ставит /compact в очередь', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  const toasts: string[] = []
  const asked: string[] = []
  const queued: string[] = []
  let isTurnRunning = false
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', () => ({
    value: { exitCode: 0, stdout: JSON.stringify(SNAPSHOT), stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))
  on('session.compact', (_, e) => {
    if (isTurnRunning) throw new Error('a turn is running')
    asked.push(String(e.instructions))
    return { messages: [{ role: 'user', text: 'Сводка', toolUses: [] }], tokensBefore: 356_000, tokensAfter: 41_000 }
  })
  on('command.run', { command: 'compact' }, (_, e) => {
    queued.push(e.args)
    return { text: 'Compacted' }
  })

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'compact' })
  expect(asked[0]).toContain('полные пути к файлам')
  expect(toasts).toContain('Контекст сжат: 356K → 41K')

  isTurnRunning = true
  await ui.press({ key: 'compact' })
  expect(queued[0]).toContain('что сделано и что осталось')
  expect(toasts).toContain('Модель отвечает: сожму, как только закончит')
  expect(await shown(ui)).toContain('Сжать · 356K')
  await ui.unmount()
})

test('подпись Сжимаю не застревает, если сжатие оборвала перезагрузка мода', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', () => ({
    value: { exitCode: 0, stdout: JSON.stringify(SNAPSHOT), stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))
  on('command.register', () => ({ value: { command: 'pult' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.compact', () => {
    throw new Error('a turn is running')
  })
  // Прерванная функция сжатия ответа так и не дождётся
  on('command.run', { command: 'compact' }, () => new Promise<never>(() => undefined))

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  void ui.press({ key: 'compact' })
  let seen: string[] = []
  for (let i = 0; i < 50 && !seen.includes('Сжимаю…'); i += 1) seen = await shown(ui)
  expect(seen).toContain('Сжимаю…')

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(await shown(ui)).toContain('Сжать · 356K')
  await ui.unmount()
})

test('без данных панель не падает', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Собираю данные/ }))?.text).toBe('Собираю данные…')
  expect((await charts(ui))[2]?.alt).toBe('Нет данных об окне')
  await ui.unmount()
})

const answerSnapshot = () => ({
  value: { exitCode: 0, stdout: JSON.stringify(SNAPSHOT), stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
})

test('кнопка статуса открывает сессию по ссылке, а при сбое говорит об этом', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  const opened: string[][] = []
  const toasts: string[] = []
  let isBroken = false
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('session.id', () => ({ value: 'test-session' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', (_, e) => {
    const argv = (e as unknown as { argv: string[] }).argv ?? []
    if (!String(argv[0]).includes('rundll32')) return answerSnapshot()
    if (isBroken) throw new Error('нет обработчика')
    opened.push(argv)
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'open-0b67965a' })
  expect(opened).toEqual([['C:\\Windows\\System32\\rundll32.exe', 'url.dll,FileProtocolHandler', LINK]])
  expect(toasts).toHaveLength(0)

  isBroken = true
  await ui.press({ key: 'open-0b67965a' })
  expect(toasts[0]).toContain('Не удалось открыть сессию')
  await ui.unmount()
})

// Подставляет сводку со своими строками сессий
const answerWith = (sessions: unknown[], extra: Record<string, unknown> = {}) => () => ({
  value: {
    exitCode: 0,
    stdout: JSON.stringify({ ...SNAPSHOT, sessions, ...extra }),
    stderr: '',
    isStdoutTruncated: false,
    isStderrTruncated: false,
  },
})

const waitingRow = {
  id: 'cafe0001',
  title: 'Другая сессия',
  project: 'Другая',
  link: LINK,
  note: 'Какой вариант брать?',
  needs: true,
  doneAt: NOW - 180_000,
  seen: false,
  status: 'waiting',
  idleMin: 3,
  ctx: 120_000,
  agents: 0,
  units: 0,
  coldPct: null,
  coldInMin: null,
  urgent: false,
}

test('сессия, что вот-вот остынет, показывает цену опоздания и выделена', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  on('session.id', () => ({ value: 'test-session' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', answerWith([{ ...waitingRow, seen: true, idleMin: 50, coldInMin: 10, coldPct: 2.5, urgent: true, needs: false }]))
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const row = (await sources(ui)).find(c => c.alt.startsWith('Другая сессия'))
  expect(row?.source).toContain('❄ 10 мин · 2,5%')
  expect(row?.source).toContain('style="fill:#E8A26B"')
  expect(row?.alt).toContain('кэш остынет через 10 мин, потом ответ обойдётся в 2,5% лимита')
  expect(row?.source).toContain('rx="2" fill="#E5604D"')
  await ui.unmount()
})

test('уведомление о ждущей сессии: один раз, только при окне Claude впереди, нажатие открывает её', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  const shells: string[] = []
  on('ui.toast', () => ({ value: undefined }))
  on('session.id', () => ({ value: 'test-session' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.usage', () => ({ value: USAGE }))
  let answer = answerWith([waitingRow])
  on('process.run', (_, e) => {
    const argv = (e as unknown as { argv: string[] }).argv ?? []
    if (!String(argv[0]).includes('powershell')) return answer()
    // Уведомления о лимитах здесь ни при чём: считаем только те, что открывают сессию
    if (String(argv.at(-1)).includes('launch=')) shells.push(String(argv.at(-1)))
    return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })

  await $.command.run({ command: 'pult', args: '' } as never)
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(shells).toHaveLength(1)
  expect(shells[0]).toContain(`activationType='protocol' launch='${LINK}'`)

  // Окно в фоне: баннер покажет приложение, пульт только отмечает
  answer = answerWith([{ ...waitingRow, id: 'cafe0002' }], { appInFront: false })
  await $.command.run({ command: 'pult', args: '' } as never)
  answer = answerWith([{ ...waitingRow, id: 'cafe0002' }])
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(shells).toHaveLength(1)

  // Уже видели, давно ждёт или ещё работает: молчим
  answer = answerWith([
    { ...waitingRow, id: 'cafe0003', seen: true },
    { ...waitingRow, id: 'cafe0004', idleMin: 40 },
    { ...waitingRow, id: 'cafe0005', status: 'running' },
  ])
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(shells).toHaveLength(1)
})

test('прогноз недели: нет данных, темп ещё не ясен, и уведомление, что кончится до сброса', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  const toasts: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('session.id', () => ({ value: 'test-session' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.usage', () => ({ value: USAGE }))
  let answer = answerWith([], { week: null })
  on('process.run', (_, e) => {
    const argv = (e as unknown as { argv: string[] }).argv ?? []
    return String(argv[0]).includes('powershell')
      ? { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
      : answer()
  })
  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await charts(ui))[3]?.alt).toBe('Нет данных о недельном лимите')
  await ui.unmount()

  answer = answerWith([], { week: { ...SNAPSHOT.week, perDay: null, hitAt: null, endPct: null } })
  await $.command.run({ command: 'pult', args: '' } as never)
  const fresh = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await charts(fresh))[3]?.alt).toContain('темп станет ясен')
  await fresh.unmount()
  expect(toasts.filter(t => t.startsWith('Недельный лимит кончится'))).toHaveLength(0)

  answer = answerWith([])
  await $.command.run({ command: 'pult', args: '' } as never)
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(toasts.filter(t => t.startsWith('Недельный лимит кончится'))).toEqual([
    'Недельный лимит кончится около 31 окт 01:00, а сброс только 1 ноя 06:00',
  ])
})

test('кнопки Статус, Скиллы, Проверка и Новый лист отправляют промпты от имени пользователя', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  const sent: { text: string; asUser?: boolean }[] = []
  on('prompt.submit', (_, e) => {
    sent.push({ text: e.text, asUser: e.origin?.kind === 'plugin' ? e.origin.asUser : undefined })
    return { text: e.text }
  })
  on('ui.toast', () => ({ value: undefined }))

  for (const surface of ['desktop', 'terminal'] as const) {
    sent.length = 0
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.press({ key: 'status' })
    expect(await ui.find({ key: 'report' })).toBeUndefined()
    expect(await ui.find({ key: 'skills' })).toBeDefined()
    await ui.press({ key: 'skills' })
    await ui.press({ key: 'check' })
    expect(sent.map(p => p.text)).toEqual([
      expect.stringContaining('четырьмя блоками'),
      expect.stringContaining('Подбери скиллы под текущую задачу и проект'),
      expect.stringContaining('цифры против источников'),
    ])
    expect(sent.every(p => p.asUser === true)).toBe(true)
    await ui.unmount()
  }

  // Кнопки «Новый лист» на панели нет: память сохраняется и контекст очищается командой
  sent.length = 0
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ key: 'sheet' })).toBeUndefined()
  await ui.unmount()
  await $.command.run({ command: 'new-sheet', args: '' } as never)
  // Команда не ждёт отправки: даём ей дойти. У тестового $ часов больше нет, уступаем очередь
  for (let i = 0; i < 200 && !sent.length; i++) await Promise.resolve()
  expect(sent[0]?.text).toContain('PROJECT_MEMORY.md')
})

test('полоса над вводом предупреждает, что кэш остыл, и сжимает', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  // Под плагинами движок рисует пустую полосу, когда плагину нечего показать
  on('ui.render', { component: 'AbovePrompt' }, (eng, e) => {
    const { Box } = eng.ui.resolve(e)
    return <Box />
  })
  let compacted = 0
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', answerSnapshot)
  on('session.id', () => ({ value: 'test-session' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', () => ({ value: undefined }))
  on('session.compact', () => {
    compacted += 1
    return { messages: [{ role: 'user', text: 'Сводка', toolUses: [] }] }
  })
  await $.command.run({ command: 'pult', args: '' } as never)

  const BAND = {
    plugin: 'session-pult',
    component: 'AbovePrompt',
    props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 } },
  } as const
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  const band = await ui.find({ type: 'Text', text: /кэш остыл/ })
  expect(band?.text).toContain('Перерыв 1 ч 10 мин')
  expect(band?.text).toContain('356K')
  await ui.press({ key: 'cold-compact' })
  expect(compacted).toBe(1)
  await ui.press({ key: 'cold-hide' })
  expect(await ui.find({ type: 'Text', text: /кэш остыл/ })).toBeUndefined()
  await ui.unmount()
})

test('агент без своей модели идёт на Sonnet, с явной моделью не трогается', async ($, on) => {
  const models: (string | undefined)[] = []
  on('agent.spawn', (_, e) => {
    models.push(e.model)
    return { agentId: `a${models.length}`, model: e.model ?? e.parentModel }
  })
  await $.agent.spawn({ prompt: 'Найди файлы', description: 'поиск', subagentType: 'general-purpose', parentModel: 'claude-opus-5-5' } as never)
  await $.agent.spawn({ prompt: 'Найди файлы', description: 'поиск', subagentType: 'general-purpose', parentModel: 'claude-opus-5-5', model: 'opus' } as never)
  expect(models).toEqual(['sonnet', 'opus'])
})

test('уведомление о лимите приходит один раз на окно', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  const toasts: string[] = []
  const shells: string[] = []
  on('ui.toast', (_, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  on('session.id', () => ({ value: 'test-session' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.usage', () => ({
    value: { ...USAGE, rateLimits: [{ kind: 'five_hour', percentUsed: 85, resetsAt: '2026-10-29T15:10:00Z' }] },
  }))
  on('process.run', (_, e) => {
    const argv = (e as unknown as { argv: string[] }).argv ?? []
    if (String(argv[0]).includes('powershell')) {
      shells.push(String(argv.at(-1)))
      return { value: { exitCode: 0, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    return answerSnapshot()
  })

  await $.command.run({ command: 'pult', args: '' } as never)
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(toasts.filter(t => t.startsWith('Лимит 5 часов: 85%'))).toEqual(['Лимит 5 часов: 85%, сброс 18:10'])
  expect(toasts.filter(t => t.includes('кончится около'))).toHaveLength(1)
  expect(shells.length).toBeGreaterThan(0)
  expect(shells[0]).toContain('ToastNotificationManager')
})

test('без Python пульт подсказывает, что поставить, и не падает', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  const tried: string[] = []
  on('session.id', () => ({ value: 'test-session' }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', (_, e) => {
    const argv = (e as unknown as { argv: string[] }).argv ?? []
    if (argv.some(a => String(a).includes('netcheck'))) throw new Error('ENOENT')
    tried.push(String(argv[0]))
    // Лаунчера py нет, а python3 оказался заглушкой из Microsoft Store
    if (argv[0] === 'python3') {
      return { value: { exitCode: 9009, stdout: '', stderr: 'Python was not found', isStdoutTruncated: false, isStderrTruncated: false } }
    }
    throw new Error('ENOENT')
  })

  await $.command.run({ command: 'pult', args: '' } as never)
  expect(tried).toEqual(['py', 'python', 'python3'])
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /Python 3/ }))?.text).toContain('python.org')
  expect(await shown(ui)).toContain('Сжать · 356K')
  await ui.unmount()
})

// Широкая панель: ширину приложение сообщает в ячейках, в точках это bodyColumns × 7,54 минус отступ фона 16
const wide = (bodyColumns: number) => ({ ...PANE, props: { ...PANE.props, bodyColumns } })
// Ключи блоков в колонке, по порядку сверху вниз
const blocksIn = async (ui: { find: (q: { key: string }) => Promise<unknown> }, key: string) => {
  const el = (await ui.find({ key })) as { children?: { props?: { key?: string } }[] } | undefined
  return el ? (el.children ?? []).map(c => String(c.props?.key ?? '')) : undefined
}
const answerNet = (_: unknown, e: unknown) => {
  const argv = (e as { argv?: string[] }).argv ?? []
  if (!argv.some(a => String(a).includes('netcheck'))) return answerSnapshot()
  return { value: { exitCode: 0, stdout: JSON.stringify({ mbit: 127 }), stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
}
const SQUARE = 'viewBox="0 0 92 74"'

test('широкая панель: две колонки, Интернет в полосе лимитов, картинки под ширину колонки', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', answerNet)
  await $.command.run({ command: 'pult', args: '' } as never)

  // 90 ячеек: 663 точки, две колонки по 327
  const ui = await $.ui.mount({ ...wide(90), surface: 'desktop' })
  const all = await sources(ui)
  const gauges = all.find(c => c.alt.startsWith('Лимит 5 часов'))
  expect(gauges?.alt).toBe('Лимит 5 часов 17%, неделя 72%, контекст 36%; Интернет, 127 Мбит/с')
  expect(gauges?.source).toContain('viewBox="0 0 663 134"')
  expect(gauges?.source).toContain('>ИНТЕРНЕТ</text>')
  expect(gauges?.source).toContain('>127</text>')
  // Квадрата у кнопок нет: скорость уже в полосе лимитов
  expect(all.some(c => c.source.includes(SQUARE))).toBe(false)
  // Четыре кнопки в ряд; картинка шириной с саму кнопку, поэтому подпись не раздувается
  const chipOf = (alt: string) => all.find(c => c.alt === alt)?.source ?? ''
  for (const alt of ['Сжать · 356K', 'Статус', 'Скиллы', 'Проверка']) expect(chipOf(alt)).toContain('viewBox="0 0 159 30"')
  expect(chipOf('Золото')).toContain('viewBox="0 0 93 26"')
  expect(chipOf('RU')).toContain('viewBox="0 0 40 26"')
  expect(chipOf('Обновить')).toContain('viewBox="0 0 126 26"')
  // Лимиты и кнопки во всю ширину, остальное по порядку в более короткую колонку
  expect(await blocksIn(ui, 'col-2-0')).toEqual(['forecast', 'sessions', 'hours'])
  expect(await blocksIn(ui, 'col-2-1')).toEqual(['week', 'projects', 'spend'])
  const row = all.find(c => c.alt.startsWith('Тестовый кейс'))
  expect(row?.source).toContain('viewBox="0 0 327 44"')
  expect(all.find(c => c.alt.startsWith('Пятичасовое окно'))?.source).toContain('viewBox="0 0 327 134"')
  // Строка сессии по-прежнему открывает сессию
  expect(await ui.find({ key: 'open-0b67965a' })).toBeDefined()
  await ui.unmount()
})

test('очень широкая панель: три колонки', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', answerNet)
  await $.command.run({ command: 'pult', args: '' } as never)

  // 140 ячеек: 1040 точек, три колонки по 341
  const ui = await $.ui.mount({ ...wide(140), surface: 'desktop' })
  expect(await blocksIn(ui, 'col-2-0')).toEqual(['forecast', 'projects'])
  expect(await blocksIn(ui, 'col-2-1')).toEqual(['week', 'hours'])
  expect(await blocksIn(ui, 'col-2-2')).toEqual(['sessions', 'spend'])
  expect((await sources(ui)).find(c => c.alt.startsWith('Недельное окно'))?.source).toContain('viewBox="0 0 341 134"')
  await ui.unmount()
})

test('широкая панель держит порядок из настройки, без лимитов скорость остаётся квадратом', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on, { layout: { order: ['actions', 'sessions', 'forecast', 'week', 'hours', 'spend', 'gauges'], folded: [], closed: [] } })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', answerNet)
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...wide(90), surface: 'desktop' })
  // Кнопки первые, лимиты последние, между ними колонки. Проектов в сохранённом порядке не было: они встали за сессиями
  expect(await blocksIn(ui, 'col-1-0')).toEqual(['sessions', 'forecast', 'hours'])
  expect(await blocksIn(ui, 'col-1-1')).toEqual(['projects', 'week', 'spend'])
  const all = await charts(ui)
  expect(all.at(-1)?.alt).toContain('Интернет, 127 Мбит/с')
  expect((await sources(ui)).some(c => c.source.includes(SQUARE))).toBe(false)

  // Лимиты закрыты: скорость возвращается квадратом справа от кнопок, кнопки ужимаются
  await ui.press({ key: 'arrange' })
  await ui.press({ key: 'block-close-gauges' })
  await ui.press({ key: 'arrange-done' })
  const after = await sources(ui)
  expect(after.some(c => c.source.includes(SQUARE))).toBe(true)
  expect(after.find(c => c.alt === 'Статус')?.source).toContain('viewBox="0 0 124 30"')
  // Свёрнутые лимиты тоже отдают скорость квадрату
  await ui.press({ key: 'arrange' })
  await ui.press({ key: 'block-open-gauges' })
  await ui.press({ key: 'block-fold-gauges' })
  await ui.press({ key: 'arrange-done' })
  expect((await sources(ui)).some(c => c.source.includes(SQUARE))).toBe(true)
  await ui.unmount()
})

test('средняя ширина: одна колонка, картинки под ширину; узкая панель, терминал и VS Code как раньше', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('process.run', answerNet)
  await $.command.run({ command: 'pult', args: '' } as never)

  // 60 ячеек: 436 точек, одна колонка, но карточки нарисованы под 436, а не растянуты из 320
  const mid = await $.ui.mount({ ...wide(60), surface: 'desktop' })
  const all = await sources(mid)
  expect(all.find(c => c.alt.startsWith('Лимит 5 часов'))?.source).toContain('viewBox="0 0 436 134"')
  expect(all.find(c => c.alt.startsWith('Лимит 5 часов'))?.alt).not.toContain('Интернет')
  expect(all.some(c => c.source.includes(SQUARE))).toBe(true)
  expect(await mid.find({ key: 'cols-2' })).toBeUndefined()
  await mid.unmount()

  // Узкая панель как раньше: карточки 320, кнопки прежнего размера
  const narrow = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const thin = await sources(narrow)
  expect(thin.find(c => c.alt.startsWith('Лимит 5 часов'))?.source).toContain('viewBox="0 0 320 134"')
  expect(thin.find(c => c.alt === 'Статус')?.source).toContain('viewBox="0 0 108 30"')
  expect(thin.find(c => c.alt === 'Золото')?.source).toContain('viewBox="0 0 62 26"')
  await narrow.unmount()

  // Ширина ячейки замерена только на desktop: в терминале и VS Code колонок нет даже в широкой панели
  for (const surface of ['terminal', 'vscode'] as const) {
    const other = await $.ui.mount({ ...wide(140), surface })
    expect(await other.find({ key: 'cols-2' })).toBeUndefined()
    expect((await other.findAll({ type: 'Button' })).length).toBeGreaterThan(0)
    await other.unmount()
  }
})

// Тариф без 5-часового лимита: приложение присылает только недельный, сборщик считает проценты от недели
const WEEK_RESET = '2026-11-01T03:00:00Z'
const USAGE_WEEK = { ...USAGE, rateLimits: [{ kind: 'seven_day', percentUsed: 82, resetsAt: WEEK_RESET }] }
const WEEKLY = {
  ...SNAPSHOT,
  limitKind: 'seven_day',
  cal: 5_500_000,
  day: { pct: 19, budget: 30 },
  todayPct: 19,
  rate30Pct: 0.4,
  hours: [0, 0, 0, 0, 0, 0, 0, 0, 2.4, 3.1, 1.2, 0, 0, 0.5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  winStart: null,
  winBuckets: [],
  sessions: SNAPSHOT.sessions.map(r => (r.coldPct === null ? r : { ...r, coldPct: 0.044 })),
  top: [{ title: 'Тестовый проект А', pct: 7.3 }],
}
// Отвечает сводкой и запоминает, с чем запускали сборщик
const answerWeekly = (snapshot: Record<string, unknown>, calls: string[][]) => (_: unknown, e: unknown) => {
  const argv = (e as { argv?: string[] }).argv ?? []
  if (argv.some(a => String(a).includes('netcheck'))) return answerNet(_, e)
  if (argv.some(a => String(a).includes('collect.py'))) calls.push(argv.slice(argv.findIndex(a => String(a).includes('collect.py')) + 1))
  return { value: { exitCode: 0, stdout: JSON.stringify(snapshot), stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
}

test('тариф без 5-часового лимита: кольцо Сегодня с бюджетом дня, блока 5 часов нет, проценты от недели', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE_WEEK }))
  on('ui.toast', () => ({ value: undefined }))
  const calls: string[][] = []
  on('process.run', answerWeekly(WEEKLY, calls))
  await $.command.run({ command: 'pult', args: '' } as never)
  // Начала 5-часового окна и его процента нет: по ним сборщик понимает, что считать от недели
  expect(calls[0]).toEqual(['', '', 'test-session', '82', WEEK_RESET])

  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const all = await charts(ui)
  const gauges = all[0]
  expect(gauges?.alt).toBe('Сегодня 19% недели из 30%, неделя 82%, контекст 36%')
  expect(gauges?.source).toContain('>СЕГОДНЯ</text>')
  expect(gauges?.source).toContain('>из 30%</text>')
  // В бюджете: кольцо обычного цвета, цветом тревоги только контекст 356K
  expect(gauges?.source.split('stroke="#E8A26B"').length).toBe(2)
  expect(all.some(c => /пятичас|об окне/i.test(c.alt))).toBe(false)
  const hours = all.find(c => c.alt.startsWith('Сегодня 19% недельного'))
  expect(hours?.alt).toBe('Сегодня 19% недельного лимита, по часам')
  expect(hours?.source).toContain('19% недели за день')
  expect(hours?.source).not.toContain('норма')
  expect(all.find(c => c.alt.startsWith('Модели'))?.source).toContain('>7,3%</text>')
  const cold = all.find(c => c.alt.startsWith('Тестовый проект В'))
  // Доля недели мелкая: сотые, а не ноль
  expect(cold?.source).toContain('❄ 0,04%')
  expect((await ui.find({ type: 'Text', text: /Обновлено/ }))?.text).toBe('Обновлено 13:30 · 1% недели ≈ 5,5 млн ед.')

  // В настройке блок 5 часов остаётся и говорит, почему он скрыт
  await ui.press({ key: 'arrange' })
  expect((await charts(ui)).some(c => c.alt === 'Пятичасового лимита на тарифе нет')).toBe(true)
  await ui.press({ key: 'arrange-done' })
  expect((await charts(ui)).some(c => c.alt === 'Пятичасового лимита на тарифе нет')).toBe(false)
  await ui.unmount()
})

test('тариф без 5-часового лимита: бюджет дня превышен, широкая панель без блока 5 часов, полоса над вводом', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  mock.store(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE_WEEK }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', answerWeekly({ ...WEEKLY, day: { pct: 35, budget: 30 } }, []))
  await $.command.run({ command: 'pult', args: '' } as never)

  const ui = await $.ui.mount({ ...wide(90), surface: 'desktop' })
  const gauges = (await sources(ui)).find(c => c.alt.startsWith('Сегодня'))
  expect(gauges?.alt).toBe('Сегодня 35% недели из 30%, неделя 82%, контекст 36%; Интернет, 127 Мбит/с')
  // Бюджет превышен: цветом тревоги и кольцо дня, и контекст
  expect(gauges?.source.split('stroke="#E8A26B"').length).toBe(3)
  const columns = [...((await blocksIn(ui, 'col-2-0')) ?? []), ...((await blocksIn(ui, 'col-2-1')) ?? [])]
  expect(columns.sort()).toEqual(['hours', 'projects', 'sessions', 'spend', 'week'])
  await ui.unmount()

  // Полоса об остывшем кэше считает в процентах недели
  const BAND = {
    plugin: 'session-pult',
    component: 'AbovePrompt',
    props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 100, scroll: { offset: 0, bodyRows: 10 } },
  } as const
  const band = await $.ui.mount({ ...BAND, surface: 'desktop' } as never)
  expect((await band.find({ type: 'Text', text: /кэш остыл/ }))?.text).toContain('около 0,1% недели')
  await band.unmount()
})

test('лимиты берутся самые свежие из всех сессий: простаивающая сессия не показывает старое', async ($, on) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  // Своё хранилище, чтобы видеть, что пульт туда пишет. Другая сессия минуту назад получила ответ: неделя 82%
  const saved: Record<string, unknown> = {
    rates: { at: NOW - 60_000, rateLimits: [{ kind: 'seven_day', percentUsed: 82, resetsAt: WEEK_RESET }] },
  }
  on('store.get', (_, e) => ({ value: saved[e.key] }))
  on('store.set', (_, e) => {
    saved[e.key] = e.value
    return { value: { isSet: true, version: 1 } }
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  // Эта сессия давно молчит: у неё своё старое показание 56%
  type Window = { kind: string; percentUsed: number; resetsAt?: string }
  let own: Window[] = [{ kind: 'seven_day', percentUsed: 56, resetsAt: WEEK_RESET }]
  on('session.usage', () => ({ value: { ...USAGE, rateLimits: own } }))
  on('ui.toast', () => ({ value: undefined }))
  // Под плагинами движок отвечает на замер списком того, что изменилось
  on('session.measure', (_, e) => ({ changed: e.changed }))
  const calls: string[][] = []
  on('process.run', answerWeekly(WEEKLY, calls))
  const measure = (rateLimits: Window[], changed: string[]) =>
    $.session.measure({ startedAt: NOW - 3_600_000, context: USAGE.context, rateLimits, changed } as never)
  const ratesNow = () => (saved.rates as { rateLimits: { percentUsed: number }[] }).rateLimits.map(r => r.percentUsed)

  await $.command.run({ command: 'pult', args: '' } as never)
  expect(calls.at(-1)?.[3]).toBe('82')
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await charts(ui))[0]?.alt).toContain('неделя 82%')
  await ui.unmount()

  // Ответ модели в этой сессии: её показание становится общим, и она сама показывает его
  own = [{ kind: 'seven_day', percentUsed: 85, resetsAt: WEEK_RESET }]
  await measure(own, ['rateLimits'])
  expect(ratesNow()).toEqual([85])
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(calls.at(-1)?.[3]).toBe('85')

  // Тариф с 5-часовым лимитом: доли пункта тоже доходят до общего показания, без отставания и мигания
  own = [{ kind: 'five_hour', percentUsed: 5.9, resetsAt: '2026-10-29T15:10:00Z' }, { kind: 'seven_day', percentUsed: 72, resetsAt: WEEK_RESET }]
  await measure(own, ['context'])
  expect(ratesNow()).toEqual([5.9, 72])
  await $.command.run({ command: 'pult', args: '' } as never)
  expect(calls.at(-1)?.slice(1, 4)).toEqual(['5.9', 'test-session', '72'])

  // Замер без окон лимитов (до первого показания) общее не стирает
  await measure([], ['rateLimits'])
  expect(ratesNow()).toEqual([5.9, 72])
})

// Блок «Проекты»: своё хранилище, чтобы видеть общий для сессий выбор периода
type TestOn = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[1]
const projectsSetup = (on: TestOn, snapshot: unknown, saved: Record<string, unknown> = {}, current?: () => unknown) => {
  mock.clock(on, { now: NOW })
  mock.env(on, { LANG: 'ru_RU.UTF-8' })
  on('store.get', (_, e) => ({ value: saved[e.key] }))
  on('store.set', (_, e) => {
    saved[e.key] = e.value
    return { value: { isSet: true, version: 1 } }
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.id', () => ({ value: 'test-session' }))
  on('session.usage', () => ({ value: USAGE }))
  on('ui.toast', () => ({ value: undefined }))
  on('process.run', () => ({
    value: { exitCode: 0, stdout: JSON.stringify(current ? current() : snapshot), stderr: '', isStdoutTruncated: false, isStderrTruncated: false },
  }))
  return saved
}
const byAlt = async (ui: Parameters<typeof sources>[0], start: string) => (await sources(ui)).find(c => c.alt.startsWith(start))

test('проекты: деньги, токены, сессии и скиллы по папкам, остаток, раскрытие по нажатию', async ($, on) => {
  projectsSetup(on, SNAPSHOT)
  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  const head = await byAlt(ui, 'Проекты,')
  expect(head?.alt).toBe('Проекты, всё время: $1 935, 9 проектов, 4,1 млрд ток., с 26 июн | этот ПК')
  expect(head?.source).toContain('>$1 935</text>')
  const row = await byAlt(ui, 'Тестовый проект А: $')
  // В строке деньги, токены и сессии; скиллов в строке нет, они только у раскрытого проекта
  expect(row?.alt).toBe('Тестовый проект А: $1 697, 4,1 млрд ток., 44 сессии')
  expect(row?.source).toContain('>$1 697</text>')
  expect(row?.source).toContain('4,1 млрд ток. | 44 сессии')
  expect(row?.source).toContain('viewBox="0 0 320 54"')
  expect(row?.source).not.toContain('bulletproof')
  expect(row?.source).toContain('<title>F:\\Проекты\\Проект-А</title>')
  // Сессии без папки подписаны
  const noFolder = await byAlt(ui, 'без папки:')
  expect(noFolder?.alt).toBe('без папки: $3,20, 2,0 млн ток., 1 сессия')
  expect(noFolder?.source).not.toContain('скиллы')
  expect(await shown(ui)).toContain('Ещё 7 проектов: $234 | показать все ▾')

  // Нажатие раскрывает проект: его скиллы с плагином и счётом из всех за период, деньги по моделям, последние сессии, путь
  expect(await byAlt(ui, 'Тестовый проект А: скиллы')).toBeUndefined()
  await ui.press({ key: 'project-0' })
  const detail = await byAlt(ui, 'Тестовый проект А: скиллы')
  expect(detail?.alt).toContain('скиллы этого проекта (4 из 75, 29 вызовов): bulletproof 13, vtbm-context 7, superpowers:brainstorming 5, claude-api 4;')
  expect(detail?.source).toMatch(/>(СКИЛЛЫ ЭТОГО ПРОЕКТА|Скиллы этого проекта)<\/text>/)
  expect(detail?.source).toContain('text-anchor="end" class="m">4 из 75 | 29 вызовов</text>')
  expect(detail?.source).toContain('superpowers:brainstorming 5')
  expect(detail?.source).not.toContain('и ещё')
  expect(detail?.source).toContain('opus 5.5 $874')
  expect(detail?.source).toContain('fable 5.2 $495')
  expect(detail?.source).toContain('Диск &amp; &lt;C&gt;')
  expect(detail?.source).toContain('26 окт | $10,53')
  expect(detail?.source).toContain('F:\\Проекты\\Проект-А</text>')
  expect((await byAlt(ui, 'Тестовый проект А: $'))?.source).toContain('M300 45l5-5 5 5')
  // Второй проект раскрывается вместо первого, повторное нажатие сворачивает. Без скиллов счёта нет, так и сказано
  await ui.press({ key: 'project-1' })
  expect(await byAlt(ui, 'Тестовый проект А: скиллы')).toBeUndefined()
  const empty = await byAlt(ui, 'без папки: скиллы')
  expect(empty?.alt).toContain('без папки: скиллы этого проекта: нет;')
  expect(empty?.source).toContain('скиллы не вызывались')
  expect(empty?.source).not.toContain('из 75')
  await ui.press({ key: 'project-1' })
  expect(await byAlt(ui, 'без папки: скиллы')).toBeUndefined()
  await ui.unmount()
})

test('проекты: «Показать все» раскрывает остальные, любой можно выбрать; длинный список скиллов', async ($, on) => {
  let snapshot: unknown = SNAPSHOT
  projectsSetup(on, SNAPSHOT, {}, () => snapshot)
  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await byAlt(ui, 'Тестовый пульт: $')).toBeUndefined()

  await ui.press({ key: 'projects-all' })
  expect((await byAlt(ui, 'Тестовый пульт: $'))?.alt).toBe('Тестовый пульт: $2,96, 7,0 млн ток., 3 сессии')
  expect(await byAlt(ui, 'Тестовый проект Г: $')).toBeDefined()
  // Подробно сборщик отдал два проекта из семи: об остальных строка без кнопки, ниже кнопка свернуть
  expect((await sources(ui)).map(c => c.alt)).toContain('Ещё 5 проектов: $230')
  expect(await shown(ui)).toContain('Свернуть список ▴')
  expect(await shown(ui)).not.toContain('Ещё 7 проектов: $234 | показать все ▾')

  // Проект из раскрытого списка выбирается так же: свои скиллы и счёт
  await ui.press({ key: 'project-2' })
  const detail = await byAlt(ui, 'Тестовый пульт: скиллы')
  expect(detail?.alt).toContain('скиллы этого проекта (2 из 75, 7 вызовов): plugin-authoring 4, bulletproof 3;')

  // Свернули список: проект из него больше не виден
  await ui.press({ key: 'projects-all' })
  expect(await byAlt(ui, 'Тестовый пульт: $')).toBeUndefined()
  expect(await byAlt(ui, 'Тестовый пульт: скиллы')).toBeUndefined()
  expect(await shown(ui)).toContain('Ещё 7 проектов: $234 | показать все ▾')

  // За 30 дней раскрывать нечего: кнопки нет. Счёта скиллов в снимке нет (сборщик старее): считаем по списку
  await ui.press({ key: 'period-month' })
  expect(await ui.find({ key: 'projects-all' })).toBeUndefined()
  await ui.press({ key: 'project-0' })
  expect((await byAlt(ui, 'Тестовый проект А: скиллы'))?.source).toContain('>1 скилл | 5 вызовов</text>')

  // В списке не больше 30 скиллов: о не вошедших сказано в конце
  const all = SNAPSHOT.projects.periods.all
  const many = { ...all.top[0]!, skills: Array.from({ length: 30 }, (_, i) => [`skill-${i}`, 1]), skillKinds: 32, skillCalls: 40 }
  snapshot = { ...SNAPSHOT, projects: { ...SNAPSHOT.projects, periods: { ...SNAPSHOT.projects.periods, all: { ...all, top: [many, all.top[1]] } } } }
  await $.command.run({ command: 'pult', args: '' } as never)
  await ui.press({ key: 'period-all' })
  const long = await byAlt(ui, 'Тестовый проект А: скиллы')
  expect(long?.source).toContain('32 из 75 | 40 вызовов')
  expect(long?.source).toMatch(/skill-29 1, и ещё 2<\/text>|>и ещё 2<\/text>/)
  await ui.unmount()
})

test('проекты: период кнопками, выбор общий для сессий, пустой период', async ($, on) => {
  const saved = projectsSetup(on, SNAPSHOT)
  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await sources(ui)).find(c => c.alt === 'Всё время')?.source).toContain('font-weight:600')

  await ui.press({ key: 'period-month' })
  expect(saved.period).toBe('month')
  expect((await byAlt(ui, 'Проекты,'))?.alt).toBe('Проекты, 30 дней: $637, 1 проект, 1,5 млрд ток., с 26 июн | этот ПК')
  expect((await byAlt(ui, 'Тестовый проект А: $'))?.alt).toContain('21 сессия')
  // Остатка нет: ни строки «Ещё», ни кнопки «Показать все»
  expect((await sources(ui)).some(c => c.alt.startsWith('Ещё'))).toBe(false)
  expect(await ui.find({ key: 'projects-all' })).toBeUndefined()

  await ui.press({ key: 'period-today' })
  const head = await byAlt(ui, 'Проекты,')
  expect(head?.alt).toContain('Проекты, сегодня: $0,00')
  expect(head?.source).toContain('за период расхода нет')
  expect(await ui.find({ key: 'project-0' })).toBeUndefined()
  await ui.unmount()
})

test('проекты: другая сессия берёт выбранный период из хранилища', async ($, on) => {
  projectsSetup(on, SNAPSHOT, { period: 'month' })
  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect((await byAlt(ui, 'Проекты,'))?.alt).toContain('Проекты, 30 дней')
  await ui.unmount()
})

test('проекты: первый подсчёт истории, сбой учёта, сборщик прошлой версии', async ($, on) => {
  let snapshot: unknown = { ...SNAPSHOT, projects: { ...SNAPSHOT.projects, progress: 0.604 } }
  projectsSetup(on, SNAPSHOT, {}, () => snapshot)
  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const counting = await byAlt(ui, 'Проекты,')
  expect(counting?.alt).toContain('считаю историю: 60%')
  expect(counting?.source).toContain('считаю историю: 60%</text>')

  snapshot = { ...SNAPSHOT, projects: { since: null, progress: 0, periods: null, error: 'unable to open database file' } }
  await $.command.run({ command: 'pult', args: '' } as never)
  expect((await byAlt(ui, 'учёт недоступен'))?.alt).toBe('учёт недоступен: unable to open database file')

  const { projects: _, ...old } = SNAPSHOT
  snapshot = old
  await $.command.run({ command: 'pult', args: '' } as never)
  expect((await byAlt(ui, 'нет данных о проектах'))).toBeDefined()
  // Строки сессий без цены рисуются как раньше
  expect((await byAlt(ui, 'Тестовый кейс'))?.alt).toBe('Тестовый кейс & <клиент>: ждёт вас, 5 мин, контекст 120 тыс.')
  await ui.unmount()
})

test('строка сессии: цена всей сессии после контекста, на английском с точкой', async ($, on) => {
  projectsSetup(on, SNAPSHOT)
  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const row = await byAlt(ui, 'Тестовый проект А: работает')
  expect(row?.alt).toBe('Тестовый проект А: работает, контекст 356 тыс., сессия $64,79 с 28 окт')
  expect(row?.source).toContain('356K<tspan class="m"> | </tspan><tspan style="fill:#E7C989">$64,79</tspan>')
  // Шкала контекста короче, чтобы цена не наезжала на правую подпись
  expect(row?.source).toContain('<rect x="14" y="28" width="80"')
  expect((await byAlt(ui, 'Тестовый кейс'))?.source).toContain('<rect x="14" y="28" width="104"')

  await ui.press({ key: 'lang-en' })
  const en = await byAlt(ui, 'Тестовый проект А: running')
  expect(en?.alt).toBe('Тестовый проект А: running, context 356k, session $64.79 since 28 Oct')
  expect((await byAlt(ui, 'Projects,'))?.alt).toBe('Projects, all time: $1,935, 9 projects, 4.1B tok., since 26 Jun | this PC')
  expect((await sources(ui)).map(c => c.alt)).toContain('7 projects more: $234 | show all ▾')
  await ui.press({ key: 'project-0' })
  const detail = await byAlt(ui, 'Тестовый проект А: skills')
  expect(detail?.alt).toContain('skills in this project (4 of 75, 29 calls): bulletproof 13')
  expect(detail?.source).toContain('>4 of 75 | 29 calls</text>')
  await ui.press({ key: 'projects-all' })
  expect((await sources(ui)).map(c => c.alt)).toContain('Collapse the list ▴')
  expect((await sources(ui)).map(c => c.alt)).toContain('5 projects more: $230')
  await ui.unmount()
})

test('старая расстановка блоков: Проекты встают за Сессиями, VS Code раскрывает кнопкой', async ($, on) => {
  projectsSetup(on, SNAPSHOT, { layout: { order: ['gauges', 'actions', 'forecast', 'week', 'hours', 'sessions', 'spend'], folded: [], closed: [] } })
  await $.command.run({ command: 'pult', args: '' } as never)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const alts = (await charts(ui)).map(c => c.alt)
  const at = (start: string) => alts.findIndex(a => a.startsWith(start))
  expect(at('Сессии:')).toBeGreaterThan(-1)
  expect(at('Проекты,')).toBeGreaterThan(at('Сессии:'))
  expect(at('Модели')).toBeGreaterThan(at('Проекты,'))
  await ui.unmount()

  // В VS Code картинок-кнопок нет: под строкой проекта обычная кнопка
  const code = await $.ui.mount({ ...PANE, surface: 'vscode' })
  expect(await shown(code)).toContain('Подробнее')
  await code.press({ key: 'project-0' })
  expect(await shown(code)).toContain('Свернуть')
  expect(await byAlt(code, 'Тестовый проект А: скиллы')).toBeDefined()
  // «Показать все» там обычная кнопка с той же подписью
  expect(await shown(code)).toContain('Ещё 7 проектов: $234 | показать все ▾')
  await code.press({ key: 'projects-all' })
  expect(await shown(code)).toContain('Свернуть список ▴')
  expect(await byAlt(code, 'Тестовый пульт: $')).toBeDefined()
  await code.unmount()
})
