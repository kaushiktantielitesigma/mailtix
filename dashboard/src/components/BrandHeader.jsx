import { SiteHeader } from './SiteChrome.jsx'

/** Onboarding pages pass home={false} so the logo does not jump into the dashboard mid-flow. */
export default function BrandHeader({ right, home = true }) {
  return <SiteHeader home={home} right={right} />
}

export const StepDots = ({ step }) => (
  <div className="steps" aria-label={`Step ${step} of 3`}>
    {[1, 2, 3].map((n) => (
      <span key={n} className={`step ${n === step ? 'on' : n < step ? 'done' : ''}`} />
    ))}
  </div>
)
