/** App icon shipped in the extension package. */
export function extensionAsset(file) {
  try {
    return chrome.runtime.getURL(file)
  } catch {
    return `/${file}`
  }
}

function logoUrl() {
  return extensionAsset('extension_icon.png')
}

export default function Logo({ width = 28, className = '', rounded = true }) {
  const size = width
  return (
    <img
      src={logoUrl()}
      alt=""
      width={size}
      height={size}
      className={className}
      draggable={false}
      style={{
        display: 'block',
        width: size,
        height: size,
        objectFit: 'contain',
        borderRadius: rounded ? Math.round(size * 0.22) : 0,
        flex: 'none',
      }}
      aria-hidden="true"
    />
  )
}
