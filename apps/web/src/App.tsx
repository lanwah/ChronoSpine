import { Route, Routes } from 'react-router-dom'
import { LibraryPage } from './components/LibraryPage'
import { LoginPage } from './components/LoginPage'
import { RegisterPage } from './components/RegisterPage'
import { TimelinePage } from './components/TimelinePage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LibraryPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/t/:id" element={<TimelinePage />} />
      <Route path="/s/:token" element={<TimelinePage readOnly />} />
    </Routes>
  )
}
