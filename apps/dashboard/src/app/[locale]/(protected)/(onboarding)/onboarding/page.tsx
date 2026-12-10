import OnboardingWizard from '@/components/features/onboarding/OnboardingWizard'
import { Metadata } from 'next';
import { Locale } from 'next-intl';
import { headers } from 'next/headers';
import { clientIpFrom } from '@/lib/geo/clientIp';
import { regionOfIp } from '@/lib/geo/ipRegion';
import { suggestedLanguage } from '@/lib/geo/stateLanguage';

type Props = {
  params: { locale: Locale };
};

export async function generateMetadata(
  { params }: Props
): Promise<Metadata> {
  const { locale } = await params;

  return {
    title: "Onboarding | ClearCutoff",
    description: "Onboarding | ClearCutoff",
  };
}
export default async function page() {
  // The learner's state decides which language card comes first. Resolved HERE, on the server, from the request IP
  // (offline lookup, ~15 microseconds, no network), so the very first paint already has the right order: no
  // client request, no waiting, no cards jumping. Any problem = no suggestion = the usual order.
  const geo = regionOfIp(clientIpFrom(await headers()));
  const suggested = suggestedLanguage(geo?.country, geo?.region);

  return (
    <div className='w-full h-full'>
      <OnboardingWizard suggestedLanguage={suggested} />
    </div>
  )
}
