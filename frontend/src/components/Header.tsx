import { NavLink, useNavigate } from 'react-router'
import { useAuth } from '../auth'
import { Icon } from './Icon'

export function Header() {
  const { me, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <header className="header">
      <div className="header-inner">
        <NavLink to="/" className="logo">
          <Icon name="paw" className="brand-icon" />
          うちの子ひろば
        </NavLink>
        <nav className="nav">
          <NavLink to="/" end>
            タイムライン
          </NavLink>
          <NavLink to="/explore">さがす</NavLink>
          <NavLink to="/me/pets">うちの子</NavLink>
        </nav>
        <div className="header-user">
          <span className="muted">{me?.displayName} さん</span>
          <button className="btn-link" onClick={handleLogout}>
            ログアウト
          </button>
        </div>
      </div>
    </header>
  )
}
