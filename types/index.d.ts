// Оформление панели: цветное, золотое, синее
export type StyleId = 'ivory' | 'gold' | 'violet'
export type LangId = 'ru' | 'en'
// Блоки панели: порядок, свёрнутые и закрытые общие для всех сессий
export type BlockId = 'gauges' | 'actions' | 'forecast' | 'week' | 'sessions' | 'projects' | 'hours' | 'spend'
// Период блока «Проекты»: всё время, 30 дней, сегодня
export type PeriodId = 'all' | 'month' | 'today'
export type Layout = { order: BlockId[]; folded: BlockId[]; closed: BlockId[] }
// Цвет строки сессии
export type RowState = 'attention' | 'running' | 'waiting' | 'stopped'

// Страна выхода в интернет и скорость загрузки: замер один на все сессии
export type Net = { at: number; mbit: number | null }

// Строка сессии из сборщика collector/collect.py
export type Row = {
  id: string
  title: string
  project: string
  // Ссылка claude:// на сессию в приложении; null у сессий, запущенных не из приложения
  link: string | null
  // Что нужно от человека или чем закончился ход; только у тех, кто ждёт
  note: string | null
  // Сессия задала прямой вопрос или ждёт решения
  needs: boolean
  // Время последнего сообщения, мс: по нему уведомление уходит один раз на ход
  doneAt: number
  // Человек уже видел конец хода или эта сессия сейчас на экране
  seen: boolean
  status: 'running' | 'waiting' | 'limit' | 'stopped'
  idleMin: number
  ctx: number
  agents: number
  units: number
  // Вся сессия с первого сообщения вместе с агентами: $ по ценам API, токены, начало (мс); null, пока учёт её не дочитал
  usd: number | null
  tok: number | null
  since: number | null
  // Сколько % лимита съест следующий ответ, если кэш остыл или вот-вот остынет
  coldPct: number | null
  coldInMin: number | null
  // Кэш остынет меньше чем через 15 минут
  urgent: boolean
}

// Недельное окно: точки [мс, %] раз в полчаса и прогноз по темпу
export type Week = {
  start: number
  reset: number
  points: [number, number][]
  perDay: number | null
  hitAt: number | null
  endPct: number | null
}

// Проект = папка, где начата сессия. Деньги условные: по ценам API, на подписке так не платится
export type Project = {
  // Имя папки; если такое имя есть в двух местах, в скобках папка выше. null у сессий без папки
  name: string | null
  path: string | null
  usd: number
  tok: number
  sessions: number
  // [скилл, вызовов] по убыванию, не больше 30; [модель, $] по убыванию
  skills: [string, number][]
  // Разных скиллов и вызовов в проекте за период целиком. В снимке от сборщика старее может не быть
  skillKinds?: number
  skillCalls?: number
  models: [string, number][]
  // Последние сессии проекта за период: название, $, последний ответ (мс)
  recent: { title: string; usd: number; at: number }[]
}
export type ProjectsPeriod = {
  usd: number
  tok: number
  count: number
  // Разных скиллов за период во всех проектах
  skillKinds?: number
  // Первые шесть по деньгам на виду; more: следующие (до 150) с теми же подробностями, их раскрывает «Показать все»
  top: Project[]
  more?: Project[]
  // Все проекты за первыми шестью: сколько и на какие деньги
  rest: { count: number; usd: number }
}
// Учёт за всё время в ~/.claude/cache/session-pult-ledger.sqlite. progress < 1, пока первый подсчёт истории не закончен
export type Projects = {
  since: number | null
  progress: number
  periods: Record<PeriodId, ProjectsPeriod> | null
  error?: string
}

// Сводка по всем сессиям; ед. = токены с поправкой на цену, cal = ед. на 1% лимита из limitKind
export type Snapshot = {
  at: number
  tzOffsetMin: number
  today: { units: number; tokens: number; out: number; models: Record<string, number> }
  todayPct: number
  sinceWindow: number
  rate30Pct: number
  // % лимита: по часам суток и по 10-минуткам текущего 5-часового окна
  hours: number[]
  winStart: number | null
  winBuckets: number[]
  cal: number
  // От какого лимита все проценты сводки: пятичасового или, если его на тарифе нет, недельного
  limitKind: 'five_hour' | 'seven_day'
  // Только у недельного: сколько % недели ушло сегодня и бюджет дня (остаток поровну на дни до сброса)
  day: { pct: number; budget: number } | null
  agents: number
  // Эта сессия по её логу: время последнего сообщения (мс) и контекст; null, если лога нет
  self: { id: string; lastTs: number | null; ctx: number } | null
  week: Week | null
  // Окно Claude активно; если оно в фоне, о конце хода сообщает само приложение
  appInFront: boolean
  sessions: Row[]
  top: { title: string; pct: number }[]
  // Нет у сборщика старой версии
  projects?: Projects | null
}

// Лимиты и контекст этой сессии, как их отдаёт $.session.usage(). Окна лимитов берутся самые свежие
// из всех сессий (хранилище, ключ rates): у простаивающей сессии своё показание устаревает
export type Limits = {
  at: number
  context: { tokens?: number; window: number; percent?: number }
  rateLimits: RateLimit[]
}
export type RateLimit = { kind: string; percentUsed: number; resetsAt?: string }
// Последнее показание окон лимитов, что пришло с ответом модели в любой сессии
export type Rates = { at: number; rateLimits: RateLimit[] }

declare module 'claude-code' {
  interface PluginState {
    'session-pult': {
      snap: Shaped<Snapshot | null>
      limits: Shaped<Limits | null>
      error: Shaped<string | null>
      // Идёт сжатие: кнопка показывает «Сжимаю…» и не запускает второе
      compacting: Shaped<boolean>
      // Конец последнего хода главной сессии, мс; по нему видно, остыл ли кэш
      lastTurnAt: Shaped<number | null>
      turnRunning: Shaped<boolean>
      // Время хода, для которого полосу «кэш остыл» скрыли
      coldHidden: Shaped<number | null>
      // Очистка после сохранения памяти: 'queued' до начала хода, затем id этого хода
      pendingClear: Shaped<string | null>
      style: Shaped<StyleId>
      lang: Shaped<LangId>
      net: Shaped<Net | null>
      layout: Shaped<Layout>
      arranging: Shaped<boolean>
      // Период блока «Проекты», общий для сессий; раскрытый проект (путь папки) и весь список у каждой панели свои
      period: Shaped<PeriodId>
      openProject: Shaped<string | null>
      allProjects: Shaped<boolean>
    }
  }
}
