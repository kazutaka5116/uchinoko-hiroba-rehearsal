import { Navigate, Outlet, Route, Routes } from 'react-router'
import { useAuth } from './auth'
import { Header } from './components/Header'
import { ExplorePage } from './pages/ExplorePage'
import { LoginPage } from './pages/LoginPage'
import { MyPetsPage } from './pages/MyPetsPage'
import { PetEditPage } from './pages/PetEditPage'
import { PetPage } from './pages/PetPage'
import { PostPage } from './pages/PostPage'
import { RegisterPage } from './pages/RegisterPage'
import { TimelinePage } from './pages/TimelinePage'

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<RequireLogin />}>
        <Route path="/" element={<TimelinePage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/me/pets" element={<MyPetsPage />} />
        <Route path="/pets/new" element={<PetEditPage />} />
        <Route path="/pets/:id" element={<PetPage />} />
        <Route path="/pets/:id/edit" element={<PetEditPage />} />
        <Route path="/posts/:id" element={<PostPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

/** ログインしていなければログイン画面へ。ログイン済みならヘッダー付きで中身を表示する。 */
function RequireLogin() {
  const { me, loading } = useAuth()
  if (loading) return <p className="center muted">読み込み中…</p>
  if (!me) return <Navigate to="/login" replace />
  return (
    <>
      <Header />
      <main className="container">
        <Outlet />
      </main>
    </>
  )
}
