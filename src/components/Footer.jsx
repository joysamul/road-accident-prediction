import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="footer">
      <span>RoadSafe AI <b>·</b> Educational analytics prototype <b>·</b> Made by Joy Samul © {new Date().getFullYear()}</span>
      <Link to="/about">Data scope & methodology</Link>
    </footer>
  )
}
