import logoLight from '../assets/loci-logo-light.png'
import logoWhite from '../assets/loci-logo-white.png'

const sizes = {
  nav: 'h-10 w-[4.5rem] sm:h-16 sm:w-28',
  footer: 'h-20 w-32',
}

export default function BrandLogo({ variant = 'nav', tone = 'dark', className = '' }) {
  return (
    <span className={`relative block overflow-hidden ${sizes[variant]} ${className}`}>
      <img
        src={tone === 'white' ? logoWhite : logoLight}
        alt="Loci"
        className={`absolute top-[54%] left-0 h-auto w-full -translate-y-1/2 object-contain ${
          tone === 'white' ? '' : 'brightness-0 opacity-85'
        }`}
      />
    </span>
  )
}
