/** Mailtix lockup. Light and dark are separate files — the wordmark color changes. */

const ICON = '/logo/extension_icon.png'
const FULL_LIGHT = '/logo/logo.png'
const FULL_DARK = '/logo/logo-on-dark.png'

/**
 * @param {'full' | 'icon'} variant
 * @param {'sm' | 'md' | 'lg'} size
 * @param {'light' | 'dark'} tone  dark = white “Mail” for navy sidebar, plans header, and footer
 */
export default function BrandLogo({
  variant = 'icon',
  size = 'md',
  tone = 'light',
  className = '',
  alt = 'Mailtix',
}) {
  const src = variant === 'icon' ? ICON : tone === 'dark' ? FULL_DARK : FULL_LIGHT
  const kind = variant === 'icon' ? 'icon' : 'full'
  return (
    <img
      src={src}
      alt={alt}
      className={`brand-logo brand-logo-${kind} brand-logo-${size}${className ? ` ${className}` : ''}`}
      draggable={false}
    />
  )
}
