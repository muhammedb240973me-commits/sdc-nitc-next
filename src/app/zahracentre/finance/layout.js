import ZahraFinanceShell from '@/components/zahra-finance/ZahraFinanceShell';

export const metadata = {
  title: 'Zahra Centre Finance | SDC-NITC',
  description: 'Internal financial ledger and E-Receipt portal for Zahra Centre, NIT Calicut.',
  robots: { index: false, follow: false },
};

export default function ZahraFinanceLayout({ children }) {
  return <ZahraFinanceShell>{children}</ZahraFinanceShell>;
}