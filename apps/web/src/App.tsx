import { Link, Route, Routes, useParams } from 'react-router-dom'

type PageProps = {
  eyebrow: string
  title: string
  description: string
  marker: string
}

function Spine({ marker }: Pick<PageProps, 'marker'>) {
  return (
    <div className="spine" aria-hidden="true">
      <span className="spine__node spine__node--top" />
      <span className="spine__node spine__node--active">{marker}</span>
      <span className="spine__node spine__node--bottom" />
    </div>
  )
}

function PlaceholderPage({ eyebrow, title, description, marker }: PageProps) {
  return (
    <main className="shell">
      <header className="topbar">
        <Link className="brand" to="/">Chrono<span>Spine</span></Link>
        <span className="topbar__status">Phase 0 · Preview</span>
      </header>
      <section className="timeline" aria-labelledby="page-title">
        <Spine marker={marker} />
        <div className="timeline__content">
          <p className="eyebrow">{eyebrow}</p>
          <h1 id="page-title">{title}</h1>
          <p className="description">{description}</p>
          <div className="card">
            <span className="card__dot" />
            <div>
              <strong>应用骨架已就绪</strong>
              <p>时间轴、节点与分享功能将在后续阶段逐步接入。</p>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

function TimelinePage() {
  const { id = '未命名时间轴' } = useParams()
  return <PlaceholderPage eyebrow="TIMELINE" title={`时间轴 · ${id}`} description="这里将展示可下钻的纵向事件脊柱。" marker="T" />
}

function SharePage() {
  const { token = '未命名分享' } = useParams()
  return <PlaceholderPage eyebrow="SHARED TIMELINE" title={`分享视图 · ${token}`} description="这里将展示只读时间轴与来源信息。" marker="S" />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PlaceholderPage eyebrow="CHRONOLOGY WORKSPACE" title="ChronoSpine" description="以竖向时间脊柱记录、追溯重要事件。" marker="C" />} />
      <Route path="/t/:id" element={<TimelinePage />} />
      <Route path="/s/:token" element={<SharePage />} />
      <Route path="*" element={<PlaceholderPage eyebrow="NOT FOUND" title="未找到该页面" description="请从工作台重新进入时间轴。" marker="?" />} />
    </Routes>
  )
}
