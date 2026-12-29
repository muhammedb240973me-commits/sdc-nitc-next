import ZahraPublicClient from './ZahraPublicClient';


export const metadata = {
  title: 'Zahra Centre | Live Progress, Donate & E-Receipt — SDC NIT Calicut',
  description:
    'View Zahra Centre details, live donation status, work progress, remaining balance, donate via UPI/QR, and download your official donation receipt.',
  openGraph: {
    title: 'Zahra Centre — Live Progress & Contributions',
    description:
      'Support the Zahra Centre at NIT Calicut. Track live funds raised, remaining balance, work progress, and download your E-Receipt.',
    url: 'https://sdcnitc.vercel.app/zahracentre',
    siteName: 'SDC NIT Calicut',
    type: 'website',
  },
};

export default function ZahraCentrePublicPage() {
  return <ZahraPublicClient />;
}