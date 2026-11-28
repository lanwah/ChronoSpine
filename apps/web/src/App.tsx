import { Link, Route, Routes } from 'react-router-dom'
import { TimelinePage } from './components/TimelinePage'
import { DEMO_TIMELINE_ID } from './lib/types'

function Home() {
  return (
    <>
      <header className="app-header">
        <Link className="brand" to="/">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="#ecfdf5" strokeWidth="2">
              <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />
            </svg>
          </span>
          ChronoSpine
        </Link>
      </header>
      <main className="page-home">
        <section className="hero">
          <span className="hero-eyebrow">Vertical timeline · 可追溯</span>
          <h1>
            用脊柱般的时间轴
            <br />
            记录事物如何长成
          </h1>
          <p>
            ChronoSpine 以竖向轴心视图串联重要事件节点。当前阶段 1：打开 DeepSeek 演示轴完成读写闭环。
          </p>
          <div className="hero-actions">
            <Link className="btn btn-primary" to={`/t/${DEMO_TIMELINE_ID}`}>
              打开 DeepSeek 演示时间轴
            </Link>
          </div>
        </section>
      </main>
    </>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/t/:id" element={<TimelinePage />} />
      <Route path="/s/:token" element={<Home />} />
    </Routes>
  )
}
