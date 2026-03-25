import LandingNav      from '../components/layout/LandingNav.jsx'
import LandingHero     from '../components/features/LandingHero.jsx'
import LandingProblem  from '../components/features/LandingProblem.jsx'
import LandingPlanes   from '../components/features/LandingPlanes.jsx'
import LandingDemo     from '../components/features/LandingDemo.jsx'
import LandingImpact   from '../components/features/LandingImpact.jsx'
import LandingPassport from '../components/features/LandingPassport.jsx'
import LandingBrands   from '../components/features/LandingBrands.jsx'
import LandingFooter   from '../components/features/LandingFooter.jsx'

export default function Landing() {
  return (
    <div style={{ background: 'var(--bg)', color: 'var(--text-primary)', overflowX: 'hidden' }}>
      <LandingNav />
      <LandingHero />
      <LandingProblem />
      <LandingPlanes />
      <LandingDemo />
      <LandingImpact />
      <LandingPassport />
      <LandingBrands />
      <LandingFooter />
    </div>
  )
}
