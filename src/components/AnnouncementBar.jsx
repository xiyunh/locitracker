import { Link } from 'react-router-dom'

export default function AnnouncementBar() {
  return (
    <div className="fixed inset-x-0 top-0 z-[60] w-full border-b border-white/5 bg-[#0a2238] py-2 text-center text-[0.58rem] tracking-[0.12em] whitespace-nowrap text-[#f5f0e8]/85 uppercase sm:py-2.5 sm:text-[0.65rem] sm:tracking-[0.2em]">
      <p className="px-3 sm:px-4">
        <span className="hidden sm:inline">First drop · </span>200 pieces · $25 —{' '}
        <Link to="/waitlist" className="font-medium text-[#d7bda2] transition-colors hover:text-white">
          reserve yours
        </Link>
      </p>
    </div>
  )
}
