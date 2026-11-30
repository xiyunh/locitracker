import Hero from '../components/Hero'
import Membership from '../components/Membership'
import DeviceAppShowcase from '../components/DeviceAppShowcase'
import Learn from '../components/Learn'
import Waitlist from '../components/Waitlist'
import { LAUNCH_MODE } from '../config/launch'

export default function HomePage() {
  if (LAUNCH_MODE) {
    return (
      <>
        <Hero />
        <Waitlist />
      </>
    )
  }

  return (
    <>
      <Hero />
      <Membership />
      <DeviceAppShowcase />
      <Learn />
      <Waitlist />
    </>
  )
}
